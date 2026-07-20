import { and, eq } from 'drizzle-orm'
import { db, ensureDb } from '~/db'
import { answers, questions } from '~/db/schema'
import { createId } from '~/lib/ids'
import {
  ALLOWED_IMAGE_TYPES,
  removeUpload,
  saveUpload,
} from '~/lib/storage'
import { getPublicForm } from './forms.server'

async function requireQuestionOnForm(formId: string, questionId: string) {
  const q = await db.query.questions.findFirst({
    where: and(eq(questions.id, questionId), eq(questions.formId, formId)),
  })
  if (!q) throw new Error('Question not found')
  return q
}

export async function upsertAnswerText(
  formId: string,
  questionId: string,
  text: string,
) {
  await ensureDb()
  await requireQuestionOnForm(formId, questionId)
  const existing = await db.query.answers.findFirst({
    where: eq(answers.questionId, questionId),
  })
  const now = new Date()

  if (existing) {
    await db
      .update(answers)
      .set({ text, updatedAt: now })
      .where(eq(answers.id, existing.id))
  } else {
    await db.insert(answers).values({
      id: createId(),
      questionId,
      text,
      createdAt: now,
      updatedAt: now,
    })
  }

  return getPublicForm(formId)
}

export async function setAnswerVoice(
  formId: string,
  questionId: string,
  file: File,
) {
  await ensureDb()
  await requireQuestionOnForm(formId, questionId)
  const existing = await db.query.answers.findFirst({
    where: eq(answers.questionId, questionId),
  })
  const now = new Date()
  const saved = await saveUpload(formId, file, file.name || 'answer.webm')

  if (existing) {
    await removeUpload(existing.voicePath)
    await db
      .update(answers)
      .set({ voicePath: saved.relativePath, updatedAt: now })
      .where(eq(answers.id, existing.id))
  } else {
    await db.insert(answers).values({
      id: createId(),
      questionId,
      text: '',
      voicePath: saved.relativePath,
      createdAt: now,
      updatedAt: now,
    })
  }

  return getPublicForm(formId)
}

export async function setAnswerImage(
  formId: string,
  questionId: string,
  file: File,
) {
  await ensureDb()
  await requireQuestionOnForm(formId, questionId)
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Only PNG, JPEG, WebP, or GIF images are allowed')
  }

  const existing = await db.query.answers.findFirst({
    where: eq(answers.questionId, questionId),
  })
  const now = new Date()
  const saved = await saveUpload(formId, file, file.name || 'screenshot.png')

  if (existing) {
    await removeUpload(existing.imagePath)
    await db
      .update(answers)
      .set({ imagePath: saved.relativePath, updatedAt: now })
      .where(eq(answers.id, existing.id))
  } else {
    await db.insert(answers).values({
      id: createId(),
      questionId,
      text: '',
      imagePath: saved.relativePath,
      createdAt: now,
      updatedAt: now,
    })
  }

  return getPublicForm(formId)
}

export async function clearAnswerImage(formId: string, questionId: string) {
  await ensureDb()
  await requireQuestionOnForm(formId, questionId)
  const existing = await db.query.answers.findFirst({
    where: eq(answers.questionId, questionId),
  })
  if (!existing) return getPublicForm(formId)
  await removeUpload(existing.imagePath)
  await db
    .update(answers)
    .set({ imagePath: null, updatedAt: new Date() })
    .where(eq(answers.id, existing.id))
  return getPublicForm(formId)
}
