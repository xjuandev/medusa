import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { loadInputs, saveInputs, savePlan } from '#/interview/session.ts'
import { LIMIT_MESSAGES } from '#/lib/demo-limit.ts'
import { usePlan } from '#/interview/use-plan.ts'
import type { PlanState } from '#/interview/use-plan.ts'
import { useWhisperDownload } from '#/interview/use-whisper-download.ts'
import { DownloadFailed, WhisperGate, useIsMobile } from '#/interview/whisper-gate.tsx'
import { DesktopOnly } from '#/interview/desktop-only.tsx'
import type { WhisperDownload } from '#/interview/use-whisper-download.ts'
import { SAMPLE_CV, SAMPLE_OFFER } from '#/samples/index.ts'
import { INPUT_LIMITS } from '#/server/generate-plan.ts'
import { QUESTION_COUNT } from '#/server/interviewer/plan.ts'
import { Button } from '#/ui/button.tsx'
import { AiNote, Card, Notice, Page, PageTitle } from '#/ui/layout.tsx'
import { missingFeatures } from '#/voice/browser-support.ts'

// ?reuse=true: coming from a report's "Preparar otra entrevista", the CV and the offer
// come back filled in. From anywhere else ("Practicar", the landing) the form starts empty.
export const Route = createFileRoute('/prepare')({
  validateSearch: (search: Record<string, unknown>): { reuse?: true } =>
    search.reuse === true || search.reuse === 'true' ? { reuse: true } : {},
  component: Prepare,
})

// /prepare: CV + job offer in, interview plan streaming in; then off to the interview room.
//
//   empty ──typing or "Usar el ejemplo"──▶ "Preparar entrevista" enabled
//         ──"Preparar entrevista"──▶ form locked while the questions are written
//                                   (unlocked again only if that fails)
function Prepare() {
  const { reuse } = Route.useSearch()
  const [cv, setCv] = useState('')
  const [offer, setOffer] = useState('')
  const { state, start } = usePlan()
  const whisper = useWhisperDownload()
  const navigate = useNavigate()
  // Read after the first render: the browser's features don't exist on the server.
  const [missing, setMissing] = useState<string[]>([])
  const inputsOk = lengthProblem(cv, INPUT_LIMITS.cv) === null && lengthProblem(offer, INPUT_LIMITS.offer) === null
  const locked = state.status === 'writing' || state.status === 'ready'
  const mobile = useIsMobile()

  useEffect(() => {
    setMissing(missingFeatures())
    const inputs = reuse ? loadInputs() : null
    if (!inputs) return
    setCv(inputs.cv)
    setOffer(inputs.offer)
  }, [])

  function prepare() {
    // Whisper downloads while the plan is written, so it is ready for the first answer.
    whisper.start()
    saveInputs({ cv, offer })
    start(cv, offer)
  }

  if (mobile) {
    return (
      <Page>
        <DesktopOnly />
      </Page>
    )
  }

  return (
    <Page width="wide">
      <PageTitle
        title="Prepara tu entrevista en inglés"
        subtitle={`Pega tu CV y la oferta. Medusa arma ${QUESTION_COUNT} preguntas para ese puesto, te las hace en voz alta y al final te da un informe en español.`}
      />

      {missing.length > 0 && (
        <Notice tone="error">
          Este navegador no tiene lo que Medusa necesita para la entrevista ({missing.join(', ')}). Ábrela en Chrome,
          Edge o Firefox actualizados, en una computadora y con una dirección https.
        </Notice>
      )}

      <Card className="space-y-6">
        <div className="grid gap-6 md:grid-cols-2">
          <TextBox
            label="Tu CV"
            hint={<CvHint />}
            placeholder={CV_PLACEHOLDER}
            value={cv}
            onChange={setCv}
            limits={INPUT_LIMITS.cv}
            disabled={locked}
          />
          <TextBox
            label="La oferta"
            hint={<p className="text-sm text-muted">Copia la descripción completa del puesto: tareas y requisitos.</p>}
            placeholder="Pega aquí la descripción del puesto."
            value={offer}
            onChange={setOffer}
            limits={INPUT_LIMITS.offer}
            disabled={locked}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={prepare} disabled={locked || !inputsOk}>
            {state.status === 'writing' ? 'Preparando…' : 'Preparar entrevista'}
          </Button>
          <Button
            variant="secondary"
            disabled={locked}
            onClick={() => {
              setCv(SAMPLE_CV)
              setOffer(SAMPLE_OFFER)
            }}
          >
            Usar el ejemplo
          </Button>
          <span className="text-sm text-muted">
            {inputsOk || locked
              ? '¿Solo quieres probar? El ejemplo llena los dos campos.'
              : 'Pega tu CV y la oferta, o usa el ejemplo, para preparar la entrevista.'}
          </span>
        </div>
      </Card>

      {state.status !== 'idle' && (
        <PlanProgress
          state={state}
          whisper={whisper.download}
          onRetryDownload={whisper.start}
          onGo={(plan) => {
            savePlan(plan)
            void navigate({ to: '/interview' })
          }}
        />
      )}
    </Page>
  )
}

// What a CV that works well with Medusa starts with, shown above the box.
const CV_PARTS = ['Nombre completo', 'Rol', 'Ubicación', 'Nivel de inglés']
const CV_PLACEHOLDER = `Ejemplo:

Ana Gómez — Desarrolladora Backend — Bogotá, Colombia — Inglés B2

EXPERIENCIA
Backend Developer, Empresa X — 2022 a hoy
- Qué hiciste, con qué tecnologías y qué lograste.

Luego pega el resto de tu experiencia, estudios y habilidades.`

