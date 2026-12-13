import { Link, useBlocker } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { TalkingFace } from '#/brand/talking-face.tsx'
import type { FaceMode } from '#/brand/talking-face.tsx'
import type { Plan } from '#/server/interviewer/index.ts'
import type { Engine } from '#/voice/engine.ts'
import { Button, buttonClass } from '#/ui/button.tsx'
import { AiNote, Card, Notice, PageTitle } from '#/ui/layout.tsx'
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
  engine?: Engine // where Whisper runs; unknown until the download starts
  onRetryDownload: () => void
  onFinish: (result: InterviewResult) => void
}) {
  const { plan, whisper, engine, onRetryDownload, onFinish } = props
  const { room, level, questionCount, start, finishAnswer, repeatQuestion, retry, isUnderway } = useVoiceInterview(
    plan,
    onFinish,
  )
  // Leaving in the middle ends the interview: ask first. Inside the app, our own dialog;
  // closing or reloading the tab, the browser's own (it does not allow custom text).
  const leaving = useBlocker({ shouldBlockFn: isUnderway, enableBeforeUnload: isUnderway, withResolver: true })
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
            <AiNote>
              Medusa es una IA en beta: puede entender mal alguna palabra o equivocarse al evaluar. Es para practicar,
              no una evaluación definitiva.
            </AiNote>
          </Card>
          <MicCheck whisper={whisper} />
        </div>
        <EngineNote engine={engine} />
        {whisper.status === 'failed' && <DownloadFailed onRetry={onRetryDownload} />}
        <div className="flex flex-wrap items-center gap-4">
          {/* Without Whisper, Medusa could ask but not hear: the first answer would just wait. */}
          <Button size="lg" onClick={start} disabled={whisper.status !== 'ready'} aria-describedby="whisper-gate">
            Empezar entrevista
          </Button>
          <WhisperGate whisper={whisper} />
        </div>
      </div>
    )
  }

  if (room.phase === 'finished') {
    return <Notice tone="success">Entrevista terminada. ¡Bien hecho! Medusa está escribiendo tu informe…</Notice>
  }

  return (
    <div className="space-y-4">
      {leaving.status === 'blocked' && <LeaveDialog onStay={leaving.reset} onLeave={leaving.proceed} />}
      <section className="space-y-6 rounded-3xl bg-gradient-to-b from-brand/5 to-surface p-6 shadow-soft sm:p-10">
        <Progress room={room} plan={plan} questionCount={questionCount} />

        <div className="flex flex-col items-center gap-3 text-center">
          <TalkingFace tone="light" mode={faceMode(room.phase)} dbfs={level} className="w-44 sm:w-52" />
          <p className="text-lg font-semibold" aria-live="polite">
            {room.phase === 'speaking' && 'Medusa está hablando…'}
            {room.phase === 'listening' && 'Te escucho'}
            {room.phase === 'thinking' && 'Medusa está pensando…'}
            {room.phase === 'failed' && 'Algo se interrumpió'}
          </p>
          {room.phase === 'listening' && <AnswerTimer since={room.listeningSince} />}
          {room.phase === 'thinking' && engine === 'cpu' && whisper.status !== 'downloading' && (
            <p className="text-sm text-muted">Tu voz se pasa a texto en tu equipo: puede tardar unos segundos.</p>
          )}
          {room.phase === 'thinking' && whisper.status === 'downloading' && (
            <p className="text-sm text-muted">
              Preparando su oído: {mb(whisper.loadedBytes)} de {mb(whisper.totalBytes)} MB
            </p>
          )}
        </div>

        {(room.phase === 'speaking' || room.phase === 'listening') && (
          <div className="mx-auto max-w-xl text-center">
            {showText ? (
              <p className="rounded-2xl bg-surface p-4 text-lg italic shadow-soft" lang="en">
                {room.asked}
              </p>
            ) : (
              <Button variant="ghost" onClick={() => setShowText(true)}>
                Mostrar el texto de la pregunta
              </Button>
            )}
          </div>
        )}

        {room.phase === 'listening' && (
          <div className="flex flex-wrap justify-center gap-3">
            <Button size="lg" onClick={finishAnswer}>
              Terminar respuesta
            </Button>
            <Button variant="secondary" size="lg" onClick={repeatQuestion}>
              Repetir la pregunta
            </Button>
          </div>
        )}

        {room.phase === 'failed' && (
          <div className="flex flex-col items-center gap-4 text-center">
            <p className="max-w-md text-ink/70">{room.error}</p>
            {room.limited ? (
              <Link to="/prepare" className={buttonClass()}>
                Preparar otra entrevista
              </Link>
            ) : (
              <Button onClick={retry}>Volver a intentar</Button>
            )}
          </div>
        )}
      </section>

      {whisper.status === 'failed' && <DownloadFailed onRetry={onRetryDownload} />}
      {/* Only while Medusa asks again about the same question (a follow-up, a repeat, nothing
          heard): once she moves to the next one, the old answer would only confuse. */}
      {room.lastAnswer && room.phase === 'speaking' && room.lastAnswer.questionIndex === room.questionIndex && (
        <LastAnswer answer={room.lastAnswer} plan={plan} />
      )}
    </div>
  )
}

