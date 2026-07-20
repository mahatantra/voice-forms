/**
 * Shared file-serving helpers for /api/files/* (dev Vite middleware + Start server route).
 */
import { open, stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'

export const FILE_MIME: Record<string, string> = {
  '.webm': 'audio/webm',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.mp4': 'audio/mp4',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
  '.wave': 'audio/wav',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.jpe': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.pdf': 'application/pdf',
  '.md': 'text/markdown; charset=utf-8',
  '.markdown': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
}

export function decodeFileId(encoded: string): string {
  const relative = Buffer.from(encoded, 'base64url').toString('utf8')
  if (!relative || relative.includes('..') || relative.startsWith('/')) {
    throw new Error('Invalid path')
  }
  return relative
}

export function parseByteRange(header: string | null | undefined, size: number) {
  if (!header?.startsWith('bytes=')) return null
  // Chrome sends "bytes=0-" — empty end means EOF (not 0).
  const spec = header.slice(6).split(',')[0]?.trim()
  if (!spec) return null
  const dash = spec.indexOf('-')
  if (dash < 0) return null
  const startStr = spec.slice(0, dash)
  const endStr = spec.slice(dash + 1)
  let start = startStr === '' ? 0 : Number(startStr)
  let end = endStr === '' ? size - 1 : Number(endStr)
  if (!Number.isFinite(start) || !Number.isFinite(end)) return null
  if (start < 0) start = 0
  if (end >= size) end = size - 1
  if (start > end) return null
  return { start, end }
}

export async function readUploadResponse(opts: {
  encodedId: string
  uploadsRoot: string
  rangeHeader?: string | null
}): Promise<Response> {
  const relative = decodeFileId(opts.encodedId)
  const absolute = resolve(opts.uploadsRoot, relative)
  const root = resolve(opts.uploadsRoot)
  if (!absolute.startsWith(root + sep) && absolute !== root) {
    return new Response('Not found', { status: 404 })
  }

  const info = await stat(absolute)
  const size = info.size
  const mime = FILE_MIME[extname(absolute).toLowerCase()] ?? 'application/octet-stream'
  const range = parseByteRange(opts.rangeHeader ?? null, size)
  const file = await open(absolute, 'r')

  try {
    if (range) {
      const { start, end } = range
      const length = end - start + 1
      const buf = Buffer.alloc(length)
      await file.read(buf, 0, length, start)
      return new Response(buf, {
        status: 206,
        headers: {
          'Content-Type': mime,
          'Content-Length': String(length),
          'Content-Range': `bytes ${start}-${end}/${size}`,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'private, max-age=3600',
        },
      })
    }

    const data = await file.readFile()
    return new Response(data, {
      status: 200,
      headers: {
        'Content-Type': mime,
        'Content-Length': String(size),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'private, max-age=3600',
      },
    })
  } finally {
    await file.close()
  }
}
