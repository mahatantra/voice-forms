/**
 * Client-only post-record pipeline. Safe to import from components for types,
 * but heavy WASM deps are only loaded when this function runs in the browser.
 *
 *   decode → RNNoise → Silero VAD → WAV
 */
export async function cleanRecordedAudio(blob: Blob): Promise<{
  blob: Blob
  mimeType: string
  usedRnnoise: boolean
  usedVad: boolean
  speechSegments: number
}> {
  if (typeof window === 'undefined') {
    throw new Error('cleanRecordedAudio is browser-only')
  }

  const { denoiseWithRnnoise } = await import('./audio-rnnoise')
  const { stripSilenceFromSamples } = await import('./audio-vad')

  const { samples, sampleRate } = await decodeMono(blob)
  const denoised = await denoiseWithRnnoise(samples, sampleRate)
  const vadResult = await stripSilenceFromSamples(
    denoised.samples,
    denoised.sampleRate,
  )

  return {
    blob: vadResult.blob,
    mimeType: vadResult.mimeType,
    usedRnnoise: denoised.usedRnnoise,
    usedVad: vadResult.usedVad,
    speechSegments: vadResult.speechSegments,
  }
}

async function decodeMono(
  blob: Blob,
): Promise<{ samples: Float32Array; sampleRate: number }> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext
  const ctx = new AudioCtx()
  try {
    const raw = await blob.arrayBuffer()
    const audio = await ctx.decodeAudioData(raw.slice(0))
    const len = audio.length
    const n = audio.numberOfChannels
    const samples = new Float32Array(len)
    for (let c = 0; c < n; c++) {
      const ch = audio.getChannelData(c)
      for (let i = 0; i < len; i++) {
        samples[i]! += ch[i]! / n
      }
    }
    return { samples, sampleRate: audio.sampleRate }
  } finally {
    await ctx.close().catch(() => undefined)
  }
}
