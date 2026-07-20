import { existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

/**
 * Server-only env + path helpers.
 * Inspired by minimal Nitro fullstack setups: one place for DB/data locations.
 */

function resolveFromCwd(path: string) {
  return resolve(process.cwd(), path)
}

/** SQLite file path. Prefer DB_FILE_NAME (guide-style), fall back to DATABASE_URL. */
export function getDatabasePath() {
  const fromEnv =
    process.env.DB_FILE_NAME ??
    process.env.DATABASE_URL ??
    './.data/voice-forms.db'
  // Allow absolute paths or paths relative to cwd
  return resolveFromCwd(fromEnv)
}

/** Root for uploads + other local artifacts. */
export function getDataDir() {
  const fromEnv = process.env.DATA_DIR
  if (fromEnv) return resolveFromCwd(fromEnv)
  // Keep uploads next to the DB by default
  return dirname(getDatabasePath())
}

export function getUploadsDir() {
  return resolve(getDataDir(), 'uploads')
}

export function ensureDir(path: string) {
  if (!existsSync(path)) {
    mkdirSync(path, { recursive: true })
  }
  return path
}

export function getGroqApiKey() {
  return process.env.GROQ_API_KEY ?? ''
}

export function requireGroqApiKey() {
  const key = getGroqApiKey()
  if (!key) {
    throw new Error(
      'GROQ_API_KEY is not set. Add it to your .env file (see .env.example).',
    )
  }
  return key
}

/** Shared secret for the /admin forms list. Empty = admin page locked. */
export function getAdminPassword() {
  return (process.env.ADMIN_PASSWORD ?? '').trim()
}
