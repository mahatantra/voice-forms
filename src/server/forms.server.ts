import { asc, eq } from 'drizzle-orm'
import { db, ensureDb } from '~/db'
import { answers, attachments, forms, questions } from '~/db/schema'
import { createEditToken, createFormId, createId } from '~/lib/ids'
import { publicFileUrl } from '~/lib/storage'

export type FormPayload = {
  id: string
  title: string
  description: string
  createdAt: Date
  updatedAt: Date
  editToken?: string
  questions: Array<{
    id: string
    position: number
    text: string
    voiceUrl: string | null
    attachments: Array<{
      id: string
      type: 'image' | 'youtube' | 'file'
      url: string
      filename: string | null
      mimeType: string | null
    }>
    answer: {
      id: string
      text: string
      voiceUrl: string | null
      imageUrl: string | null
      updatedAt: Date
    } | null
  }>
}

function mapAttachment(a: typeof attachments.$inferSelect) {
  const isExternal = a.type === 'youtube'
  return {
    id: a.id,
    type: a.type,
    url: isExternal ? a.pathOrUrl : publicFileUrl(a.pathOrUrl),
    filename: a.filename,
    mimeType: a.mimeType,
  }
}

async function loadFormBy(
  where: { id: string } | { editToken: string },
  includeEditToken: boolean,
): Promise<FormPayload | null> {
  await ensureDb()

  const form =
    'id' in where
      ? await db.query.forms.findFirst({ where: eq(forms.id, where.id) })
      : await db.query.forms.findFirst({
          where: eq(forms.editToken, where.editToken),
        })

  if (!form) return null

  const qs = await db.query.questions.findMany({
    where: eq(questions.formId, form.id),
    orderBy: [asc(questions.position)],
    with: {
      attachments: true,
      answer: true,
    },
  })

  return {
    id: form.id,
    title: form.title,
    description: form.description,
    createdAt: form.createdAt,
    updatedAt: form.updatedAt,
    ...(includeEditToken ? { editToken: form.editToken } : {}),
    questions: qs.map((q) => ({
      id: q.id,
      position: q.position,
      text: q.text,
      voiceUrl: q.voicePath ? publicFileUrl(q.voicePath) : null,
      attachments: q.attachments.map(mapAttachment),
      answer: q.answer
        ? {
            id: q.answer.id,
            text: q.answer.text,
            voiceUrl: q.answer.voicePath
              ? publicFileUrl(q.answer.voicePath)
              : null,
            imageUrl: q.answer.imagePath
              ? publicFileUrl(q.answer.imagePath)
              : null,
            updatedAt: q.answer.updatedAt,
          }
        : null,
    })),
  }
}

export async function createFormRecord() {
  await ensureDb()
  const id = createFormId()
  const editToken = createEditToken()
  const now = new Date()

  await db.insert(forms).values({
    id,
    editToken,
    title: 'Untitled form',
    description: '',
    createdAt: now,
    updatedAt: now,
  })

  // Seed one empty question so the editor isn't blank
  await db.insert(questions).values({
    id: createId(),
    formId: id,
    position: 0,
    text: '',
    createdAt: now,
    updatedAt: now,
  })

  return { id, editToken }
}

export async function getPublicForm(formId: string) {
  return loadFormBy({ id: formId }, false)
}

export async function getFormByEditToken(editToken: string) {
  return loadFormBy({ editToken }, true)
}

export async function requireFormByEditToken(editToken: string) {
  await ensureDb()
  const form = await db.query.forms.findFirst({
    where: eq(forms.editToken, editToken),
  })
  if (!form) throw new Error('Form not found or invalid edit link')
  return form
}

export async function updateFormMeta(
  editToken: string,
  data: { title?: string; description?: string },
) {
  await ensureDb()
  const form = await requireFormByEditToken(editToken)
  const now = new Date()
  await db
    .update(forms)
    .set({
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.description !== undefined
        ? { description: data.description }
        : {}),
      updatedAt: now,
    })
    .where(eq(forms.id, form.id))
  return getFormByEditToken(editToken)
}

export async function touchForm(formId: string) {
  await db
    .update(forms)
    .set({ updatedAt: new Date() })
    .where(eq(forms.id, formId))
}