function CvHint() {
  return (
    <div className="space-y-2 text-sm text-muted">
      <p>Empieza con una línea así, y luego pega tu experiencia:</p>
      <p className="flex flex-wrap gap-x-1 gap-y-1.5">
        {CV_PARTS.map((part, index) => (
          // The dash travels with its chip, so a wrapped line never starts with one.
          <span key={part} className="whitespace-nowrap">
            <span className="rounded-full bg-brand/10 px-2.5 py-0.5 font-medium text-brand">{part}</span>
            {index < CV_PARTS.length - 1 && <span aria-hidden="true"> —</span>}
          </span>
        ))}
      </p>
    </div>
  )
}

function TextBox(props: {
  label: string
  hint: React.ReactNode
  placeholder: string
  value: string
  onChange: (value: string) => void
  limits: Limits
  disabled: boolean
}) {
  const problem = lengthProblem(props.value, props.limits)
  return (
    <label className="flex flex-col gap-2">
      <span className="font-semibold">{props.label}</span>
      {/* Same height in both columns, so the two boxes start at the same line. */}
      <div className="md:min-h-16">{props.hint}</div>
      <textarea
        className="h-72 resize-y rounded-xl bg-canvas p-3 text-sm leading-relaxed outline-none transition placeholder:text-muted/80 focus:bg-surface focus:ring-2 focus:ring-brand-electric disabled:cursor-not-allowed disabled:opacity-60"
        placeholder={props.placeholder}
        value={props.value}
        disabled={props.disabled}
        onChange={(event) => props.onChange(event.target.value)}
      />
      {/* Nothing typed yet: the placeholder is enough, no complaint. */}
      {problem && props.value.trim() !== '' && <span className="text-sm text-red-700">{problem}</span>}
    </label>
  )
}

type Limits = { min: number; max: number }

// The same limits the server checks, explained before sending.
function lengthProblem(text: string, { min, max }: Limits) {
  const length = text.trim().length
  const count = (n: number) => n.toLocaleString('es')
  if (length < min) return `Muy corto: llevas ${count(length)} caracteres y se necesitan al menos ${count(min)}.`
  if (length > max)
    return `Muy largo: llevas ${count(length)} caracteres y el máximo es ${count(max)}. Deja solo lo importante.`
  return null
}

// "1 Liderazgo": shows the topic of each question as it arrives, never its text.
function PlanProgress(props: {
  state: Exclude<PlanState, { status: 'idle' }>
  whisper: WhisperDownload
  onRetryDownload: () => void
  onGo: (plan: Extract<PlanState, { status: 'ready' }>['plan']) => void
}) {
  const { state, whisper } = props
  const example = state.status !== 'failed' && state.example
  // Refused by the demo's limits before any question: only the message, no empty list.
  const refused = state.status === 'failed' && state.limit !== null && state.topics.length === 0
  return (
    <Card className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-xl font-bold">{example ? 'Las preguntas del ejemplo' : 'Tus preguntas'}</h2>
        <p className="text-sm text-muted">
          {example
            ? 'El ejemplo trae siempre las mismas 5 preguntas, escritas a mano, para que compares tus intentos. Con tu CV y tu oferta, la IA arma las tuyas.'
            : 'Solo ves el tema: la pregunta la escuchas en la entrevista, como en una real.'}
        </p>
      </div>
      {!refused && (
        <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: QUESTION_COUNT }, (_, index) => {
            const topic = state.topics[index]
            return (
              <li
                key={index}
                className={`flex items-center gap-3 rounded-xl p-3 transition ${topic ? 'bg-brand/5' : 'bg-canvas'}`}
              >
                <span
                  className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold ${
                    topic ? 'bg-brand text-white' : 'bg-ink/5 text-muted'
                  }`}
                >
                  {index + 1}
                </span>
                <span className={`text-sm ${topic ? 'font-medium' : 'animate-pulse text-muted'}`}>{topic ?? '…'}</span>
              </li>
            )
          })}
        </ol>
      )}

      {whisper.status === 'downloading' && state.status === 'writing' && (
        <p className="text-sm text-muted">
          Mientras tanto se descarga el oído de Medusa: {mb(whisper.loadedBytes)} de {mb(whisper.totalBytes) || '~300'}{' '}
          MB. Solo la primera vez; tu voz se transcribe en tu navegador y nunca sale de tu equipo.
        </p>
      )}

      {state.status === 'ready' && (
        <div className="flex flex-wrap items-center gap-4">
          {/* Without Whisper, Medusa could ask but not hear: wait for it here too. */}
          <Button
            size="lg"
            onClick={() => props.onGo(state.plan)}
            disabled={whisper.status !== 'ready'}
            aria-describedby="whisper-gate"
          >
            Ir a la entrevista →
          </Button>
          {whisper.status === 'ready' ? (
            <span className="text-sm font-medium text-success">Listo: tu entrevista está preparada.</span>
          ) : (
            <WhisperGate whisper={whisper} />
          )}
        </div>
      )}
      {state.status === 'ready' && whisper.status === 'failed' && <DownloadFailed onRetry={props.onRetryDownload} />}
      {state.status === 'failed' && (
        <Notice tone="error">
          {state.limit ? LIMIT_MESSAGES[state.limit] : 'No pudimos preparar las preguntas. Intenta de nuevo.'}
        </Notice>
      )}
      <AiNote>
        {example
          ? 'Las preguntas del ejemplo las escribimos a mano. Tus respuestas y el informe sí los evalúa una IA.'
          : 'Las preguntas las escribe una IA a partir de tu CV y la oferta. Puede que alguna no encaje del todo.'}
      </AiNote>
    </Card>
  )
}

function mb(bytes: number) {
  return Math.round(bytes / 1_000_000)
}
