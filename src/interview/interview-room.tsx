import { useEffect, useState } from 'react'
import { TalkingFace } from '#/brand/talking-face.tsx'
import type { FaceMode } from '#/brand/talking-face.tsx'
import type { Plan } from '#/server/interviewer/index.ts'
import { Button } from '#/ui/button.tsx'
import { Card, Notice, PageTitle } from '#/ui/layout.tsx'
import { MAX_ANSWER_MS } from './director.ts'
import { MicCheck } from './mic-check.tsx'
import type { InterviewResult } from './session.ts'
import type { WhisperDownload } from './use-whisper-download.ts'
import { useVoiceInterview } from './use-voice-interview.ts'
import type { Room } from './use-voice-interview.ts'

// The interview room: paints the interview's state and hands the candidate's clicks to it.
//
//   ready ──"Empezar"──▶ the stage: Medusa's face speaks, listens and thinks
//                        (her mouth follows the candidate's voice while they answer)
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
      <div className="space-y-8">
        <PageTitle
          title="Tu entrevista está lista"
          subtitle="Responde en voz alta y en inglés, como en una entrevista real. Medusa repregunta si falta algo."
        />
        <div className="grid gap-6 md:grid-cols-2">
          <Card className="space-y-4">
            <h2 className="text-lg font-bold">Cómo funciona</h2>
            <ol className="space-y-3 text-sm">
              <Step number={1}>Medusa se presenta y te pide que hables un poco de ti. Esa parte no se evalúa.</Step>
              <Step number={2}>
                Después vienen {questionCount} preguntas en inglés. Cada respuesta puede durar hasta{' '}
                {minutes(MAX_ANSWER_MS)}.
              </Step>
              <Step number={3}>Cuando termines de hablar, pulsa "Terminar respuesta".</Step>
              <Step number={4}>Al final recibes un informe en español, pregunta por pregunta.</Step>
            </ol>
          </Card>
          <MicCheck whisper={whisper} />
        </div>
        {whisper.status === 'failed' && <DownloadFailed onRetry={onRetryDownload} />}
        <Button size="lg" onClick={start}>
          Empezar entrevista
        </Button>
      </div>
    )
  }

  if (room.phase === 'finished') {
    return <Notice tone="success">Entrevista terminada. ¡Bien hecho! Medusa está escribiendo tu informe…</Notice>
  }

  return (
    <div className="space-y-4">
      <section className="space-y-6 rounded-3xl bg-ink p-6 text-white shadow-xl sm:p-10">
        <Progress room={room} plan={plan} questionCount={questionCount} />

        <div className="flex flex-col items-center gap-4 text-center">
          <TalkingFace mode={faceMode(room.phase)} dbfs={level} className="w-48 sm:w-60" />
          <p className="text-lg font-semibold" aria-live="polite">
            {room.phase === 'speaking' && 'Medusa está hablando…'}
            {room.phase === 'listening' && 'Te escucho'}
            {room.phase === 'thinking' && 'Medusa está pensando…'}
            {room.phase === 'failed' && 'Algo se interrumpió'}
          </p>
          {room.phase === 'listening' && <AnswerTimer since={room.listeningSince} />}
          {room.phase === 'thinking' && whisper.status === 'downloading' && (
            <p className="text-sm text-white/60">
              Preparando su oído: {mb(whisper.loadedBytes)} de {mb(whisper.totalBytes)} MB
            </p>
          )}
        </div>

        {(room.phase === 'speaking' || room.phase === 'listening') && (
          <div className="mx-auto max-w-xl text-center">
            {showText ? (
              <p className="rounded-xl bg-white/10 p-4 text-lg italic" lang="en">
                {room.asked}
              </p>
            ) : (
              <button
                type="button"
                className="text-sm text-white/60 underline-offset-4 hover:text-white hover:underline"
                onClick={() => setShowText(true)}
              >
                Mostrar el texto de la pregunta
              </button>
            )}
          </div>
        )}

        {room.phase === 'listening' && (
          <div className="flex flex-wrap justify-center gap-3">
            <Button variant="inverse" size="lg" onClick={finishAnswer}>
              Terminar respuesta
            </Button>
            <Button variant="outline-inverse" size="lg" onClick={repeatQuestion}>
              Repetir la pregunta
            </Button>
          </div>
        )}

        {room.phase === 'failed' && (
          <div className="flex flex-col items-center gap-4 text-center">
            <p className="max-w-md text-white/80">{room.error}</p>
            <Button variant="inverse" onClick={retry}>
              Volver a intentar
            </Button>
          </div>
        )}
      </section>

      {whisper.status === 'failed' && <DownloadFailed onRetry={onRetryDownload} />}
      {room.lastAnswer && room.phase !== 'listening' && (
        <p className="px-2 text-sm text-muted">
          Medusa escuchó: <span className="italic">"{room.lastAnswer}"</span>
        </p>
      )}
    </div>
  )
}

function faceMode(phase: Room['phase']): FaceMode {
  if (phase === 'speaking' || phase === 'listening' || phase === 'thinking') return phase
  return 'idle'
}

// "Pregunta 2 de 5 · Liderazgo", and a dot per question: done, now, still to come.
function Progress({ room, plan, questionCount }: { room: Room; plan: Plan; questionCount: number }) {
  const current = room.questionIndex
  const label =
    current === -1
      ? 'Presentación'
      : `Pregunta ${current + 1} de ${questionCount} · ${plan.questions[current].topic}${room.isFollowUp ? ' · repregunta' : ''}`
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm font-medium text-white/70">{label}</p>
      <div className="flex gap-1.5" aria-hidden="true">
        {Array.from({ length: questionCount }, (_, index) => (
          <span
            key={index}
            className={`h-1.5 w-6 rounded-full ${
              index < current ? 'bg-success' : index === current ? 'bg-brand-electric' : 'bg-white/15'
            }`}
          />
        ))}
      </div>
    </div>
  )
}

function Step({ number, children }: { number: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand/10 text-xs font-bold text-brand">
        {number}
      </span>
      <span className="pt-0.5">{children}</span>
    </li>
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
    <span className="rounded-full bg-white/10 px-3 py-1 text-sm tabular-nums text-white/80">
      {minutes(Math.max(0, now - since))} / {minutes(MAX_ANSWER_MS)}
    </span>
  )
}

// Whisper did not download (a dropped connection, a blocked site): say so and let
// the candidate try again, instead of failing later at the first answer.
function DownloadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <Notice tone="error">
      <p>No pudimos descargar el oído de Medusa. Revisa tu conexión.</p>
      <Button variant="secondary" onClick={onRetry}>
        Volver a intentarlo
      </Button>
    </Notice>
  )
}

function minutes(ms: number) {
  const seconds = Math.floor(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

function mb(bytes: number) {
  return Math.round(bytes / 1_000_000)
}
