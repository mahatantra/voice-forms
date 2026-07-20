import { and, asc, eq, max } from 'drizzle-orm'
import { db, ensureDb } from '~/db'
import { attachments, questions } from '~/db/schema'
import { createId } from '~/lib/ids'
import {
  ALLOWED_FILE_TYPES,
  ALLOWED_IMAGE_TYPES,
  removeUpload,
  saveUpload,
} from '~/lib/storage'
import { extractYoutubeId, youtubeWatchUrl } from '~/lib/youtube'
import {
  getFormByEditToken,
  requireFormByEditToken,
  touchForm,
} from './forms.server'

export async function addQuestion(editToken: string) {
  await ensureDb()
  const form = await requireFormByEditToken(editToken)

  const [row] = await db
    .select({ maxPos: max(questions.position) })
    .from(questions)
    .where(eq(questions.formId, form.id))

  const position = (row?.maxPos ?? -1) + 1
  const now = new Date()
  const id = createId()

  await db.insert(questions).values({
    id,
    formId: form.id,
    position,
    text: '',
    createdAt: now,
    updatedAt: now,
  })
  await touchForm(form.id)
  return getFormByEditToken(editToken)
}

export async function updateQuestionText(
  editToken: string,
  questionId: string,
  text: string,
) {
  await ensureDb()
  const form = await requireFormByEditToken(editToken)
  const q = await db.query.questions.findFirst({
    where: and(eq(questions.id, questionId), eq(questions.formId, form.id)),
  })
  if (!q) throw new Error('Question not found')

  await db
    .update(questions)
    .set({ text, updatedAt: new Date() })
    .where(eq(questions.id, questionId))
  await touchForm(form.id)
  return getFormByEditToken(editToken)
}

export async function deleteQuestion(editToken: string, questionId: string) {
  await ensureDb()
  const form = await requireFormByEditToken(editToken)
  const q = await db.query.questions.findFirst({
    where: and(eq(questions.id, questionId), eq(questions.formId, form.id)),
    with: { attachments: true },
  })
  if (!q) throw new Error('Question not found')

  await removeUpload(q.voicePath)
  for (const a of q.attachments) {
    if (a.type !== 'youtube') await removeUpload(a.pathOrUrl)
  }

  await db.delete(questions).where(eq(questions.id, questionId))

  // Re-pack positions
  const remaining = await db.query.questions.findMany({
    where: eq(questions.formId, form.id),
    orderBy: [asc(questions.position)],
  })
  for (let i = 0; i < remaining.length; i++) {
    const item = remaining[i]!
    if (item.position !== i) {
      await db
        .update(questions)
        .set({ position: i })
        .where(eq(questions.id, item.id))
    }
  }

  await touchForm(form.id)
  return getFormByEditToken(editToken)
}

export async function setQuestionVoice(
  editToken: string,
  questionId: string,
  file: File,
) {
  await ensureDb()
  const form = await requireFormByEditToken(editToken)
  const q = await db.query.questions.findFirst({
    where: and(eq(questions.id, questionId), eq(questions.formId, form.id)),
  })
  if (!q) throw new Error('Question not found')

  await removeUpload(q.voicePath)
  const saved = await saveUpload(form.id, file, file.name || 'voice.webm')
  await db
    .update(questions)
    .set({ voicePath: saved.relativePath, updatedAt: new Date() })
    .where(eq(questions.id, questionId))
  await touchForm(form.id)
  return getFormByEditToken(editToken)
}

export async function clearQuestionVoice(
  editToken: string,
  questionId: string,
) {
  await ensureDb()
  const form = await requireFormByEditToken(editToken)
  const q = await db.query.questions.findFirst({
    where: and(eq(questions.id, questionId), eq(questions.formId, form.id)),
  })
  if (!q) throw new Error('Question not found')
  await removeUpload(q.voicePath)
  await db
    .update(questions)
    .set({ voicePath: null, updatedAt: new Date() })
    .where(eq(questions.id, questionId))
  await touchForm(form.id)
  return getFormByEditToken(editToken)
}

export async function addImageAttachment(
  editToken: string,
  questionId: string,
  file: File,
) {
  await ensureDb()
  const form = await requireFormByEditToken(editToken)
  const q = await db.query.questions.findFirst({
    where: and(eq(questions.id, questionId), eq(questions.formId, form.id)),
  })
  if (!q) throw new Error('Question not found')
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Only PNG, JPEG, WebP, or GIF images are allowed')
  }

  const saved = await saveUpload(form.id, file, file.name || 'image.png')
  await db.insert(attachments).values({
    id: createId(),
    questionId,
    type: 'image',
    pathOrUrl: saved.relativePath,
    filename: saved.filename,
    mimeType: saved.mimeType,
  })
  await touchForm(form.id)
  return getFormByEditToken(editToken)
}

export async function addFileAttachment(
  editToken: string,
  questionId: string,
  file: File,
) {
  await ensureDb()
  const form = await requireFormByEditToken(editToken)
  const q = await db.query.questions.findFirst({
    where: and(eq(questions.id, questionId), eq(questions.formId, form.id)),
  })
  if (!q) throw new Error('Question not found')

  const isMd =
    file.name.toLowerCase().endsWith('.md') ||
    file.name.toLowerCase().endsWith('.markdown')
  if (!ALLOWED_FILE_TYPES.has(file.type) && !isMd) {
    throw new Error('Only PDF or Markdown files are allowed')
  }

  const saved = await saveUpload(form.id, file, file.name || 'file')
  await db.insert(attachments).values({
    id: createId(),
    questionId,
    type: 'file',
    pathOrUrl: saved.relativePath,
    filename: saved.filename,
    mimeType: saved.mimeType,
  })
  await touchForm(form.id)
  return getFormByEditToken(editToken)
}

export async function addYoutubeAttachment(
  editToken: string,
  questionId: string,
  youtubeUrl: string,
) {
  await ensureDb()
  const form = await requireFormByEditToken(editToken)
  const q = await db.query.questions.findFirst({
    where: and(eq(questions.id, questionId), eq(questions.formId, form.id)),
  })
  if (!q) throw new Error('Question not found')

  const videoId = extractYoutubeId(youtubeUrl)
  if (!videoId) throw new Error('Invalid YouTube URL')

  await db.insert(attachments).values({
    id: createId(),
    questionId,
    type: 'youtube',
    pathOrUrl: youtubeWatchUrl(videoId),
    filename: null,
    mimeType: null,
  })
  await touchForm(form.id)
  return getFormByEditToken(editToken)
}

export async function removeAttachment(
  editToken: string,
  attachmentId: string,
) {
  await ensureDb()
  const form = await requireFormByEditToken(editToken)
  const att = await db.query.attachments.findFirst({
    where: eq(attachments.id, attachmentId),
    with: { question: true },
  })
  if (!att || att.question.formId !== form.id) {
    throw new Error('Attachment not found')
  }
  if (att.type !== 'youtube') await removeUpload(att.pathOrUrl)
  await db.delete(attachments).where(eq(attachments.id, attachmentId))
  await touchForm(form.id)
  return getFormByEditToken(editToken)
}
