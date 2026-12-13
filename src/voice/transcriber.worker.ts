import { env, pipeline } from '@huggingface/transformers'
import type { AutomaticSpeechRecognitionPipeline, ProgressInfo } from '@huggingface/transformers'
import ortMjsUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url'
import ortWasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url'
import { SAMPLE_RATE, isSilent, maxTokensFor, normalizeVolume, splitAtSilences } from './audio.ts'
import { WHISPER_SETTINGS, pickEngine } from './engine.ts'
import type { Engine } from './engine.ts'
import { cleanTranscript } from './transcript.ts'

// Speech to text, off the main thread: Whisper small.en with transformers.js, on the
// graphics card when there is one (q4, ~300 MB), otherwise on the processor (q8,
// ~250 MB): see engine.ts. Running it here keeps the page responsive while it works.
//
// Under COEP require-corp the browser only starts this worker if its own response
// carries the isolation headers too (see CROSS_ORIGIN_ISOLATION in vite.config.ts).

export type ToWorker = { type: 'load' } | { type: 'transcribe'; id: number; audio: Float32Array }

export type FromWorker =
  | { type: 'engine'; engine: Engine } // where Whisper runs, known before the download starts
  | { type: 'progress'; loadedBytes: number; totalBytes: number }
  | { type: 'ready' }
  | { type: 'result'; id: number; text: string }
  | { type: 'error'; id?: number; message: string }

const MODEL_ID = 'onnx-community/whisper-small.en'

// The engine that runs the model (onnxruntime, ~27 MB of WASM) comes from our own
// server, not from transformers.js's default CDN (cdn.jsdelivr.net): a blocker or a
// flaky network on that CDN left a candidate without Whisper. Vite serves these
// files in dev and copies them, hashed, into the build.
env.backends.onnx.wasm!.wasmPaths = { mjs: ortMjsUrl, wasm: ortWasmUrl }

let whisper: Promise<AutomaticSpeechRecognitionPipeline> | undefined

self.onmessage = async (event: MessageEvent<ToWorker>) => {
  const message = event.data
  try {
    if (message.type === 'load') {
      await loadWhisper()
      post({ type: 'ready' })
    } else {
      const text = await transcribe(message.audio)
      post({ type: 'result', id: message.id, text })
    }
  } catch (error) {
    const id = message.type === 'transcribe' ? message.id : undefined
    post({ type: 'error', id, message: (error as Error).message })
  }
}

function loadWhisper() {
  whisper ??= openWhisper()
  // If loading fails (a dropped connection, say), forget it so the next call tries again.
  whisper.catch(() => (whisper = undefined))
  return whisper
}

// The graphics card if there is a real one; if Whisper cannot start there (a driver
// problem, a missing feature), the processor, so the interview still works.
async function openWhisper() {
  const engine = await pickEngine((self.navigator as Navigator & { gpu?: Parameters<typeof pickEngine>[0] }).gpu)
  post({ type: 'engine', engine })
  if (engine === 'gpu') {
    try {
      return await createPipeline('gpu')
    } catch (error) {
      console.warn('Whisper could not start on the graphics card; using the processor', error)
      post({ type: 'engine', engine: 'cpu' })
    }
  }
  return createPipeline('cpu')
}

function createPipeline(engine: Engine) {
  // The model comes in several files; report the sum of all of them.
  const files = new Map<string, { loaded: number; total: number }>()
  return pipeline('automatic-speech-recognition', MODEL_ID, {
    ...WHISPER_SETTINGS[engine],
    progress_callback: (info: ProgressInfo) => {
      if (info.status !== 'progress') return
      files.set(info.file, { loaded: info.loaded, total: info.total })
      let loadedBytes = 0
      let totalBytes = 0
      for (const file of files.values()) {
        loadedBytes += file.loaded
        totalBytes += file.total
      }
      post({ type: 'progress', loadedBytes, totalBytes })
    },
  }) as Promise<AutomaticSpeechRecognitionPipeline>
}

// With no voice, Whisper still writes something ("Shhh… shhh…", "Thank you.") and
// can loop until it runs out of tokens, which kept candidates waiting for nothing.
// So a silent piece never reaches it, each piece may write only so much, and what
// comes back is cleaned of the sounds it is known to invent.
async function transcribe(audio: Float32Array) {
  const model = await loadWhisper()
  const texts: string[] = []
  for (const piece of splitAtSilences(audio)) {
    if (isSilent(piece)) continue
    const output = await model(normalizeVolume(piece), { max_new_tokens: maxTokensFor(piece.length / SAMPLE_RATE) })
    texts.push((Array.isArray(output) ? output[0] : output).text.trim())
  }
  return cleanTranscript(texts.join(' '))
}

function post(message: FromWorker) {
  self.postMessage(message)
}
