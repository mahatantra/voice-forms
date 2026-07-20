import { Button, Input, TextArea } from '@heroui/react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { QuestionEditor } from '~/components/QuestionEditor'
import { QuestionView } from '~/components/QuestionView'
import { ShareBar } from '~/components/ShareBar'
import type { FormPayload } from '~/server/forms.server'
import {
  addQuestionFn,
  getEditFormFn,
  updateFormMetaFn,
} from '~/server/functions'

export const Route = createFileRoute('/e/$editToken')({
  loader: async ({ params }) => {
    return getEditFormFn({ data: { editToken: params.editToken } })
  },
  component: EditFormPage,
  errorComponent: ({ error }) => (
    <main className="page-shell">
      <div className="card-surface p-8 text-center">
        <h1 className="text-xl font-semibold mb-2">Cannot open edit link</h1>
        <p className="muted text-sm mb-4">
          {error instanceof Error ? error.message : 'Unknown error'}
        </p>
        <Link to="/" className="text-sm underline">
          Create a new form
        </Link>
      </div>
    </main>
  ),
})

function EditFormPage() {
  const editToken = Route.useParams().editToken
  const initial = Route.useLoaderData()
  const [form, setForm] = useState<FormPayload>(initial)
  const [title, setTitle] = useState(initial.title)
  const [description, setDescription] = useState(initial.description)
  const [tab, setTab] = useState<'edit' | 'answers'>('edit')
  const [metaBusy, setMetaBusy] = useState(false)
  const [addBusy, setAddBusy] = useState(false)

  useEffect(() => {
    setForm(initial)
    setTitle(initial.title)
    setDescription(initial.description)
  }, [initial])

  const origin =
    typeof window !== 'undefined' ? window.location.origin : ''
  const publicUrl = useMemo(
    () => (origin ? `${origin}/f/${form.id}` : `/f/${form.id}`),
    [origin, form.id],
  )
  const editUrl = useMemo(
    () => (origin ? `${origin}/e/${editToken}` : `/e/${editToken}`),
    [origin, editToken],
  )

  async function saveMeta(nextTitle: string, nextDescription: string) {
    setMetaBusy(true)
    try {
      const updated = await updateFormMetaFn({
        data: {
          editToken,
          title: nextTitle,
          description: nextDescription,
        },
      })
      if (updated) setForm(updated)
    } finally {
      setMetaBusy(false)
    }
  }

  return (
    <main className="page-shell flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide muted">
          Edit mode · keep this link private
        </p>
        <Input
          value={title}
          fullWidth
          className="text-2xl font-bold"
          placeholder="Form title"
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => {
            if (title !== form.title) void saveMeta(title, description)
          }}
        />
        <TextArea
          value={description}
          fullWidth
          rows={2}
          placeholder="Optional description for your mentor"
          onChange={(e) => setDescription(e.target.value)}
          onBlur={() => {
            if (description !== form.description)
              void saveMeta(title, description)
          }}
        />
        {metaBusy ? <p className="text-xs muted">Saving title…</p> : null}
      </div>

      <ShareBar publicUrl={publicUrl} editUrl={editUrl} />

      <div className="flex gap-2">
        <Button
          size="sm"
          variant={tab === 'edit' ? 'primary' : 'secondary'}
          onPress={() => setTab('edit')}
        >
          Edit questions
        </Button>
        <Button
          size="sm"
          variant={tab === 'answers' ? 'primary' : 'secondary'}
          onPress={() => setTab('answers')}
        >
          View answers
        </Button>
        <a
          href={publicUrl}
          target="_blank"
          rel="noreferrer"
          className="ml-auto text-sm underline self-center muted"
        >
          Open public form ↗
        </a>
      </div>

      {tab === 'edit' ? (
        <div className="flex flex-col gap-4">
          {form.questions.map((q, i) => (
            <QuestionEditor
              key={q.id}
              editToken={editToken}
              question={q}
              index={i}
              onChange={setForm}
            />
          ))}

          <button
            type="button"
            disabled={addBusy}
            onClick={async () => {
              setAddBusy(true)
              try {
                const updated = await addQuestionFn({ data: { editToken } })
                if (updated) setForm(updated)
              } finally {
                setAddBusy(false)
              }
            }}
            className="card-surface border-dashed border-2 border-default p-8 text-center hover:bg-white transition cursor-pointer disabled:opacity-50"
          >
            <div className="text-3xl mb-2">＋</div>
            <div className="font-semibold">
              {addBusy ? 'Adding…' : 'Add another question'}
            </div>
            <p className="text-sm muted mt-1">
              Aim for 10–20. Split bigger sets into multiple forms.
            </p>
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {form.questions.length === 0 ? (
            <p className="muted text-sm">No questions yet.</p>
          ) : (
            form.questions.map((q, i) => (
              <QuestionView
                key={q.id}
                formId={form.id}
                question={q}
                index={i}
                onChange={setForm}
                showAnswerEditor={false}
              />
            ))
          )}
        </div>
      )}
    </main>
  )
}
