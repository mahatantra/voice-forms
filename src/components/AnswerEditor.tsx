import { Button, TextArea } from '@heroui/react'
import { useEffect, useRef, useState } from 'react'
import type { FormPayload } from '~/server/forms.server'
import {
  clearAnswerImageFn,
  saveAnswerTextFn,
  uploadAnswerImageFn,
  uploadAnswerVoiceFn,
} from '~/server/functions'
import { AttachmentList } from './Attachments'
import { AudioPlayer } from './AudioPlayer'
import { SaveStatus } from './SaveStatus'
import { extForMime, VoiceRecorder } from './VoiceRecorder'

type Question = FormPayload['questions'][number]

export function AnswerEditor({
  formId,
  question,
  onChange,
  readOnlyHint,
}: {
  formId: string
  question: Question
  onChange: (form: FormPayload) => void
  /** Shown under the answer box to nudge typing */
  readOnlyHint?: boolean
}) {
  const [text, setText] = useState(question.answer?.text ?? '')
  const [busy, setBusy] = useState(false)
  const [saveStatus, setSaveStatus] = useState<
    'idle' | 'saving' | 'saved' | 'error'
  >('idle')
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<number | null>(null)
  const imageInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setText(question.answer?.text ?? '')
  }, [question.answer?.text])

  function scheduleSave(next: string) {
    if (timer.current) window.clearTimeout(timer.current)
    // Typing again — clear sticky "Saved" until the next successful save
    setSaveStatus((s) => (s === 'saved' ? 'idle' : s))
    timer.current = window.setTimeout(async () => {
      setBusy(true)
      setSaveStatus('saving')
      setError(null)
      try {
        const form = await saveAnswerTextFn({
          data: { formId, questionId: question.id, text: next },
        })
        if (form) {
          onChange(form)
          setSaveStatus('saved') // stays until user types again
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to save answer')
        setSaveStatus('error')
      } finally {
        setBusy(false)
      }
    }, 450)
  }

  return (
    <div className="rounded-xl border border-default bg-white/70 p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold">Your answer</p>
      </div>

      <div>
        <TextArea
          fullWidth
          rows={4}
          value={text}
          placeholder="Type your answer here…"
          onChange={(e) => {
            const next = e.target.value
            setText(next)
            scheduleSave(next)
          }}
        />
        <SaveStatus status={saveStatus} />
      </div>
      {readOnlyHint !== false ? (
        <p className="text-xs muted">
          Typing is preferred. Voice is optional if that is easier for you.
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2 items-center">
        <VoiceRecorder
          disabled={busy}
          label="Record answer (optional)"
          onRecorded={async (blob, mimeType) => {
            setBusy(true)
            setError(null)
            try {
              const ext = extForMime(mimeType || blob.type)
              const fd = new FormData()
              fd.set('formId', formId)
              fd.set('questionId', question.id)
              fd.set(
                'file',
                new File([blob], `answer.${ext}`, {
                  type: mimeType || blob.type || 'audio/webm',
                }),
              )
              const form = await uploadAnswerVoiceFn({
                data: fd,
              })
              if (form) onChange(form)
            } catch (e) {
              setError(e instanceof Error ? e.message : 'Upload failed')
            } finally {
              setBusy(false)
            }
          }}
        />
        <input
          ref={imageInput}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            setBusy(true)
            setError(null)
            try {
              const fd = new FormData()
              fd.set('formId', formId)
              fd.set('questionId', question.id)
              fd.set('file', file)
              const form = await uploadAnswerImageFn({
                data: fd,
              })
              if (form) onChange(form)
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Upload failed')
            } finally {
              setBusy(false)
            }
          }}
        />
        <Button
          size="sm"
          variant="secondary"
          isDisabled={busy}
          onPress={() => imageInput.current?.click()}
        >
          📎 Screenshot
        </Button>
      </div>

      {question.answer?.voiceUrl ? (
        <AudioPlayer src={question.answer.voiceUrl} label="Answer voice note" />
      ) : null}

      {question.answer?.imageUrl ? (
        <AttachmentList
          items={[
            {
              id: `answer-image-${question.id}`,
              type: 'image',
              url: question.answer.imageUrl,
              filename: 'Screenshot',
              mimeType: 'image/*',
            },
          ]}
          editable
          onRemove={async () => {
            setBusy(true)
            try {
              const form = await clearAnswerImageFn({
                data: { formId, questionId: question.id },
              })
              if (form) onChange(form)
            } finally {
              setBusy(false)
            }
          }}
        />
      ) : null}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}
    </div>
  )
}
