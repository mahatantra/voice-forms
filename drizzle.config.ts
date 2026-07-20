import { defineConfig } from 'drizzle-kit'

// Align with runtime: DB_FILE_NAME preferred, then DATABASE_URL, then default under .data/
const databaseUrl =
  process.env.DB_FILE_NAME ??
  process.env.DATABASE_URL ??
  './.data/voice-forms.db'

export default defineConfig({
  dialect: 'sqlite',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: {
    url: databaseUrl,
  },
})
