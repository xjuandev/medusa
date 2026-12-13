// Where Whisper runs: on the graphics card (WebGPU) when the browser offers a real
// one, otherwise on the processor. Measured with the accent test's 5 recordings, cut
// into the interview's ~10 s pieces (measured in our accent test):
//
//   engine  files           a ~10 s piece   WER     download
//   gpu     q4 (enc + dec)  1.5 s           26.1%   299 MB
//   cpu     q8 (enc + dec)  6.1 s           29.6%   249 MB
//
// q8 on the graphics card was slower than on the processor (11.2 s): WebGPU has no
// fast path for it. fp16 needs a card with "shader-f16", which many do not have.

export type Engine = 'gpu' | 'cpu'

export const WHISPER_SETTINGS = {
  gpu: { device: 'webgpu', dtype: { encoder_model: 'q4', decoder_model_merged: 'q4' } },
  cpu: { device: 'wasm', dtype: 'q8' },
} as const

// The part of navigator.gpu we use, so this runs (and is tested) without WebGPU types.
type GpuLike = {
  requestAdapter(): Promise<{ info?: { isFallbackAdapter?: boolean; architecture?: string } } | null>
}

// A browser can offer WebGPU and still have no card behind it: no adapter at all,
// or a software one (SwiftShader) that is slower than the processor path.
export async function pickEngine(gpu: GpuLike | undefined): Promise<Engine> {
  try {
    const adapter = await gpu?.requestAdapter()
    if (!adapter) return 'cpu'
    const software = adapter.info?.isFallbackAdapter || adapter.info?.architecture === 'swiftshader'
    return software ? 'cpu' : 'gpu'
  } catch {
    return 'cpu'
  }
}
