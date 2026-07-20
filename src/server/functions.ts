import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  deleteForm,
  isAdminConfigured,
  isAdminUnlocked,
  listAllForms,
  lockAdmin,
  unlockAdmin,
} from './admin.server'
import {
  clearAnswerImage,
  setAnswerImage,
  setAnswerVoice,
  upsertAnswerText,
} from './answers.server'
import { enhanceQuestionText, transcribeAudioFile } from './ai.server'
import {
  createFormRecord,
  getFormByEditToken,
  getPublicForm,
  updateFormMeta,
} from './forms.server'
import {
  addFileAttachment,
  addImageAttachment,
  addQuestion,
  addYoutubeAttachment,
  clearQuestionVoice,
  deleteQuestion,
  removeAttachment,
  setQuestionVoice,
  updateQuestionText,
} from './questions.server'
import { db, ensureDb } from '~/db'
import { and, eq } from 'drizzle-orm'
import { questions } from '~/db/schema'
import { requireFormByEditToken } from './forms.server'

export const createFormFn = createServerFn({ method: 'POST' }).handler(
  async () => {
    return createFormRecord()
  },
)

export const getPublicFormFn = createServerFn({ method: 'GET' })
  .validator(z.object({ formId: z.string().min(1) }))
  .handler(async ({ data }) => {
    const form = await getPublicForm(data.formId)
    if (!form) throw new Error('Form not found')
    return form
  })

export const getEditFormFn = createServerFn({ method: 'GET' })
  .validator(z.object({ editToken: z.string().min(1) }))
  .handler(async ({ data }) => {
    const form = await getFormByEditToken(data.editToken)
    if (!form) throw new Error('Form not found or invalid edit link')
    return form
  })

export const updateFormMetaFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      editToken: z.string().min(1),
      title: z.string().optional(),
      description: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    return updateFormMeta(data.editToken, {
      title: data.title,
      description: data.description,
    })
  })

export const addQuestionFn = createServerFn({ method: 'POST' })
  .validator(z.object({ editToken: z.string().min(1) }))
  .handler(async ({ data }) => addQuestion(data.editToken))

export const updateQuestionTextFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      editToken: z.string().min(1),
      questionId: z.string().min(1),
      text: z.string(),
    }),
  )
  .handler(async ({ data }) =>
    updateQuestionText(data.editToken, data.questionId, data.text),
  )

export const deleteQuestionFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      editToken: z.string().min(1),
      questionId: z.string().min(1),
    }),
  )
  .handler(async ({ data }) =>
    deleteQuestion(data.editToken, data.questionId),
  )

export const uploadQuestionVoiceFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => {
    if (!(data instanceof FormData)) throw new Error('Expected FormData')
    const editToken = String(data.get('editToken') ?? '')
    const questionId = String(data.get('questionId') ?? '')
    const file = data.get('file')
    if (!editToken || !questionId || !(file instanceof File)) {
      throw new Error('Missing editToken, questionId, or file')
    }
    return { editToken, questionId, file }
  })
  .handler(async ({ data }) =>
    setQuestionVoice(data.editToken, data.questionId, data.file),
  )

export const clearQuestionVoiceFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      editToken: z.string().min(1),
      questionId: z.string().min(1),
    }),
  )
  .handler(async ({ data }) =>
    clearQuestionVoice(data.editToken, data.questionId),
  )

export const transcribeQuestionVoiceFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      editToken: z.string().min(1),
      questionId: z.string().min(1),
    }),
  )
  .handler(async ({ data }) => {
    await ensureDb()
    const form = await requireFormByEditToken(data.editToken)
    const q = await db.query.questions.findFirst({
      where: and(
        eq(questions.id, data.questionId),
        eq(questions.formId, form.id),
      ),
    })
    if (!q?.voicePath) throw new Error('No voice recording on this question')
    const text = await transcribeAudioFile(q.voicePath)
    return updateQuestionText(data.editToken, data.questionId, text)
  })

