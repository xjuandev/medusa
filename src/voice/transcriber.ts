import type { Engine } from './engine.ts'
import type { FromWorker, ToWorker } from './transcriber.worker.ts'

// Speech to text for the rest of the app. Callers see two calls:
//   load(onProgress, onEngine)  downloads Whisper once (~250–300 MB, then the browser
//                               caches it) and says where it runs: graphics card or processor
//   transcribe(audio)           returns the text of a recording
// The worker, its messages and their ids stay hidden in here.

type OnProgress = (loadedBytes: number, totalBytes: number) => void
type OnEngine = (engine: Engine) => void

export type Transcriber = {
  load(onProgress?: OnProgress, onEngine?: OnEngine): Promise<void>
  transcribe(audio: Float32Array): Promise<string>
}

export const TRANSCRIBE_TIMEOUT_MS = 60_000

export class TranscribeTimeout extends Error {
  constructor() {
    super('Speech to text took too long on this device.')
  }
}

export function createTranscriber(): Transcriber {
  const worker = new Worker(new URL('./transcriber.worker.ts', import.meta.url), { type: 'module' })
  const pending = new Map<number, { resolve: (text: string) => void; reject: (error: Error) => void }>()
  let nextId = 0
  let loading: Promise<void> | undefined
  let reportProgress: OnProgress | undefined
  let reportEngine: OnEngine | undefined
  let engine: Engine | undefined // kept, so a screen that asks later still learns it

  function send(message: ToWorker) {
    worker.postMessage(message)
  }

  function load(onProgress?: OnProgress, onEngine?: OnEngine) {
    if (onProgress) reportProgress = onProgress
    if (onEngine) {
      reportEngine = onEngine
      if (engine) onEngine(engine)
    }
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
    if (message.type === 'engine') {
      engine = message.engine
      reportEngine?.(engine)
    }
    if (message.type === 'result') pending.get(message.id)?.resolve(message.text)
    if (message.type === 'error' && message.id !== undefined) pending.get(message.id)?.reject(new Error(message.message))
    if ((message.type === 'result' || message.type === 'error') && message.id !== undefined) pending.delete(message.id)
  })

  // A piece takes 1.5–6 s on a computer. If the worker never answers (a phone out of
  // memory can kill it without a word), give up instead of "thinking" forever.
  async function transcribe(audio: Float32Array) {
    await load()
    const id = nextId++
    return new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => {
        pending.delete(id)
        reject(new TranscribeTimeout())
      }, TRANSCRIBE_TIMEOUT_MS)
      pending.set(id, {
        resolve: (text) => (clearTimeout(timer), resolve(text)),
        reject: (error) => (clearTimeout(timer), reject(error)),
      })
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
