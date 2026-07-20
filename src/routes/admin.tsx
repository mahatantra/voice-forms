import { Button, Input, Modal, useOverlayState } from '@heroui/react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import type { FormListItem } from '~/server/admin.server'
import {
  deleteFormFn,
  getAdminStatusFn,
  listFormsFn,
  lockAdminFn,
  unlockAdminFn,
} from '~/server/functions'

export const Route = createFileRoute('/admin')({
  loader: async () => {
    try {
      return await getAdminStatusFn()
    } catch {
      return { configured: false, unlocked: false }
    }
  },
  component: AdminPage,
})

function AdminPage() {
  const initial = Route.useLoaderData()
  const [configured, setConfigured] = useState(initial.configured)
  const [unlocked, setUnlocked] = useState(initial.unlocked)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [forms, setForms] = useState<FormListItem[] | null>(null)
  const [pendingDelete, setPendingDelete] = useState<FormListItem | null>(null)
  const [deleting, setDeleting] = useState(false)

  const confirmState = useOverlayState({
    isOpen: pendingDelete !== null,
    onOpenChange: (open) => {
      if (!open && !deleting) setPendingDelete(null)
    },
  })

  useEffect(() => {
    setConfigured(initial.configured)
    setUnlocked(initial.unlocked)
  }, [initial])

  useEffect(() => {
    if (!unlocked) {
      setForms(null)
      return
    }
    let cancelled = false
    ;(async () => {
      try {
        const list = await listFormsFn()
        if (!cancelled) setForms(list)
      } catch (e) {
        if (!cancelled) {
          setUnlocked(false)
          setError(e instanceof Error ? e.message : 'Could not load forms')
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [unlocked])

  async function unlock() {
    setBusy(true)
    setError(null)
    try {
      await unlockAdminFn({ data: { password } })
      setPassword('')
      setUnlocked(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unlock failed')
    } finally {
      setBusy(false)
    }
  }

  async function lock() {
    setBusy(true)
    try {
      await lockAdminFn()
      setUnlocked(false)
      setForms(null)
    } finally {
      setBusy(false)
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return
    setDeleting(true)
    setError(null)
    try {
      const list = await deleteFormFn({ data: { formId: pendingDelete.id } })
      setForms(list)
      setPendingDelete(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Delete failed')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <main className="page-shell flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide muted mb-1">
            Private
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            All forms
          </h1>
          <p className="muted text-sm mt-1 max-w-lg">
            Password-gated list of every form on this instance. Not for mentors
            — keep the password to yourself.
          </p>
        </div>
        <Link to="/" className="text-sm underline muted self-start">
          ← Home
        </Link>
      </div>

      {!configured ? (
        <div className="card-surface p-6">
          <p className="text-sm">
            Set{' '}
            <code className="text-xs bg-default-100 px-1.5 py-0.5 rounded">
              ADMIN_PASSWORD
            </code>{' '}
            in your{' '}
            <code className="text-xs bg-default-100 px-1.5 py-0.5 rounded">
              .env
            </code>{' '}
            file, then restart the server.
          </p>
        </div>
      ) : !unlocked ? (
        <div className="card-surface p-6 max-w-md flex flex-col gap-3">
          <label className="text-sm font-medium" htmlFor="admin-pw">
            Password
          </label>
          <Input
            id="admin-pw"
            type="password"
            value={password}
            placeholder="Enter the shared admin word"
            autoComplete="current-password"
            onChange={(e) => setPassword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && password.trim()) void unlock()
            }}
          />
          <Button
            variant="primary"
            isDisabled={busy || !password.trim()}
            onPress={unlock}
          >
            {busy ? 'Checking…' : 'Unlock'}
          </Button>
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm muted">
              {forms === null
                ? 'Loading…'
                : `${forms.length} form${forms.length === 1 ? '' : 's'}`}
            </p>
            <Button
              size="sm"
              variant="secondary"
              isDisabled={busy}
              onPress={lock}
            >
              Lock
            </Button>
          </div>

          {forms && forms.length === 0 ? (
            <div className="card-surface p-8 text-center muted text-sm">
              No forms yet.{' '}
              <Link to="/" className="underline">
                Create one
              </Link>
            </div>
          ) : null}

          <div className="flex flex-col gap-3">
            {forms?.map((f) => (
              <article
                key={f.id}
                className="card-surface p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <h2 className="font-semibold truncate">
                    {f.title || 'Untitled form'}
                  </h2>
                  {f.description ? (
                    <p className="text-sm muted line-clamp-2 mt-0.5">
                      {f.description}
                    </p>
                  ) : null}
                  <p className="text-xs muted mt-2">
                    {f.questionCount} question
                    {f.questionCount === 1 ? '' : 's'}
                    {' · '}
                    {f.answeredCount} answered
                    {' · '}
                    updated {formatRelative(f.updatedAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0 items-center">
                  <a
                    href={`/e/${f.editToken}`}
                    className="inline-flex items-center rounded-lg bg-default-900 text-white text-sm px-3 py-2 hover:opacity-90"
                  >
                    Edit
                  </a>
                  <a
                    href={`/f/${f.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center rounded-lg border border-default text-sm px-3 py-2 hover:bg-default-50"
                  >
                    Public ↗
                  </a>
                  <Button
                    size="sm"
                    variant="danger"
                    isDisabled={deleting}
                    onPress={() => setPendingDelete(f)}
                  >
                    Delete
                  </Button>
                </div>
              </article>
            ))}
          </div>
          {error ? <p className="text-sm text-red-600">{error}</p> : null}

          <Modal.Root state={confirmState}>
            <Modal.Backdrop isDismissable={!deleting}>
              <Modal.Container size="sm" placement="center">
                <Modal.Dialog>
                  <Modal.Header>
                    <Modal.Heading>Delete this form?</Modal.Heading>
                  </Modal.Header>
                  <Modal.Body>
                    <p className="text-sm leading-relaxed">
                      This permanently removes{' '}
                      <strong>
                        {pendingDelete?.title || 'Untitled form'}
                      </strong>
                      , all questions, answers, and uploaded files. This cannot
                      be undone.
                    </p>
                  </Modal.Body>
                  <Modal.Footer className="flex gap-2 justify-end flex-wrap">
                    <Button
                      variant="secondary"
                      isDisabled={deleting}
                      onPress={() => setPendingDelete(null)}
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="danger"
                      isDisabled={deleting}
                      onPress={() => void confirmDelete()}
                    >
                      {deleting ? 'Deleting…' : 'Yes, delete'}
                    </Button>
                  </Modal.Footer>
                </Modal.Dialog>
              </Modal.Container>
            </Modal.Backdrop>
          </Modal.Root>
        </>
      )}
    </main>
  )
}

function formatRelative(value: Date | string) {
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  const diff = Date.now() - d.getTime()
  const mins = Math.round(diff / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.round(mins / 60)
  if (hours < 48) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days}d ago`
  return d.toLocaleDateString()
}
