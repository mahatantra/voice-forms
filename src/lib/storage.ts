import { mkdir, unlink, writeFile } from 'node:fs/promises'
import { dirname, extname, join, resolve, sep } from 'node:path'
import { ensureDir, getUploadsDir } from './env.server'
import { createId } from './ids'

export function uploadsRoot() {
  return ensureDir(getUploadsDir())
}

/** Public URL — path is base64url-encoded so media extensions aren't stripped by the static server. */
export function publicFileUrl(relativePath: string) {
  const normalized = relativePath.split(sep).join('/')
  const encoded = Buffer.from(normalized, 'utf8').toString('base64url')
  return `/api/files/${encoded}`
}

export function decodePublicFileId(encoded: string): string {
  const relative = Buffer.from(encoded, 'base64url').toString('utf8')
  if (!relative || relative.includes('..') || relative.startsWith('/')) {
    throw new Error('Invalid path')
  }
  return relative
}

export function resolveUploadPath(relativePath: string) {
  const root = uploadsRoot()
  const absolute = resolve(root, relativePath)
  if (!absolute.startsWith(root + sep) && absolute !== root) {
    throw new Error('Invalid path')
  }
  return absolute
}

function extFromName(name: string, mime?: string | null) {
  const fromName = extname(name).toLowerCase()
  if (fromName) return fromName
  if (mime?.includes('wav')) return '.wav'
  if (mime?.includes('webm')) return '.webm'
  if (mime?.includes('ogg')) return '.ogg'
  if (mime?.includes('mp4') || mime?.includes('m4a') || mime?.includes('aac'))
    return '.m4a'
  if (mime?.includes('mpeg') || mime?.includes('mp3')) return '.mp3'
  if (mime?.includes('png')) return '.png'
  if (mime?.includes('jpeg') || mime?.includes('jpg')) return '.jpg'
  if (mime?.includes('webp')) return '.webp'
  if (mime?.includes('gif')) return '.gif'
  if (mime?.includes('pdf')) return '.pdf'
  if (mime?.includes('markdown') || name.endsWith('.md')) return '.md'
  return ''
}

export async function saveUpload(
  formId: string,
  file: File | Blob,
  originalName = 'file',
): Promise<{ relativePath: string; mimeType: string; filename: string }> {
  const mimeType = file.type || 'application/octet-stream'
  const filename = originalName || 'file'
  const ext = extFromName(filename, mimeType)
  const relativePath = join(formId, `${createId()}${ext}`)
  const absolute = resolveUploadPath(relativePath)
  await mkdir(dirname(absolute), { recursive: true })
  const buffer = Buffer.from(await file.arrayBuffer())
  await writeFile(absolute, buffer)
  return { relativePath, mimeType, filename }
}

export async function removeUpload(relativePath: string | null | undefined) {
  if (!relativePath) return
  try {
    await unlink(resolveUploadPath(relativePath))
  } catch {
    // ignore missing files
  }
}

export const ALLOWED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
])

export const ALLOWED_FILE_TYPES = new Set([
  'application/pdf',
  'text/markdown',
  'text/plain',
  'text/x-markdown',
])

export const ALLOWED_AUDIO_TYPES = new Set([
  'audio/webm',
  'audio/ogg',
  'audio/mpeg',
  'audio/mp4',
  'audio/wav',
  'audio/x-wav',
  'audio/mp3',
  'video/webm', // some browsers record audio-only as video/webm
])
