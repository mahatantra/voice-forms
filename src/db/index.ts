import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { resolve } from 'node:path'
import {
  ensureDir,
  getDatabasePath,
  getUploadsDir,
} from '~/lib/env.server'
import * as schema from './schema'

const dbPath = getDatabasePath()
ensureDir(resolve(dbPath, '..'))
ensureDir(getUploadsDir())

const client = createClient({
  url: `file:${dbPath}`,
})

export const db = drizzle(client, { schema })

let migrated = false

/**
 * Apply Drizzle migrations once per process.
 * Prefer real migrations over ad-hoc CREATE TABLE IF NOT EXISTS.
 */
export async function ensureDb() {
  if (migrated) return
  // Match the guide: enforce FKs at the connection level.
  await client.execute('PRAGMA foreign_keys = ON')
  const migrationsFolder = resolve(process.cwd(), 'drizzle')
  await migrate(db, { migrationsFolder })
  migrated = true
}
