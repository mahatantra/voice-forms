import { relations, sql } from 'drizzle-orm'
import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'

export const forms = sqliteTable('forms', {
  id: text('id').primaryKey(),
  editToken: text('edit_token').notNull().unique(),
  title: text('title').notNull().default('Untitled form'),
  description: text('description').notNull().default(''),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
})

export const questions = sqliteTable('questions', {
  id: text('id').primaryKey(),
  formId: text('form_id')
    .notNull()
    .references(() => forms.id, { onDelete: 'cascade' }),
  position: integer('position').notNull().default(0),
  text: text('text').notNull().default(''),
  voicePath: text('voice_path'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
})

export const attachments = sqliteTable('attachments', {
  id: text('id').primaryKey(),
  questionId: text('question_id')
    .notNull()
    .references(() => questions.id, { onDelete: 'cascade' }),
  type: text('type', { enum: ['image', 'youtube', 'file'] }).notNull(),
  /** Relative storage path for image/file, or YouTube URL for youtube */
  pathOrUrl: text('path_or_url').notNull(),
  filename: text('filename'),
  mimeType: text('mime_type'),
  createdAt: integer('created_at', { mode: 'timestamp_ms' })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
})

export const answers = sqliteTable(
  'answers',
  {
    id: text('id').primaryKey(),
    questionId: text('question_id')
      .notNull()
      .references(() => questions.id, { onDelete: 'cascade' }),
    text: text('text').notNull().default(''),
    voicePath: text('voice_path'),
    imagePath: text('image_path'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (t) => [uniqueIndex('answers_question_id_uidx').on(t.questionId)],
)

export const formsRelations = relations(forms, ({ many }) => ({
  questions: many(questions),
}))

export const questionsRelations = relations(questions, ({ one, many }) => ({
  form: one(forms, { fields: [questions.formId], references: [forms.id] }),
  attachments: many(attachments),
  answer: one(answers),
}))

export const attachmentsRelations = relations(attachments, ({ one }) => ({
  question: one(questions, {
    fields: [attachments.questionId],
    references: [questions.id],
  }),
}))

export const answersRelations = relations(answers, ({ one }) => ({
  question: one(questions, {
    fields: [answers.questionId],
    references: [questions.id],
  }),
}))

export type Form = typeof forms.$inferSelect
export type Question = typeof questions.$inferSelect
export type Attachment = typeof attachments.$inferSelect
export type Answer = typeof answers.$inferSelect