// What Medusa understood of the last answer, while she asks about it again.
// Nothing understood: say so plainly, with what to check.
function LastAnswer({ answer, plan }: { answer: NonNullable<Room['lastAnswer']>; plan: Plan }) {
  const to =
    answer.questionIndex === -1
      ? 'tu presentación'
      : `la pregunta ${answer.questionIndex + 1} (${plan.questions[answer.questionIndex].topic})`
  if (!answer.text) {
    return (
      <Notice tone="warning">
        <p className="font-semibold">No escuchamos tu respuesta a {to}.</p>
        <p>
          Revisa que tu micrófono esté encendido y sin silenciar, y habla cerca de él. Medusa te repite la pregunta.
        </p>
      </Notice>
    )
  }
  return (
    <Card className="space-y-2">
      <p className="text-sm font-semibold">Tu respuesta a {to}, como la entendió Medusa:</p>
      <p className="leading-relaxed text-ink/80 italic" lang="en">
        "{answer.text}"
      </p>
      <AiNote>
        La voz se pasa a texto automáticamente y puede fallar en algunas palabras. Medusa evalúa la idea, no cada
        palabra.
      </AiNote>
    </Card>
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
      ? `Presentación · antes de las ${questionCount} preguntas, no se evalúa`
      : `Pregunta ${current + 1} de ${questionCount} · ${plan.questions[current].topic}${room.isFollowUp ? ' · repregunta' : ''}`
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm font-medium text-muted">{label}</p>
      <div className="flex gap-1.5" aria-hidden="true">
        {Array.from({ length: questionCount }, (_, index) => (
          <span
            key={index}
            className={`h-1.5 w-6 rounded-full ${
              index < current ? 'bg-success' : index === current ? 'bg-brand' : 'bg-ink/10'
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
    <span className="rounded-full bg-surface px-3 py-1 text-sm text-ink/70 tabular-nums shadow-soft">
      {minutes(Math.max(0, now - since))} / {minutes(MAX_ANSWER_MS)}
    </span>
  )
}

// Where the candidate's voice becomes text, and what that means for the wait.
// On the processor: why Medusa takes a few seconds, and how to turn the graphics card on.
function EngineNote({ engine }: { engine?: Engine }) {
  if (engine === 'gpu') {
    return (
      <p className="text-sm text-success">
        Tu voz se pasa a texto con la tarjeta gráfica de tu equipo: Medusa te responde en un par de segundos.
      </p>
    )
  }
  if (engine !== 'cpu') return null
  return (
    <Notice tone="info">
      <p className="font-semibold">Medusa tardará unos segundos en responderte.</p>
      <p>
        Tu voz se pasa a texto dentro de tu equipo, sin subirla a internet. Tu navegador no está usando la tarjeta
        gráfica (WebGPU), así que lo hace el procesador: unos 5 a 10 segundos después de cada respuesta.
      </p>
      <p>
        Si tu equipo tiene tarjeta gráfica, activa WebGPU y será unas 4 veces más rápido. Chrome y Edge actualizados la
        traen activada en Windows y Mac. En Linux, abre <code className="rounded bg-ink/5 px-1">chrome://flags</code>,
        activa "Unsafe WebGPU Support" y "Vulkan", y reinicia el navegador.
      </p>
    </Notice>
  )
}

// Next to the disabled "Empezar entrevista": why it waits and how far the download is.
// Only the first time; afterwards Whisper comes from the browser's cache in a moment.
function WhisperGate({ whisper }: { whisper: WhisperDownload }) {
  if (whisper.status === 'ready' || whisper.status === 'failed') return null
  const loaded = whisper.status === 'downloading' ? whisper.loadedBytes : 0
  const total = whisper.status === 'downloading' ? whisper.totalBytes : 0
  const percent = total ? Math.min(100, Math.round((loaded / total) * 100)) : 0
  return (
    <div id="whisper-gate" className="min-w-60 flex-1 space-y-2" role="status">
      <p className="text-sm text-muted">
        Se habilita cuando termine de descargarse el oído de Medusa, que pasa tu voz a texto
        {total ? `: ${mb(loaded)} de ${mb(total)} MB.` : '…'} Solo la primera vez.
      </p>
      <div className="h-1.5 max-w-sm overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
        <div
          className={`h-full rounded-full bg-brand transition-[width] ${total ? '' : 'w-1/4 animate-pulse'}`}
          style={total ? { width: `${percent}%` } : undefined}
        />
      </div>
    </div>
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

// Shown when the candidate tries to leave the room mid-interview (a link, the back button…).
function LeaveDialog(props: { onStay: () => void; onLeave: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" role="presentation">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="leave-title"
        aria-describedby="leave-text"
        className="w-full max-w-md space-y-4 rounded-2xl bg-surface p-6 shadow-soft"
      >
        <h2 id="leave-title" className="text-lg font-bold">
          ¿Salir de la entrevista?
        </h2>
        <div id="leave-text" className="space-y-2 text-sm text-muted">
          <p>Si sales ahora, la entrevista termina aquí y no recibirás el informe.</p>
          <p>En esta demo, una entrevista empezada cuenta como uno de tus intentos del día, aunque no la termines.</p>
        </div>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={props.onLeave}>
            Salir y perder el intento
          </Button>
          <Button autoFocus onClick={props.onStay}>
            Seguir con la entrevista
          </Button>
        </div>
      </div>
    </div>
  )
}
