import { Button } from '@heroui/react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { createFormFn } from '~/server/functions'

export const Route = createFileRoute('/')({
  component: HomePage,
})

function HomePage() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function create() {
    setLoading(true)
    setError(null)
    try {
      const { editToken } = await createFormFn()
      // Remember edit tokens on this browser for convenience
      try {
        const raw = localStorage.getItem('voice-forms:recent') ?? '[]'
        const list = JSON.parse(raw) as string[]
        const next = [editToken, ...list.filter((t) => t !== editToken)].slice(
          0,
          20,
        )
        localStorage.setItem('voice-forms:recent', JSON.stringify(next))
      } catch {
        // ignore
      }
      await navigate({ to: '/e/$editToken', params: { editToken } })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create form')
      setLoading(false)
    }
  }

  return (
    <main className="page-shell">
      <div className="card-surface p-8 sm:p-12 flex flex-col gap-6 text-center items-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-default px-3 py-1 text-xs muted">
          Self-hostable · SQLite · no subscriptions
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight max-w-xl">
          Ask your mentor a batch of questions. Get answers async.
        </h1>
        <p className="muted max-w-lg leading-relaxed">
          Record short voice questions, polish the text, attach screenshots or
          YouTube links, then share one URL on WhatsApp. They type answers —
          no login for anyone.
        </p>
        <div className="flex flex-col sm:flex-row items-center gap-3">
          <Button
            size="lg"
            variant="primary"
            isDisabled={loading}
            onPress={create}
          >
            {loading ? 'Creating…' : 'Create a form'}
          </Button>
          <Link
            to="/admin"
            className="text-sm muted underline underline-offset-4 hover:text-foreground"
          >
            See all forms
          </Link>
        </div>
        {error ? <p className="text-sm text-red-600">{error}</p> : null}
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {[
          {
            title: 'Voice + text',
            body: 'Record a question, auto-transcribe with Whisper, edit the wording, optionally AI-enhance.',
          },
          {
            title: 'Shareable URL',
            body: 'One public link for the mentor. A private edit link for you. Perfect for WhatsApp.',
          },
          {
            title: 'Lean stack',
            body: 'Bun, TanStack Start, SQLite, Drizzle, HeroUI. Run it yourself in minutes.',
          },
        ].map((item) => (
          <div key={item.title} className="card-surface p-5 text-left">
            <h2 className="font-semibold mb-2">{item.title}</h2>
            <p className="text-sm muted leading-relaxed">{item.body}</p>
          </div>
        ))}
      </div>
    </main>
  )
}
