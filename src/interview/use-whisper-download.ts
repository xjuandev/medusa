import { useState } from 'react'
import type { Engine } from '#/voice/engine.ts'
import { sharedTranscriber } from '#/voice/transcriber.ts'

// Downloads Whisper (~250–300 MB the first time, then the browser's cache) in the
// background, so it is ready by the time the candidate finishes the first answer.
// `engine` says where it will run: the graphics card, or the (slower) processor.

export type WhisperDownload =
  | { status: 'idle' }
  | { status: 'downloading'; loadedBytes: number; totalBytes: number }
  | { status: 'ready' }
  | { status: 'failed' }

export function useWhisperDownload() {
  const [download, setDownload] = useState<WhisperDownload>({ status: 'idle' })
  const [engine, setEngine] = useState<Engine>()

  function start() {
    if (download.status === 'downloading' || download.status === 'ready') return
    setDownload({ status: 'downloading', loadedBytes: 0, totalBytes: 0 })
    sharedTranscriber()
      .load((loadedBytes, totalBytes) => setDownload({ status: 'downloading', loadedBytes, totalBytes }), setEngine)
      .then(() => setDownload({ status: 'ready' }))
      .catch((error) => {
        console.error('Whisper failed to load', error)
        setDownload({ status: 'failed' })
      })
  }

  return { download, engine, start }
}
