import { Button, Input, TextArea } from '@heroui/react'
import { useEffect, useRef, useState } from 'react'
import type { FormPayload } from '~/server/forms.server'
import {
  addFileAttachmentFn,
  addImageAttachmentFn,
  addYoutubeAttachmentFn,
  clearQuestionVoiceFn,
  deleteQuestionFn,
  enhanceQuestionTextFn,
  removeAttachmentFn,
  transcribeQuestionVoiceFn,
  updateQuestionTextFn,
  uploadQuestionVoiceFn,
} from '~/server/functions'
import { AttachmentList } from './Attachments'
import { AudioPlayer } from './AudioPlayer'
import { extForMime, VoiceRecorder } from './VoiceRecorder'

type Question = FormPayload['questions'][number]

export function QuestionEditor({
  editToken,
  question,
  index,
  onChange,
}: {
  editToken: string
  question: Question
  index: number
  onChange: (form: FormPayload) => void
}) {
  const [text, setText] = useState(question.text)
  const [instruction, setInstruction] = useState('')
  const [showEnhance, setShowEnhance] = useState(false)
  const [youtubeUrl, setYoutubeUrl] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [localPreview, setLocalPreview] = useState<string | null>(null)
  const saveTimer = useRef<number | null>(null)
  const imageInput = useRef<HTMLInputElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setText(question.text)
  }, [question.text])

  useEffect(() => {
    // Prefer server URL once available; revoke stale local previews
    if (question.voiceUrl && localPreview) {
      URL.revokeObjectURL(localPreview)
      setLocalPreview(null)
    }
  }, [question.voiceUrl, localPreview])

  useEffect(() => {
    return () => {
      if (localPreview) URL.revokeObjectURL(localPreview)
    }
  }, [localPreview])

  function scheduleSave(next: string) {
    if (saveTimer.current) window.clearTimeout(saveTimer.current)
    saveTimer.current = window.setTimeout(async () => {
      try {
        const form = await updateQuestionTextFn({
          data: { editToken, questionId: question.id, text: next },
        })
        if (form) onChange(form)
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to save')
      }
    }, 500)
  }

  async function run(label: string, fn: () => Promise<FormPayload | null | undefined>) {
    setBusy(label)
    setError(null)
    try {
      const form = await fn()
      if (form) onChange(form)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong')
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="card-surface p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold text-lg">Question {index + 1}</h3>
        <Button
          size="sm"
          variant="ghost"
          isDisabled={!!busy}
          onPress={() =>
            run('delete', () =>
              deleteQuestionFn({ data: { editToken, questionId: question.id } }),
            )
          }
        >
          Delete
        </Button>
      </div>

      <div className="flex flex-col gap-2">
        <VoiceRecorder
          disabled={!!busy}
          label="Record question"
          onRecorded={async (blob, mimeType) => {
            // Instant local preview so replay works even if server MIME is picky
            if (localPreview) URL.revokeObjectURL(localPreview)
            setLocalPreview(URL.createObjectURL(blob))
            const ext = extForMime(mimeType || blob.type)
            const fd = new FormData()
            fd.set('editToken', editToken)
            fd.set('questionId', question.id)
            fd.set(
              'file',
              new File([blob], `question.${ext}`, {
                type: mimeType || blob.type || 'audio/webm',
              }),
            )
            await run('upload-voice', () =>
              uploadQuestionVoiceFn({ data: fd }),
            )
          }}
        />
        {localPreview || question.voiceUrl ? (
          <div className="flex flex-col gap-2">
            <AudioPlayer
              key={localPreview || question.voiceUrl || 'voice'}
              src={(localPreview || question.voiceUrl)!}
              label="Your voice note"
            />
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                isDisabled={!!busy}
                onPress={() =>
                  run('transcribe', () =>
                    transcribeQuestionVoiceFn({
                      data: { editToken, questionId: question.id },
                    }),
                  )
                }
              >
                {busy === 'transcribe' ? 'Transcribing…' : 'Transcribe with Whisper'}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                isDisabled={!!busy}
                onPress={() =>
                  run('clear-voice', () =>
                    clearQuestionVoiceFn({
                      data: { editToken, questionId: question.id },
                    }),
                  )
                }
              >
                Remove voice
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-sm font-medium" htmlFor={`q-text-${question.id}`}>
          Question text
        </label>
        <TextArea
          id={`q-text-${question.id}`}
          value={text}
          fullWidth
          rows={3}
          placeholder="Type the question, or record and transcribe…"
          onChange={(e) => {
            const next = e.target.value
            setText(next)
            scheduleSave(next)
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            isDisabled={!!busy || !text.trim()}
            onPress={() => setShowEnhance((v) => !v)}
          >
            ✨ AI enhance
          </Button>
        </div>
        {showEnhance ? (
          <div className="rounded-lg border border-default p-3 flex flex-col gap-2 bg-default-50">
            <label className="text-xs font-medium muted" htmlFor={`enh-${question.id}`}>
              How should it be enhanced? (optional)
            </label>
            <Input
              id={`enh-${question.id}`}
              value={instruction}
              placeholder="e.g. make it shorter, more technical, bullet-style…"
              onChange={(e) => setInstruction(e.target.value)}
            />
            <Button
              size="sm"
              variant="primary"
              isDisabled={!!busy || !text.trim()}
              onPress={() =>
                run('enhance', () =>
                  enhanceQuestionTextFn({
                    data: {
                      editToken,
                      questionId: question.id,
                      text,
                      instruction: instruction || undefined,
                    },
                  }),
                )
              }
            >
              {busy === 'enhance' ? 'Enhancing…' : 'Apply enhancement'}
            </Button>
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">Attachments</p>
        <AttachmentList
          items={question.attachments}
          editable
          onRemove={(id) =>
            run('rm-att', () =>
              removeAttachmentFn({ data: { editToken, attachmentId: id } }),
            )
          }
        />
        <div className="flex flex-wrap gap-2 items-center">
          <input
            ref={imageInput}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              const fd = new FormData()
              fd.set('editToken', editToken)
              fd.set('questionId', question.id)
              fd.set('file', file)
              await run('img', () => addImageAttachmentFn({ data: fd }))
            }}
          />
          <input
            ref={fileInput}
            type="file"
            accept=".pdf,.md,.markdown,application/pdf,text/markdown,text/plain"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              const fd = new FormData()
              fd.set('editToken', editToken)
              fd.set('questionId', question.id)
              fd.set('file', file)
              await run('file', () => addFileAttachmentFn({ data: fd }))
            }}
          />
          <Button size="sm" variant="secondary" onPress={() => imageInput.current?.click()}>
            + Image
          </Button>
          <Button size="sm" variant="secondary" onPress={() => fileInput.current?.click()}>
            + PDF / Markdown
          </Button>
        </div>
        <div className="flex flex-wrap gap-2 items-end">
          <div className="flex-1 min-w-[200px]">
            <Input
              value={youtubeUrl}
              placeholder="YouTube URL"
              onChange={(e) => setYoutubeUrl(e.target.value)}
            />
          </div>
          <Button
            size="sm"
            variant="secondary"
            isDisabled={!youtubeUrl.trim() || !!busy}
            onPress={() =>
              run('yt', async () => {
                const form = await addYoutubeAttachmentFn({
                  data: {
                    editToken,
                    questionId: question.id,
                    youtubeUrl,
                  },
                })
                setYoutubeUrl('')
                return form
              })
            }
          >
            + YouTube
          </Button>
        </div>
      </div>

      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      {busy ? <p className="text-xs muted">Working: {busy}…</p> : null}
    </section>
  )
}
