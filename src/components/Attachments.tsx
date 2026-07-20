import { Button, Modal, useOverlayState } from '@heroui/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { extractYoutubeId, youtubeEmbedUrl } from '~/lib/youtube'

export type AttachmentView = {
  id: string
  type: 'image' | 'youtube' | 'file'
  url: string
  filename: string | null
  mimeType: string | null
}

export function AttachmentList({
  items,
  onRemove,
  editable,
}: {
  items: AttachmentView[]
  editable?: boolean
  onRemove?: (id: string) => void
}) {
  const images = useMemo(
    () => items.filter((i) => i.type === 'image'),
    [items],
  )
  const others = useMemo(
    () => items.filter((i) => i.type !== 'image'),
    [items],
  )

  const [activeId, setActiveId] = useState<string | null>(null)
  const lightbox = useOverlayState({
    isOpen: activeId !== null,
    onOpenChange: (open) => {
      if (!open) setActiveId(null)
    },
  })

  const active = images.find((i) => i.id === activeId) ?? null
  const activeIndex = active ? images.findIndex((i) => i.id === active.id) : -1

  useEffect(() => {
    if (activeId === null) return
    function onKey(e: KeyboardEvent) {
      if (!images.length || activeIndex < 0) return
      if (e.key === 'ArrowRight') {
        const next = images[(activeIndex + 1) % images.length]
        if (next) setActiveId(next.id)
      }
      if (e.key === 'ArrowLeft') {
        const prev = images[(activeIndex - 1 + images.length) % images.length]
        if (prev) setActiveId(prev.id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeId, images, activeIndex])

  if (!items.length) return null

  return (
    <div className="flex flex-col gap-4">
      {images.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {images.map((item) => (
            <ImageThumb
              key={item.id}
              item={item}
              editable={editable}
              onOpen={() => setActiveId(item.id)}
              onRemove={onRemove ? () => onRemove(item.id) : undefined}
            />
          ))}
        </div>
      ) : null}

      {others.map((item) => (
        <div key={item.id} className="relative flex flex-col gap-2">
          {item.type === 'youtube' ? (
            <div className="aspect-video w-full overflow-hidden rounded-xl border border-default bg-black shadow-sm">
              {(() => {
                const id = extractYoutubeId(item.url)
                if (!id) {
                  return (
                    <a
                      href={item.url}
                      className="text-sm underline p-3 block text-white"
                      target="_blank"
                      rel="noreferrer"
                    >
                      {item.url}
                    </a>
                  )
                }
                return (
                  <iframe
                    title="YouTube video"
                    src={youtubeEmbedUrl(id)}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                )
              })()}
            </div>
          ) : null}

          {item.type === 'file' ? (
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-default bg-white px-3 py-2.5 text-sm shadow-sm hover:bg-default-50 transition"
            >
              <span className="text-base">📄</span>
              <span className="font-medium truncate max-w-[240px]">
                {item.filename ?? 'Download file'}
              </span>
            </a>
          ) : null}

          {editable && onRemove ? (
            <Button
              size="sm"
              variant="ghost"
              className="self-start"
              onPress={() => onRemove(item.id)}
            >
              Remove
            </Button>
          ) : null}
        </div>
      ))}

      <Modal.Root state={lightbox}>
        <Modal.Backdrop isDismissable variant="blur">
          <Modal.Container
            size="cover"
            placement="center"
            className="!max-w-[min(96vw,1100px)] !p-0"
          >
            <Modal.Dialog className="bg-transparent shadow-none outline-none">
              <Modal.Header className="absolute top-0 right-0 z-10 p-3">
                <Modal.CloseTrigger
                  className="rounded-full bg-black/50 text-white hover:bg-black/70 backdrop-blur px-3 py-1.5 text-sm"
                  aria-label="Close"
                >
                  ✕ Close
                </Modal.CloseTrigger>
              </Modal.Header>
              <Modal.Body className="p-0 sm:p-4 flex flex-col items-center justify-center gap-3 min-h-[50vh]">
                {active ? (
                  <>
                    <img
                      src={active.url}
                      alt={active.filename ?? 'Attachment'}
                      className="max-h-[min(82vh,900px)] max-w-full object-contain rounded-lg shadow-2xl bg-black/20"
                    />
                    <div className="flex items-center gap-3 text-white/90 text-sm drop-shadow">
                      {images.length > 1 ? (
                        <>
                          <button
                            type="button"
                            className="rounded-full bg-black/45 hover:bg-black/65 px-3 py-1.5 backdrop-blur"
                            onClick={() => {
                              const prev =
                                images[
                                  (activeIndex - 1 + images.length) %
                                    images.length
                                ]
                              if (prev) setActiveId(prev.id)
                            }}
                          >
                            ← Prev
                          </button>
                          <span>
                            {activeIndex + 1} / {images.length}
                          </span>
                          <button
                            type="button"
                            className="rounded-full bg-black/45 hover:bg-black/65 px-3 py-1.5 backdrop-blur"
                            onClick={() => {
                              const next =
                                images[(activeIndex + 1) % images.length]
                              if (next) setActiveId(next.id)
                            }}
                          >
                            Next →
                          </button>
                        </>
                      ) : null}
                      {active.filename ? (
                        <span className="opacity-80 truncate max-w-[40vw]">
                          {active.filename}
                        </span>
                      ) : null}
                    </div>
                  </>
                ) : null}
              </Modal.Body>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal.Root>
    </div>
  )
}

function ImageThumb({
  item,
  editable,
  onOpen,
  onRemove,
}: {
  item: AttachmentView
  editable?: boolean
  onOpen: () => void
  onRemove?: () => void
}) {
  const imgRef = useRef<HTMLImageElement>(null)
  const [status, setStatus] = useState<'loading' | 'ok' | 'error'>('loading')

  // Cached images often fire load before React attaches onLoad — mark complete manually.
  useEffect(() => {
    const img = imgRef.current
    if (img?.complete && img.naturalWidth > 0) {
      setStatus('ok')
    } else if (img?.complete && img.naturalWidth === 0) {
      setStatus('error')
    } else {
      setStatus('loading')
    }
  }, [item.url])

  return (
    <div className="group relative aspect-square overflow-hidden rounded-xl border border-default bg-zinc-100 shadow-sm">
      {/* Skeleton while loading */}
      {status === 'loading' ? (
        <div
          className="absolute inset-0 animate-pulse bg-zinc-200"
          aria-hidden
        />
      ) : null}

      {status === 'error' ? (
        <button
          type="button"
          onClick={onOpen}
          className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-3 text-center bg-zinc-50"
        >
          <span className="text-2xl opacity-50">🖼</span>
          <span className="text-xs muted truncate w-full px-2">
            {item.filename ?? 'Image'}
          </span>
          <span className="text-[10px] text-red-500">Failed to load</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={onOpen}
          className="absolute inset-0 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          aria-label={`View ${item.filename ?? 'image'} full size`}
        >
          <img
            ref={imgRef}
            src={item.url}
            alt={item.filename ?? 'Attachment'}
            loading="lazy"
            decoding="async"
            className={[
              'absolute inset-0 h-full w-full object-cover transition duration-200',
              'group-hover:scale-[1.02]',
              status === 'ok' ? 'opacity-100' : 'opacity-0',
            ].join(' ')}
            onLoad={() => setStatus('ok')}
            onError={() => setStatus('error')}
          />
          {/* Soft bottom fade + filename only after image is visible */}
          {status === 'ok' ? (
            <>
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/50 to-transparent opacity-80 group-hover:opacity-100 transition" />
              <p className="pointer-events-none absolute bottom-2 left-2 right-2 text-[11px] text-white truncate drop-shadow-sm">
                {item.filename ?? 'Open'}
              </p>
              <span className="pointer-events-none absolute top-2 right-2 rounded-full bg-black/50 text-white text-[10px] px-2 py-0.5 opacity-0 group-hover:opacity-100 transition backdrop-blur-sm">
                View
              </span>
            </>
          ) : null}
        </button>
      )}

      {editable && onRemove ? (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onRemove()
          }}
          className="absolute top-2 left-2 z-10 rounded-full bg-black/60 hover:bg-red-600 text-white text-[11px] px-2.5 py-1 shadow-sm backdrop-blur-sm"
          aria-label={`Remove ${item.filename ?? 'image'}`}
        >
          Remove
        </button>
      ) : null}
    </div>
  )
}
