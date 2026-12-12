import { useEffect, useState } from 'react'
import type { Plan } from '#/server/interviewer/index.ts'
import { LevelMeter } from '#/voice/level-meter.tsx'
import { MAX_ANSWER_MS } from './director.ts'
import { MicCheck } from './mic-check.tsx'
import type { InterviewResult } from './session.ts'
import type { WhisperDownload } from './use-whisper-download.ts'
import { useVoiceInterview } from './use-voice-interview.ts'
import type { Room } from './use-voice-interview.ts'

// The interview room: paints the interview's state and hands the candidate's clicks to it.
export function InterviewRoom(props: {
  plan: Plan
  whisper: WhisperDownload
  onRetryDownload: () => void
  onFinish: (result: InterviewResult) => void
}) {
  const { plan, whisper, onRetryDownload, onFinish } = props
  const { room, level, questionCount, start, finishAnswer, repeatQuestion, retry } = useVoiceInterview(plan, onFinish)
  const [showText, setShowText] = useState(false)

  // A new question hides its text again.
  useEffect(() => setShowText(false), [room.asked])

  if (room.phase === 'ready') {
    return (
      <section className="space-y-3">
        <p>
          Medusa empezará presentándose y te pedirá que hables un poco de ti. Después vienen {questionCount} preguntas
          en inglés. Responde en voz alta, como en una entrevista real.
        </p>
        <p className="text-sm text-gray-500">
          Cada respuesta puede durar hasta {minutes(MAX_ANSWER_MS)}. Cuando termines de hablar, pulsa "Terminar
          respuesta".
        </p>
        <MicCheck whisper={whisper} />
        <button className="rounded bg-black px-4 py-2 text-white" onClick={start}>
          Empezar entrevista
        </button>
        {whisper.status === 'failed' && <DownloadFailed onRetry={onRetryDownload} />}
      </section>
    )
  }

  if (room.phase === 'finished') {
    return <p className="text-green-700">Entrevista terminada. ¡Bien hecho!</p>
  }

  return (
    <section className="space-y-4 rounded border p-4">
      <Header room={room} plan={plan} questionCount={questionCount} />
      {whisper.status === 'failed' && <DownloadFailed onRetry={onRetryDownload} />}

      {(room.phase === 'speaking' || room.phase === 'listening') && (
        <div>
          {showText ? (
            <p className="italic">{room.asked}</p>
          ) : (
            <button className="text-sm text-blue-700 underline" onClick={() => setShowText(true)}>
              Mostrar el texto
            </button>
          )}
        </div>
      )}

      {room.phase === 'speaking' && <p>🔊 Medusa está hablando…</p>}

      {room.phase === 'listening' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <span>🎙️ Te escucho…</span>
            <LevelMeter dbfs={level} />
            <AnswerTimer since={room.listeningSince} />
          </div>
          <div className="flex gap-3">
            <button className="rounded bg-black px-4 py-2 text-white" onClick={finishAnswer}>
              Terminar respuesta
            </button>
            <button className="rounded border px-4 py-2" onClick={repeatQuestion}>
              Repetir la pregunta
            </button>
          </div>
        </div>
      )}

      {room.phase === 'thinking' && (
        <p>
          🤔 Medusa está pensando…
          {whisper.status === 'downloading' && (
            <span className="text-gray-500">
              {' '}
              (preparando su oído: {mb(whisper.loadedBytes)} de {mb(whisper.totalBytes)} MB)
            </span>
          )}
        </p>
      )}

      {room.phase === 'failed' && (
        <div className="space-y-3">
          <p className="text-red-700">{room.error}</p>
          <button className="rounded bg-black px-4 py-2 text-white" onClick={retry}>
            Volver a intentar
          </button>
        </div>
      )}

      {room.lastAnswer && room.phase !== 'listening' && (
        <p className="text-sm text-gray-500">Medusa escuchó: "{room.lastAnswer}"</p>
      )}
    </section>
  )
}

function Header({ room, plan, questionCount }: { room: Room; plan: Plan; questionCount: number }) {
  if (room.questionIndex === -1) return <p className="text-sm text-gray-500">Presentación</p>
  const question = plan.questions[room.questionIndex]
  return (
    <p className="text-sm text-gray-500">
      Pregunta {room.questionIndex + 1} de {questionCount} · {question.topic}
      {room.isFollowUp && ' · repregunta'}
    </p>
  )
}

// "0:42 / 2:30", ticking every second while the candidate answers.
function AnswerTimer({ since }: { since?: number }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  if (!since) return null
  return (
    <span className="text-xs tabular-nums text-gray-500">
      {minutes(Math.max(0, now - since))} / {minutes(MAX_ANSWER_MS)}
    </span>
  )
}

// Whisper did not download (a dropped connection, a blocked site): say so and let
// the candidate try again, instead of failing later at the first answer.
function DownloadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <p className="text-red-700">
      No pudimos descargar el oído de Medusa. Revisa tu conexión y{' '}
      <button className="underline" onClick={onRetry}>
        vuelve a intentarlo
      </button>
      .
    </p>
  )
}

function minutes(ms: number) {
  const seconds = Math.floor(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function mb(bytes: number) {
  return Math.round(bytes / 1_000_000)
}
