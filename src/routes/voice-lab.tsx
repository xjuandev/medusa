import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { SAMPLE_RATE } from '#/voice/audio.ts'
import { createTranscriber, decodeAudio } from '#/voice/transcriber.ts'
import type { Transcriber } from '#/voice/transcriber.ts'

// Spike page for step 4: try the voice modules one by one. Delete before delivery.
// The sample recording lives in public/dev-samples/ (ignored by git and by deploys).
export const Route = createFileRoute('/voice-lab')({ component: VoiceLab })

const SAMPLE_URL = '/dev-samples/q1.mp3'

function VoiceLab() {
  const transcriber = useRef<Transcriber | null>(null)
  const [log, setLog] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [isolated, setIsolated] = useState<boolean>()

  // Workers and crossOriginIsolated only exist in the browser: read them after the first render.
  useEffect(() => {
    transcriber.current = createTranscriber()
    setIsolated(window.crossOriginIsolated)
  }, [])

  function write(line: string) {
    setLog((previous) => [...previous, line])
  }

  async function run(task: () => Promise<void>) {
    setBusy(true)
    try {
      await task()
    } catch (error) {
      write(`error: ${(error as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  const loadWhisper = () =>
    run(async () => {
      const started = performance.now()
      // The total grows as each model file starts downloading, so report every 25 MB, not by percent.
      let lastShown = 0
      await transcriber.current!.load((loaded, total) => {
        if (loaded >= lastShown + 25_000_000) {
          lastShown = loaded
          write(`downloading ${mb(loaded)} / ${mb(total)} MB`)
        }
      })
      write(`Whisper ready in ${seconds(started)} s`)
    })

  const transcribe = (source: () => Promise<Blob>) =>
    run(async () => {
      const audio = await decodeAudio(await source())
      write(`audio: ${(audio.length / SAMPLE_RATE).toFixed(1)} s`)
      const started = performance.now()
      const text = await transcriber.current!.transcribe(audio)
      write(`transcribed in ${seconds(started)} s:`)
      write(text)
    })

  return (
    <main className="mx-auto max-w-3xl p-8 font-mono text-sm">
      <h1 className="text-2xl font-bold">Voice lab</h1>
      <p className="mt-2">crossOriginIsolated: {String(isolated)}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button className="border px-3 py-1 disabled:opacity-40" disabled={busy} onClick={loadWhisper}>
          1. Load Whisper
        </button>
        <button
          className="border px-3 py-1 disabled:opacity-40"
          disabled={busy}
          onClick={() => transcribe(() => fetch(SAMPLE_URL).then((response) => response.blob()))}
        >
          2. Transcribe the sample
        </button>
        <label className="border px-3 py-1">
          …or pick a file
          <input
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) transcribe(async () => file)
            }}
          />
        </label>
      </div>
      <pre className="mt-4 whitespace-pre-wrap">{log.join('\n')}</pre>
    </main>
  )
}

function mb(bytes: number) {
  return (bytes / 1_000_000).toFixed(0)
}

function seconds(since: number) {
  return ((performance.now() - since) / 1000).toFixed(1)
}
