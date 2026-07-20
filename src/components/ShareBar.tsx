import { Button, Input } from '@heroui/react'
import { useState } from 'react'

export function ShareBar({
  publicUrl,
  editUrl,
}: {
  publicUrl: string
  editUrl: string
}) {
  const [copied, setCopied] = useState<'public' | 'edit' | null>(null)

  async function copy(kind: 'public' | 'edit', value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(kind)
      window.setTimeout(() => setCopied(null), 1500)
    } catch {
      // fallback: select is enough for mobile in many cases
    }
  }

  return (
    <div className="card-surface p-4 flex flex-col gap-4">
      <div>
        <p className="text-sm font-semibold mb-1">Share with your mentor</p>
        <p className="text-xs muted mb-2">
          Send this link via WhatsApp. They can answer without signing up.
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input value={publicUrl} readOnly fullWidth />
          <Button
            variant="primary"
            onPress={() => copy('public', publicUrl)}
          >
            {copied === 'public' ? 'Copied!' : 'Copy link'}
          </Button>
        </div>
      </div>
      <div>
        <p className="text-sm font-semibold mb-1">Your private edit link</p>
        <p className="text-xs muted mb-2">
          Bookmark this. Anyone with it can edit the form and see answers.
          We do not store it elsewhere.
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input value={editUrl} readOnly fullWidth />
          <Button variant="secondary" onPress={() => copy('edit', editUrl)}>
            {copied === 'edit' ? 'Copied!' : 'Copy edit link'}
          </Button>
        </div>
      </div>
    </div>
  )
}
