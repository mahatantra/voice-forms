import { createGroq } from '@ai-sdk/groq'
import { generateText, transcribe } from 'ai'
import { readFile } from 'node:fs/promises'
import { requireGroqApiKey } from '~/lib/env.server'
import { resolveUploadPath } from '~/lib/storage'

function getGroq() {
  return createGroq({ apiKey: requireGroqApiKey() })
}

export async function transcribeAudioFile(relativePath: string) {
  const groq = getGroq()
  const absolute = resolveUploadPath(relativePath)
  const buffer = await readFile(absolute)

  const result = await transcribe({
    model: groq.transcription('whisper-large-v3-turbo'),
    audio: buffer,
  })

  return result.text.trim()
}

export async function enhanceQuestionText(
  text: string,
  instruction?: string,
) {
  const groq = getGroq()
  const prompt = [
    'You help write short, clear form questions for async mentor Q&A.',
    'Rewrite the question text to be clearer and more concise.',
    'Keep the original intent. Do not add new topics.',
    'Return ONLY the improved question text, no quotes or preamble.',
    instruction?.trim()
      ? `Extra guidance from the author: ${instruction.trim()}`
      : '',
    '',
    'Original text:',
    text.trim() || '(empty)',
  ]
    .filter(Boolean)
    .join('\n')

  const { text: out } = await generateText({
    model: groq('llama-3.3-70b-versatile'),
    prompt,
    temperature: 0.4,
  })

  return out.trim()
}
