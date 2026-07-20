import {
  deleteCookie,
  getCookie,
  setCookie,
} from '@tanstack/react-start/server'
import { desc, eq } from 'drizzle-orm'
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { db, ensureDb } from '~/db'
import { answers, forms, questions } from '~/db/schema'
import { getAdminPassword } from '~/lib/env.server'
import { uploadsRoot } from '~/lib/storage'

const COOKIE = 'vf_admin'

function cookieToken(password: string) {
  // Lightweight static gate — not multi-user auth.
  return `ok:${password.length}:${simpleHash(password)}`
}

function simpleHash(s: string) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16)
}

export function isAdminConfigured() {
  return Boolean(getAdminPassword())
}

export function isAdminUnlocked() {
  const password = getAdminPassword()
  if (!password) return false
  const cookie = getCookie(COOKIE)
  return cookie === cookieToken(password)
}

export function unlockAdmin(password: string) {
  const expected = getAdminPassword()
  if (!expected) {
    throw new Error(
      'Admin password is not configured (set ADMIN_PASSWORD in .env).',
    )
  }
  if (password !== expected) {
    throw new Error('Wrong password')
  }
  setCookie(COOKIE, cookieToken(expected), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 30, // 30 days
    secure: process.env.NODE_ENV === 'production',
  })
  return { ok: true as const }
}

export function lockAdmin() {
  deleteCookie(COOKIE)
  return { ok: true as const }
}

export type FormListItem = {
  id: string
  title: string
  description: string
  editToken: string
  createdAt: Date
  updatedAt: Date
  questionCount: number
  answeredCount: number
}

export async function listAllForms(): Promise<FormListItem[]> {
  if (!isAdminUnlocked()) {
    throw new Error('Unauthorized')
  }
  await ensureDb()

  const formRows = await db
    .select()
    .from(forms)
    .orderBy(desc(forms.updatedAt))

  if (!formRows.length) return []

  const questionRows = await db.select().from(questions)
  const answerRows = await db.select().from(answers)

  const questionsByForm = new Map<string, typeof questionRows>()
  for (const q of questionRows) {
    const list = questionsByForm.get(q.formId) ?? []
    list.push(q)
    questionsByForm.set(q.formId, list)
  }

  const answerByQuestion = new Map(answerRows.map((a) => [a.questionId, a]))

  return formRows.map((f) => {
    const qs = questionsByForm.get(f.id) ?? []
    let answeredCount = 0
    for (const q of qs) {
      const a = answerByQuestion.get(q.id)
      if (!a) continue
      if (
        a.text.trim().length > 0 ||
        a.voicePath ||
        a.imagePath
      ) {
        answeredCount++
      }
    }
    return {
      id: f.id,
      title: f.title,
      description: f.description,
      editToken: f.editToken,
      createdAt: f.createdAt,
      updatedAt: f.updatedAt,
      questionCount: qs.length,
      answeredCount,
    }
  })
}

/** Permanently delete a form, its questions/answers/attachments rows, and upload files. */
export async function deleteForm(formId: string) {
  if (!isAdminUnlocked()) {
    throw new Error('Unauthorized')
  }
  await ensureDb()

  const form = await db.query.forms.findFirst({
    where: eq(forms.id, formId),
  })
  if (!form) {
    throw new Error('Form not found')
  }

  // Cascades remove questions → attachments + answers (FK onDelete cascade)
  await db.delete(forms).where(eq(forms.id, formId))

  // Drop uploaded media for this form
  try {
    await rm(join(uploadsRoot(), formId), { recursive: true, force: true })
  } catch {
    // ignore missing dir
  }

  return { ok: true as const, id: formId }
}
