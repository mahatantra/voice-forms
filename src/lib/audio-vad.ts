import { monoPcm16WavBlob } from './audio-wav'

/**
 * Silero VAD (via @ricky0123/vad-web) — strip non-speech (silence / long gaps).
 *
 * IMPORTANT: packages are loaded with dynamic import() so they never enter the
 * SSR / server function graph (onnxruntime-web uses `require` and breaks Rolldown).
 */

const VAD_BASE = '/vad/'
const MODEL_URL = `${VAD_BASE}silero_vad_legacy.onnx`

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let vadPromise: Promise<any> | null = null

async function getVad() {
  if (typeof window === 'undefined') {
    throw new Error('Silero VAD is browser-only')
  }
  if (!vadPromise) {
    vadPromise = (async () => {
      const { NonRealTimeVAD } = await import('@ricky0123/vad-web')
      return NonRealTimeVAD.new({
        modelURL: MODEL_URL,
        positiveSpeechThreshold: 0.5,
        negativeSpeechThreshold: 0.35,
        redemptionMs: 400,
        preSpeechPadMs: 250,
        minSpeechMs: 200,
        ortConfig: (ort: {
          env: { wasm: { wasmPaths: string; numThreads: number } }
        }) => {
          ort.env.wasm.wasmPaths = VAD_BASE
          ort.env.wasm.numThreads = 1
        },
      })
    })().catch((err) => {
      vadPromise = null
      throw err
    })
  }
  return vadPromise
}

function concatFloat32(parts: Float32Array[]): Float32Array {
  let total = 0
  for (const p of parts) total += p.length
  const out = new Float32Array(total)
  let offset = 0
  for (const p of parts) {
    out.set(p, offset)
    offset += p.length
  }
  return out
}

export type VadResult = {
  blob: Blob
  mimeType: string
  speechSegments: number
  usedVad: boolean
}

/**
 * Run Silero VAD on mono float samples; return speech-only 16 kHz WAV.
 */
export async function stripSilenceFromSamples(
  samples: Float32Array,
  sampleRate: number,
): Promise<VadResult> {
  try {
    const vad = await getVad()
    const segments: Float32Array[] = []

    for await (const { audio } of vad.run(samples, sampleRate) as AsyncGenerator<{
      audio: Float32Array
    }>) {
      if (audio.length > 0) segments.push(audio)
    }

    if (segments.length === 0) {
      return {
        blob: monoPcm16WavBlob(samples, sampleRate),
        mimeType: 'audio/wav',
        speechSegments: 0,
        usedVad: false,
      }
    }

    const gapSamples = Math.floor(0.05 * 16000)
    const withGaps: Float32Array[] = []
    for (let i = 0; i < segments.length; i++) {
      withGaps.push(segments[i]!)
      if (i < segments.length - 1 && gapSamples > 0) {
        withGaps.push(new Float32Array(gapSamples))
      }
    }
    const joined = concatFloat32(withGaps)

    return {
      blob: monoPcm16WavBlob(joined, 16000),
      mimeType: 'audio/wav',
      speechSegments: segments.length,
      usedVad: true,
    }
  } catch (err) {
    console.warn('[vad] Silero VAD failed, uploading full audio as WAV', err)
    return {
      blob: monoPcm16WavBlob(samples, sampleRate),
      mimeType: 'audio/wav',
      speechSegments: 0,
      usedVad: false,
    }
  }
}
