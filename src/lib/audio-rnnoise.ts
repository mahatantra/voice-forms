/**
 * RNNoise background-noise suppression (WASM via @shiguredo/rnnoise-wasm).
 * Dynamic import only — must not load on the server/SSR graph.
 */

const RNNOISE_RATE = 48_000

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let rnnoisePromise: Promise<any> | null = null

async function getRnnoise() {
  if (typeof window === 'undefined') {
    throw new Error('RNNoise is browser-only')
  }
  if (!rnnoisePromise) {
    rnnoisePromise = (async () => {
      const { Rnnoise } = await import('@shiguredo/rnnoise-wasm')
      return Rnnoise.load()
    })().catch((err) => {
      rnnoisePromise = null
      throw err
    })
  }
  return rnnoisePromise
}

/** Linear resample mono float samples. */
export function resampleMono(
  input: Float32Array,
  fromRate: number,
  toRate: number,
): Float32Array {
  if (fromRate === toRate) return input
  if (input.length === 0) return input
  const ratio = fromRate / toRate
  const outLen = Math.max(1, Math.floor(input.length / ratio))
  const out = new Float32Array(outLen)
  for (let i = 0; i < outLen; i++) {
    const src = i * ratio
    const i0 = Math.floor(src)
    const i1 = Math.min(i0 + 1, input.length - 1)
    const t = src - i0
    out[i] = input[i0]! * (1 - t) + input[i1]! * t
  }
  return out
}

/**
 * Apply RNNoise to mono float samples.
 * Returns 48 kHz mono float (-1..1). On failure, returns resampled input (no throw).
 */
export async function denoiseWithRnnoise(
  samples: Float32Array,
  sampleRate: number,
): Promise<{ samples: Float32Array; sampleRate: number; usedRnnoise: boolean }> {
  const at48 = resampleMono(samples, sampleRate, RNNOISE_RATE)

  try {
    const rnnoise = await getRnnoise()
    const frameSize = rnnoise.frameSize as number
    const state = rnnoise.createDenoiseState() as {
      processFrame: (frame: Float32Array) => number
      destroy: () => void
    }
    try {
      const out = new Float32Array(at48.length)
      const frame = new Float32Array(frameSize)
      let offset = 0

      while (offset + frameSize <= at48.length) {
        frame.set(at48.subarray(offset, offset + frameSize))
        for (let i = 0; i < frameSize; i++) {
          frame[i] = Math.max(-1, Math.min(1, frame[i]!)) * 32768
        }
        state.processFrame(frame)
        for (let i = 0; i < frameSize; i++) {
          out[offset + i] = frame[i]! / 32768
        }
        offset += frameSize
      }

      if (offset < at48.length) {
        out.set(at48.subarray(offset), offset)
      }

      return { samples: out, sampleRate: RNNOISE_RATE, usedRnnoise: true }
    } finally {
      state.destroy()
    }
  } catch (err) {
    console.warn('[rnnoise] denoise failed, continuing without it', err)
    return { samples: at48, sampleRate: RNNOISE_RATE, usedRnnoise: false }
  }
}
