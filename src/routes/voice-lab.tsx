import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { SAMPLE_RATE } from '#/voice/audio.ts'
import { startRecording } from '#/voice/recorder.ts'
import { prepareSpeech } from '#/voice/speaker.ts'
import type { Recording } from '#/voice/recorder.ts'
import { createTranscriber, decodeAudio } from '#/voice/transcriber.ts'
import type { Transcriber } from '#/voice/transcriber.ts'

// Spike page for step 4: try the voice modules one by one. Delete before delivery.
// The sample recording lives in public/dev-samples/ (ignored by git and by deploys).
export const Route = createFileRoute('/voice-lab')({ component: VoiceLab })

const SAMPLE_URL = '/dev-samples/q1.mp3'
const SAMPLE_QUESTION =
  'When would you choose DynamoDB over a relational database for a serverless API on AWS Lambda?'

function VoiceLab() {
  const transcriber = useRef<Transcriber | null>(null)
  const [log, setLog] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [isolated, setIsolated] = useState<boolean>()
  const recording = useRef<Recording | null>(null)
  const [recordingNow, setRecordingNow] = useState(false)
  const [level, setLevel] = useState(-60)
  const [question, setQuestion] = useState(SAMPLE_QUESTION)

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

  const transcribe = (source: () => Promise<Float32Array>) =>
    run(async () => {
      const audio = await source()
      write(`audio: ${(audio.length / SAMPLE_RATE).toFixed(1)} s`)
      const started = performance.now()
      const text = await transcriber.current!.transcribe(audio)
      write(`transcribed in ${seconds(started)} s:`)
      write(text)
    })

  const speakQuestion = () =>
    run(async () => {
      let started = performance.now()
      const speech = await prepareSpeech(question)
      write(`Polly answered in ${seconds(started)} s, playing…`)
      started = performance.now()
      await speech.play()
      write(`Medusa spoke for ${seconds(started)} s`)
    })

  // stream: leave it out to use the microphone; pass one to record something else.
  async function startRec(stream?: MediaStream) {
    try {
      recording.current = await startRecording({ onLevel: setLevel, stream })
      setRecordingNow(true)
      write(stream ? 'recording the sample…' : 'recording the microphone… speak, then press Stop')
    } catch (error) {
      write(`error: ${(error as Error).message}`)
    }
  }

  function stopRec() {
    const current = recording.current
    recording.current = null
    setRecordingNow(false)
    setLevel(-60)
    if (current) transcribe(() => current.stop())
  }

  // Plays the sample into a MediaStream, so the recorder can be tested without speaking.
  async function recordSample() {
    const context = new AudioContext()
    const buffer = await context.decodeAudioData(await (await fetch(SAMPLE_URL)).arrayBuffer())
    const player = context.createBufferSource()
    player.buffer = buffer
    const destination = context.createMediaStreamDestination()
    player.connect(destination)
    player.onended = () => {
      stopRec()
      void context.close()
    }
    await startRec(destination.stream)
    player.start()
  }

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
          onClick={() => transcribe(async () => decodeAudio(await (await fetch(SAMPLE_URL)).blob()))}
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
              if (file) transcribe(() => decodeAudio(file))
            }}
          />
        </label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {recordingNow ? (
          <button className="border border-red-500 px-3 py-1 text-red-600" onClick={stopRec}>
            ■ Stop and transcribe
          </button>
        ) : (
          <>
            <button className="border px-3 py-1 disabled:opacity-40" disabled={busy} onClick={() => startRec()}>
              3. ● Record the microphone
            </button>
            <button className="border px-3 py-1 disabled:opacity-40" disabled={busy} onClick={recordSample}>
              …or record the sample playing
            </button>
          </>
        )}
        <LevelMeter dbfs={level} />
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <input
          className="min-w-0 flex-1 border px-2 py-1"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <button className="border px-3 py-1 disabled:opacity-40" disabled={busy} onClick={speakQuestion}>
          4. ▶ Medusa speaks
        </button>
      </div>
      <pre className="mt-4 whitespace-pre-wrap">{log.join('\n')}</pre>
    </main>
  )
}

// −60 dB (silence) fills nothing, 0 dB fills the bar. Speech usually sits between −40 and −15.
function LevelMeter({ dbfs }: { dbfs: number }) {
  const percent = ((dbfs + 60) / 60) * 100
  return (
    <div className="flex items-center gap-2">
      <div className="h-3 w-48 overflow-hidden border">
        <div className="h-full bg-green-500" style={{ width: `${percent}%` }} />
      </div>
      <span className="w-16 tabular-nums">{dbfs.toFixed(0)} dB</span>
    </div>
  )
}

function mb(bytes: number) {
  return (bytes / 1_000_000).toFixed(0)
}

function seconds(since: number) {
  return ((performance.now() - since) / 1000).toFixed(1)
}
