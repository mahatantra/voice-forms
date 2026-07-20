import { Button } from '@heroui/react'
import { useEffect, useRef, useState } from 'react'
import type WaveSurfer from 'wavesurfer.js'

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

export function AudioPlayer({
  src,
  label = 'Play audio',
}: {
  src: string
  label?: string
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const wsRef = useRef<WaveSurfer | null>(null)
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const [duration, setDuration] = useState(0)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el || !src || typeof window === 'undefined') return

    let cancelled = false
    setReady(false)
    setPlaying(false)
    setCurrent(0)
    setDuration(0)
    setError(null)

    // Dynamic import: keep wavesurfer out of SSR evaluation paths
    void import('wavesurfer.js').then(({ default: WaveSurfer }) => {
      if (cancelled || !containerRef.current) return

      const ws = WaveSurfer.create({
        container: containerRef.current,
        url: src,
        height: 44,
        barWidth: 2,
        barGap: 1.5,
        barRadius: 2,
        cursorWidth: 1,
        cursorColor: 'oklch(0.45 0.08 250)',
        waveColor: 'oklch(0.78 0.04 250)',
        progressColor: 'oklch(0.45 0.12 250)',
        normalize: true,
        interact: true,
        dragToSeek: true,
      })
      wsRef.current = ws

      ws.on('ready', () => {
        setReady(true)
        setDuration(ws.getDuration())
        setError(null)
      })
      ws.on('play', () => setPlaying(true))
      ws.on('pause', () => setPlaying(false))
      ws.on('finish', () => setPlaying(false))
      ws.on('timeupdate', (t: number) => setCurrent(t))
      ws.on('error', () => {
        setError(
          'Could not play this file. Re-record once — new recordings are saved as WAV.',
        )
        setReady(false)
      })
    })

    return () => {
      cancelled = true
      const ws = wsRef.current
      wsRef.current = null
      if (ws) {
        try {
          ws.unAll()
          ws.destroy()
        } catch {
          // ignore double-destroy
        }
      }
    }
  }, [src])

  return (
    <div className="flex flex-col gap-2 w-full max-w-lg">
      {label ? (
        <span className="text-xs font-medium muted">{label}</span>
      ) : null}

      <div className="flex items-center gap-3 rounded-xl border border-default bg-white/80 px-3 py-2 shadow-sm">
        <Button
          size="sm"
          variant="secondary"
          isIconOnly
          isDisabled={!ready || !!error}
          aria-label={playing ? 'Pause' : 'Play'}
          onPress={() => {
            void wsRef.current?.playPause()
          }}
          className="shrink-0 rounded-full min-w-9"
        >
          {playing ? '❚❚' : '▶'}
        </Button>

        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
          <div
            ref={containerRef}
            className="w-full min-h-11 [&_wave]:!overflow-hidden"
          />
          {!ready && !error ? (
            <p className="text-[11px] muted px-0.5">Loading waveform…</p>
          ) : null}
        </div>

        <span className="text-[11px] tabular-nums muted shrink-0 w-[4.5rem] text-right">
          {formatTime(current)}
          <span className="opacity-50"> / </span>
          {formatTime(duration)}
        </span>
      </div>

      {error ? (
        <p className="text-xs text-red-600">
          {error}{' '}
          <a href={src} className="underline" download>
            Download
          </a>
        </p>
      ) : null}
    </div>
  )
}
