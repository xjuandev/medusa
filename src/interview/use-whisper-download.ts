import { useState } from 'react'
import { sharedTranscriber } from '#/voice/transcriber.ts'

// Downloads Whisper (~250 MB the first time, then the browser's cache) in the
// background, so it is ready by the time the candidate finishes the first answer.

export type WhisperDownload =
  | { status: 'idle' }
  | { status: 'downloading'; loadedBytes: number; totalBytes: number }
  | { status: 'ready' }
  | { status: 'failed' }

export function useWhisperDownload() {
  const [download, setDownload] = useState<WhisperDownload>({ status: 'idle' })

  function start() {
    if (download.status === 'downloading' || download.status === 'ready') return
    setDownload({ status: 'downloading', loadedBytes: 0, totalBytes: 0 })
    sharedTranscriber()
      .load((loadedBytes, totalBytes) => setDownload({ status: 'downloading', loadedBytes, totalBytes }))
      .then(() => setDownload({ status: 'ready' }))
      .catch((error) => {
        console.error('Whisper failed to load', error)
        setDownload({ status: 'failed' })
      })
  }

  return { download, start }
}
