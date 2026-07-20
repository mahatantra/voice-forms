import { Button } from '@heroui/react'
import { useEffect, useRef, useState } from 'react'
import { blobToWav } from '~/lib/audio-wav'

type Props = {
  onRecorded: (blob: Blob, mimeType: string) => void | Promise<void>
  disabled?: boolean
  label?: string
}

/**
 * Prefer WebM for Chromium, MP4 for Safari.
 * After stop: Silero VAD strips silence/gaps, then we store playable WAV.
 */
function pickRecorderMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  const isSafari =
    /safari/i.test(ua) && !/chrome|chromium|crios|android|edg/i.test(ua)

  const webm = ['audio/webm;codecs=opus', 'audio/webm']
  const mp4 = ['audio/mp4', 'audio/aac']
  const candidates = isSafari ? [...mp4, ...webm] : [...webm, ...mp4]

  return candidates.find((t) => {
    try {
      return MediaRecorder.isTypeSupported(t)
    } catch {
      return false
    }
  })
}

function extForMime(mime: string) {
  const m = mime.toLowerCase()
  if (m.includes('wav')) return 'wav'
  if (m.includes('mp4') || m.includes('aac') || m.includes('m4a')) return 'm4a'
  if (m.includes('ogg')) return 'ogg'
  if (m.includes('mpeg') || m.includes('mp3')) return 'mp3'
  return 'webm'
}

export function VoiceRecorder({
  onRecorded,
  disabled,
  label = 'Record voice',
}: Props) {
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [phase, setPhase] = useState<
    'idle' | 'recording' | 'processing' | 'uploading'
  >('idle')
  const mediaRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<BlobPart[]>([])
  const timerRef = useRef<number | null>(null)
  const mimeRef = useRef<string>('audio/webm')
  const streamRef = useRef<MediaStream | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current)
      streamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  async function start() {
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      })
      streamRef.current = stream
      const mime = pickRecorderMime()
      mimeRef.current = mime?.split(';')[0] || 'audio/webm'
      const recorder = new MediaRecorder(
        stream,
        mime ? { mimeType: mime } : undefined,
      )
      chunksRef.current = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }
      recorder.onerror = () => {
        setError('Recording failed.')
        stream.getTracks().forEach((t) => t.stop())
        streamRef.current = null
        setRecording(false)
        setPhase('idle')
      }
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        streamRef.current = null
        const type = recorder.mimeType || mimeRef.current || 'audio/webm'
        const raw = new Blob(chunksRef.current, { type })
        if (raw.size < 256) {
          setError('Recording was empty — try again and speak for a second.')
          setPhase('idle')
          return
        }

        setPhase('processing')
        try {
          let out: Blob
          let outType = 'audio/wav'
          try {
            // Dynamic import keeps onnxruntime/RNNoise out of the SSR graph
            const { cleanRecordedAudio } = await import('~/lib/audio-clean')
            const cleaned = await cleanRecordedAudio(raw)
            out = cleaned.blob
            outType = cleaned.mimeType
          } catch {
            try {
              out = await blobToWav(raw)
            } catch {
              out = raw
              outType = type
            }
          }
          setPhase('uploading')
          await onRecorded(out, outType)
          setPhase('idle')
        } catch (e) {
          setError(e instanceof Error ? e.message : 'Upload failed')
          setPhase('idle')
        }
      }
      mediaRef.current = recorder
      recorder.start()
      setRecording(true)
      setPhase('recording')
      setSeconds(0)
      timerRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000)
    } catch {
      setError('Microphone permission denied or unavailable.')
      setPhase('idle')
    }
  }

  function stop() {
    if (timerRef.current) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
    const rec = mediaRef.current
    mediaRef.current = null
    if (rec && rec.state !== 'inactive') {
      rec.stop()
    }
    setRecording(false)
  }

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0')
  const ss = String(seconds % 60).padStart(2, '0')
  const busy = phase === 'processing' || phase === 'uploading'

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 flex-wrap">
        {!recording && phase !== 'processing' && phase !== 'uploading' ? (
          <Button
            size="sm"
            variant="secondary"
            isDisabled={disabled || busy}
            onPress={start}
          >
            🎙 {label}
          </Button>
        ) : recording ? (
          <Button size="sm" variant="danger" onPress={stop}>
            <span className="inline-flex items-center gap-2">
              <span className="size-2 rounded-full bg-red-500 recording-pulse" />
              Stop · {mm}:{ss}
            </span>
          </Button>
        ) : (
          <Button size="sm" variant="secondary" isDisabled>
            {phase === 'processing'
              ? 'Cleaning audio…'
              : 'Saving…'}
          </Button>
        )}
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
    </div>
  )
}

export { extForMime }
