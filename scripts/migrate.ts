/**
 * Apply Drizzle migrations (same idea as the Vite+Nitro guide's migrate script).
 * Runtime `ensureDb()` also migrates on boot; this is for CI / explicit ops.
 */
import { createClient } from '@libsql/client'
import { drizzle } from 'drizzle-orm/libsql'
import { migrate } from 'drizzle-orm/libsql/migrator'
import { resolve } from 'node:path'
import { ensureDir, getDatabasePath } from '../src/lib/env.server'

const dbPath = getDatabasePath()
ensureDir(resolve(dbPath, '..'))

const client = createClient({ url: `file:${dbPath}` })
await client.execute('PRAGMA foreign_keys = ON')
const db = drizzle(client)

await migrate(db, { migrationsFolder: resolve(process.cwd(), 'drizzle') })
console.log('Migrations applied →', dbPath)
client.close()
