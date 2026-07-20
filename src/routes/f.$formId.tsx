import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { QuestionView } from '~/components/QuestionView'
import type { FormPayload } from '~/server/forms.server'
import { getPublicFormFn } from '~/server/functions'

export const Route = createFileRoute('/f/$formId')({
  loader: async ({ params }) => {
    return getPublicFormFn({ data: { formId: params.formId } })
  },
  component: PublicFormPage,
  errorComponent: ({ error }) => (
    <main className="page-shell">
      <div className="card-surface p-8 text-center">
        <h1 className="text-xl font-semibold mb-2">Form not found</h1>
        <p className="muted text-sm mb-4">
          {error instanceof Error ? error.message : 'Unknown error'}
        </p>
        <Link to="/" className="text-sm underline">
          Home
        </Link>
      </div>
    </main>
  ),
})

function PublicFormPage() {
  const initial = Route.useLoaderData()
  const [form, setForm] = useState<FormPayload>(initial)

  useEffect(() => {
    setForm(initial)
  }, [initial])

  return (
    <main className="page-shell flex flex-col gap-6">
      <header className="card-surface p-6 flex flex-col gap-2">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
          {form.title || 'Untitled form'}
        </h1>
        {form.description ? (
          <p className="muted whitespace-pre-wrap leading-relaxed">
            {form.description}
          </p>
        ) : null}
        <p className="text-xs muted">
          {form.questions.length} question
          {form.questions.length === 1 ? '' : 's'} · answers save
          automatically · no account needed
        </p>
      </header>

      <div className="flex flex-col gap-4">
        {form.questions.map((q, i) => (
          <QuestionView
            key={q.id}
            formId={form.id}
            question={q}
            index={i}
            onChange={setForm}
            showAnswerEditor
          />
        ))}
      </div>

      {form.questions.length === 0 ? (
        <p className="text-center muted text-sm">
          This form has no questions yet.
        </p>
      ) : (
        <p className="text-center text-sm muted">
          Thanks — your answers are saved as you type.
        </p>
      )}
    </main>
  )
}
