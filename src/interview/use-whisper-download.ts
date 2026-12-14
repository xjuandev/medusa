import { useRef, useState } from 'react'
import type { Engine } from '#/voice/engine.ts'
import { sharedTranscriber } from '#/voice/transcriber.ts'

// Downloads Whisper (~250–300 MB the first time, then the browser's cache) in the
// background, so it is ready by the time the candidate reaches the interview.
// `engine` says where it will run: the graphics card, or the (slower) processor.
//
//   downloading ──▶ ready
//        └─ fails ──▶ retry 1, 2, 3 (a few seconds apart) ──▶ still failing ──▶ failed
//                                                      "Volver a intentarlo" ──┘

export const DOWNLOAD_RETRIES = 3
const RETRY_PAUSE_MS = 2_000 // 2 s, then 4 s, then 6 s: a dropped connection often comes back

export type WhisperDownload =
  | { status: 'idle' }
  | { status: 'downloading'; loadedBytes: number; totalBytes: number; retry: number } // retry 0: the first try
  | { status: 'ready' }
  | { status: 'failed' }

export function useWhisperDownload() {
  const [download, setDownload] = useState<WhisperDownload>({ status: 'idle' })
  const [engine, setEngine] = useState<Engine>()
  // A ref, not the state: two quick calls in one render would both see "idle".
  const busy = useRef(false)

  async function start() {
    if (busy.current) return
    busy.current = true
    for (let retry = 0; retry <= DOWNLOAD_RETRIES; retry++) {
      setDownload({ status: 'downloading', loadedBytes: 0, totalBytes: 0, retry })
      if (retry > 0) await sleep(RETRY_PAUSE_MS * retry)
      try {
        await sharedTranscriber().load(
          (loadedBytes, totalBytes) => setDownload({ status: 'downloading', loadedBytes, totalBytes, retry }),
          setEngine,
        )
        setDownload({ status: 'ready' })
        return // stays busy: it is ready, there is nothing left to start
      } catch (error) {
        console.error(`Whisper failed to load (try ${retry + 1} of ${DOWNLOAD_RETRIES + 1})`, error)
      }
    }
    setDownload({ status: 'failed' })
    busy.current = false // "Volver a intentarlo" starts the three retries again
  }

  return { download, engine, start: () => void start() }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
