import { SAMPLE_RATE } from './audio.ts'
import type { FromWorker, ToWorker } from './transcriber.worker.ts'

// Speech to text for the rest of the app. Callers see two calls:
//   load(onProgress)  downloads Whisper once (~250 MB, then the browser caches it)
//   transcribe(audio) returns the text of a recording
// The worker, its messages and their ids stay hidden in here.

export type Transcriber = {
  load(onProgress?: (loadedBytes: number, totalBytes: number) => void): Promise<void>
  transcribe(audio: Float32Array): Promise<string>
}

export function createTranscriber(): Transcriber {
  const worker = new Worker(new URL('./transcriber.worker.ts', import.meta.url), { type: 'module' })
  const pending = new Map<number, { resolve: (text: string) => void; reject: (error: Error) => void }>()
  let nextId = 0
  let loading: Promise<void> | undefined
  let reportProgress: ((loadedBytes: number, totalBytes: number) => void) | undefined

  function send(message: ToWorker) {
    worker.postMessage(message)
  }

  function load(onProgress?: (loadedBytes: number, totalBytes: number) => void) {
    if (onProgress) reportProgress = onProgress
    loading ??= new Promise<void>((resolve, reject) => {
      function onMessage(event: MessageEvent<FromWorker>) {
        const message = event.data
        if (message.type === 'progress') reportProgress?.(message.loadedBytes, message.totalBytes)
        if (message.type === 'ready') finish(resolve)
        if (message.type === 'error' && message.id === undefined) finish(() => reject(new Error(message.message)))
      }
      // The worker's own script failed to load (for example, blocked by COEP).
      function onError() {
        finish(() => reject(new Error('The speech-to-text worker could not start.')))
      }
      function finish(settle: () => void) {
        worker.removeEventListener('message', onMessage)
        worker.removeEventListener('error', onError)
        settle()
      }
      worker.addEventListener('message', onMessage)
      worker.addEventListener('error', onError)
      send({ type: 'load' })
    })
    // A failed load is forgotten, so the next call tries again instead of failing forever.
    loading.catch(() => (loading = undefined))
    return loading
  }

  worker.addEventListener('message', (event: MessageEvent<FromWorker>) => {
    const message = event.data
    if (message.type === 'result') pending.get(message.id)?.resolve(message.text)
    if (message.type === 'error' && message.id !== undefined) pending.get(message.id)?.reject(new Error(message.message))
    if ((message.type === 'result' || message.type === 'error') && message.id !== undefined) pending.delete(message.id)
  })

  async function transcribe(audio: Float32Array) {
    await load()
    const id = nextId++
    return new Promise<string>((resolve, reject) => {
      pending.set(id, { resolve, reject })
      send({ type: 'transcribe', id, audio })
    })
  }

  return { load, transcribe }
}

// One Whisper for the whole app: the page that prepares the interview starts the
// download, and the interview screen uses the same instance once it is ready.
let shared: Transcriber | undefined
export function sharedTranscriber(): Transcriber {
  shared ??= createTranscriber()
  return shared
}

// Any recording (webm from the microphone, mp3, wav…) → mono Float32Array at 16 kHz.
// An AudioContext created at 16 kHz resamples while it decodes.
export async function decodeAudio(recording: Blob | ArrayBuffer): Promise<Float32Array> {
  const bytes = recording instanceof Blob ? await recording.arrayBuffer() : recording
  const context = new AudioContext({ sampleRate: SAMPLE_RATE })
  try {
    const decoded = await context.decodeAudioData(bytes)
    return decoded.getChannelData(0)
  } finally {
    await context.close()
  }
}
