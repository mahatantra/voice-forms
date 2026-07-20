import type { FormPayload } from '~/server/forms.server'
import { AttachmentList } from './Attachments'
import { AudioPlayer } from './AudioPlayer'
import { AnswerEditor } from './AnswerEditor'

type Question = FormPayload['questions'][number]

export function QuestionView({
  formId,
  question,
  index,
  onChange,
  showAnswerEditor = true,
}: {
  formId: string
  question: Question
  index: number
  onChange: (form: FormPayload) => void
  showAnswerEditor?: boolean
}) {
  return (
    <section className="card-surface p-5 flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide muted">
          Question {index + 1}
        </p>
        {question.text ? (
          <p className="text-base leading-relaxed whitespace-pre-wrap">
            {question.text}
          </p>
        ) : (
          <p className="text-sm muted italic">No written question yet.</p>
        )}
        {question.voiceUrl ? (
          <AudioPlayer src={question.voiceUrl} label="Voice question" />
        ) : null}
        <AttachmentList items={question.attachments} />
      </div>

      {showAnswerEditor ? (
        <AnswerEditor formId={formId} question={question} onChange={onChange} />
      ) : question.answer ? (
        <div className="rounded-xl border border-default bg-emerald-50/50 p-4 flex flex-col gap-2">
          <p className="text-sm font-semibold">Answer</p>
          {question.answer.text ? (
            <p className="whitespace-pre-wrap text-sm">{question.answer.text}</p>
          ) : (
            <p className="text-sm muted italic">No text answer yet.</p>
          )}
          {question.answer.voiceUrl ? (
            <AudioPlayer src={question.answer.voiceUrl} label="Answer voice" />
          ) : null}
          {question.answer.imageUrl ? (
            <a href={question.answer.imageUrl} target="_blank" rel="noreferrer">
              <img
                src={question.answer.imageUrl}
                alt="Answer screenshot"
                className="max-h-48 rounded-lg border border-default"
              />
            </a>
          ) : null}
        </div>
      ) : (
        <p className="text-sm muted">No answer yet.</p>
      )}
    </section>
  )
}
