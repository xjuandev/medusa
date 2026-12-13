import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { loadInputs, saveInputs, savePlan } from '#/interview/session.ts'
import { usePlan } from '#/interview/use-plan.ts'
import type { PlanState } from '#/interview/use-plan.ts'
import { useWhisperDownload } from '#/interview/use-whisper-download.ts'
import type { WhisperDownload } from '#/interview/use-whisper-download.ts'
import { SAMPLE_CV, SAMPLE_OFFER } from '#/samples/index.ts'
import { INPUT_LIMITS } from '#/server/generate-plan.ts'
import { QUESTION_COUNT } from '#/server/interviewer/plan.ts'
import { Button } from '#/ui/button.tsx'
import { AiNote, Card, Notice, Page, PageTitle } from '#/ui/layout.tsx'
import { missingFeatures } from '#/voice/browser-support.ts'

export const Route = createFileRoute('/prepare')({ component: Prepare })

// /prepare: CV + job offer in, interview plan streaming in; then off to the interview room.
function Prepare() {
  const [cv, setCv] = useState('')
  const [offer, setOffer] = useState('')
  const { state, start } = usePlan()
  const whisper = useWhisperDownload()
  const navigate = useNavigate()
  // Read after the first render: the browser's features don't exist on the server.
  const [missing, setMissing] = useState<string[]>([])
  const inputsOk = lengthProblem(cv, INPUT_LIMITS.cv) === null && lengthProblem(offer, INPUT_LIMITS.offer) === null

  // Coming back from a report: the CV and the offer are already filled in.
  useEffect(() => {
    setMissing(missingFeatures())
    const inputs = loadInputs()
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
            placeholder="Pega aquí el texto de tu CV."
            value={cv}
            onChange={setCv}
            limits={INPUT_LIMITS.cv}
          />
          <TextBox
            label="La oferta"
            placeholder="Pega aquí la descripción del puesto."
            value={offer}
            onChange={setOffer}
            limits={INPUT_LIMITS.offer}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={prepare} disabled={state.status === 'writing' || !inputsOk}>
            {state.status === 'writing' ? 'Preparando…' : 'Preparar entrevista'}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              setCv(SAMPLE_CV)
              setOffer(SAMPLE_OFFER)
            }}
          >
            Usar el ejemplo
          </Button>
          <span className="text-sm text-muted">¿Solo quieres probar? El ejemplo llena los dos campos.</span>
        </div>
      </Card>

      {state.status !== 'idle' && (
        <PlanProgress
          state={state}
          whisper={whisper.download}
          onGo={(plan) => {
            savePlan(plan)
            void navigate({ to: '/interview' })
          }}
        />
      )}
    </Page>
  )
}

function TextBox(props: {
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
  limits: Limits
}) {
  const problem = lengthProblem(props.value, props.limits)
  return (
    <label className="flex flex-col gap-2">
      <span className="font-semibold">{props.label}</span>
      <textarea
        className="h-72 resize-y rounded-xl bg-canvas p-3 text-sm leading-relaxed outline-none transition placeholder:text-muted focus:bg-surface focus:ring-2 focus:ring-brand-electric"
        placeholder={props.placeholder}
        value={props.value}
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
  onGo: (plan: Extract<PlanState, { status: 'ready' }>['plan']) => void
}) {
  const { state, whisper } = props
  return (
    <Card className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-xl font-bold">Tus preguntas</h2>
        <p className="text-sm text-muted">
          Solo ves el tema: la pregunta la escuchas en la entrevista, como en una real.
        </p>
      </div>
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

      {whisper.status === 'downloading' && (
        <p className="text-sm text-muted">
          Mientras tanto se descarga el oído de Medusa: {mb(whisper.loadedBytes)} de {mb(whisper.totalBytes) || '~300'}{' '}
          MB. Solo la primera vez; tu voz se transcribe en tu navegador y nunca sale de tu equipo.
        </p>
      )}

      {state.status === 'ready' && (
        <div className="flex flex-wrap items-center gap-4">
          <Button size="lg" onClick={() => props.onGo(state.plan)}>
            Ir a la entrevista →
          </Button>
          <span className="text-sm font-medium text-success">Listo: tu entrevista está preparada.</span>
        </div>
      )}
      {state.status === 'failed' && <Notice tone="error">No pudimos preparar las preguntas. Intenta de nuevo.</Notice>}
      <AiNote>
        Las preguntas las escribe una IA a partir de tu CV y la oferta. Puede que alguna no encaje del todo.
      </AiNote>
    </Card>
  )
}

function mb(bytes: number) {
  return Math.round(bytes / 1_000_000)
}