export const enhanceQuestionTextFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      editToken: z.string().min(1),
      questionId: z.string().min(1),
      text: z.string(),
      instruction: z.string().optional(),
    }),
  )
  .handler(async ({ data }) => {
    const enhanced = await enhanceQuestionText(data.text, data.instruction)
    return updateQuestionText(data.editToken, data.questionId, enhanced)
  })

export const addImageAttachmentFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => {
    if (!(data instanceof FormData)) throw new Error('Expected FormData')
    const editToken = String(data.get('editToken') ?? '')
    const questionId = String(data.get('questionId') ?? '')
    const file = data.get('file')
    if (!editToken || !questionId || !(file instanceof File)) {
      throw new Error('Missing fields')
    }
    return { editToken, questionId, file }
  })
  .handler(async ({ data }) =>
    addImageAttachment(data.editToken, data.questionId, data.file),
  )

export const addFileAttachmentFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => {
    if (!(data instanceof FormData)) throw new Error('Expected FormData')
    const editToken = String(data.get('editToken') ?? '')
    const questionId = String(data.get('questionId') ?? '')
    const file = data.get('file')
    if (!editToken || !questionId || !(file instanceof File)) {
      throw new Error('Missing fields')
    }
    return { editToken, questionId, file }
  })
  .handler(async ({ data }) =>
    addFileAttachment(data.editToken, data.questionId, data.file),
  )

export const addYoutubeAttachmentFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      editToken: z.string().min(1),
      questionId: z.string().min(1),
      youtubeUrl: z.string().min(1),
    }),
  )
  .handler(async ({ data }) =>
    addYoutubeAttachment(data.editToken, data.questionId, data.youtubeUrl),
  )

export const removeAttachmentFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      editToken: z.string().min(1),
      attachmentId: z.string().min(1),
    }),
  )
  .handler(async ({ data }) =>
    removeAttachment(data.editToken, data.attachmentId),
  )

export const saveAnswerTextFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      formId: z.string().min(1),
      questionId: z.string().min(1),
      text: z.string(),
    }),
  )
  .handler(async ({ data }) =>
    upsertAnswerText(data.formId, data.questionId, data.text),
  )

export const uploadAnswerVoiceFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => {
    if (!(data instanceof FormData)) throw new Error('Expected FormData')
    const formId = String(data.get('formId') ?? '')
    const questionId = String(data.get('questionId') ?? '')
    const file = data.get('file')
    if (!formId || !questionId || !(file instanceof File)) {
      throw new Error('Missing fields')
    }
    return { formId, questionId, file }
  })
  .handler(async ({ data }) =>
    setAnswerVoice(data.formId, data.questionId, data.file),
  )

export const uploadAnswerImageFn = createServerFn({ method: 'POST' })
  .validator((data: unknown) => {
    if (!(data instanceof FormData)) throw new Error('Expected FormData')
    const formId = String(data.get('formId') ?? '')
    const questionId = String(data.get('questionId') ?? '')
    const file = data.get('file')
    if (!formId || !questionId || !(file instanceof File)) {
      throw new Error('Missing fields')
    }
    return { formId, questionId, file }
  })
  .handler(async ({ data }) =>
    setAnswerImage(data.formId, data.questionId, data.file),
  )

export const clearAnswerImageFn = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      formId: z.string().min(1),
      questionId: z.string().min(1),
    }),
  )
  .handler(async ({ data }) =>
    clearAnswerImage(data.formId, data.questionId),
  )

export const getAdminStatusFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    return {
      configured: isAdminConfigured(),
      unlocked: isAdminUnlocked(),
    }
  },
)

export const unlockAdminFn = createServerFn({ method: 'POST' })
  .validator(z.object({ password: z.string().min(1) }))
  .handler(async ({ data }) => {
    unlockAdmin(data.password)
    return { ok: true as const }
  })

export const lockAdminFn = createServerFn({ method: 'POST' }).handler(
  async () => {
    lockAdmin()
    return { ok: true as const }
  },
)

export const listFormsFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    return listAllForms()
  },
)

export const deleteFormFn = createServerFn({ method: 'POST' })
  .validator(z.object({ formId: z.string().min(1) }))
  .handler(async ({ data }) => {
    await deleteForm(data.formId)
    return listAllForms()
  })
