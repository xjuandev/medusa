import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { loadInputs, saveInputs, savePlan } from '#/interview/session.ts'
import { usePlan } from '#/interview/use-plan.ts'
import type { PlanState } from '#/interview/use-plan.ts'
import { useWhisperDownload } from '#/interview/use-whisper-download.ts'
import { SAMPLE_CV, SAMPLE_OFFER } from '#/samples/index.ts'
import { QUESTION_COUNT } from '#/server/interviewer/plan.ts'

export const Route = createFileRoute('/')({ component: Home })

// CV + job offer in, interview plan streaming in; then off to the interview room.
function Home() {
  const [cv, setCv] = useState('')
  const [offer, setOffer] = useState('')
  const { state, start } = usePlan()
  const whisper = useWhisperDownload()
  const navigate = useNavigate()

  // Coming back from a report: the CV and the offer are already filled in.
  useEffect(() => {
    const inputs = loadInputs()
    if (!inputs) return
    setCv(inputs.cv)
    setOffer(inputs.offer)
  }, [])

  function fillWithSample() {
    setCv(SAMPLE_CV)
    setOffer(SAMPLE_OFFER)
  }

  return (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="text-3xl font-bold">Medusa</h1>
      <p className="mt-2 text-gray-600">Practica una entrevista en inglés para una oferta real.</p>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <TextBox label="Tu CV" value={cv} onChange={setCv} />
        <TextBox label="La oferta" value={offer} onChange={setOffer} />
      </div>

      <div className="mt-4 flex gap-3">
        <button className="rounded border px-4 py-2" onClick={fillWithSample}>
          Usar el ejemplo
        </button>
        <button
          className="rounded bg-black px-4 py-2 text-white disabled:opacity-40"
          disabled={state.status === 'writing'}
          onClick={() => {
            // Whisper downloads while the plan is written, so it is ready for the first answer.
            whisper.start()
            saveInputs({ cv, offer })
            start(cv, offer)
          }}
        >
          Preparar entrevista
        </button>
      </div>

      <PlanProgress state={state} />
      {state.status === 'ready' && (
        <button
          className="mt-6 rounded bg-black px-4 py-2 text-white"
          onClick={() => {
            savePlan(state.plan)
            void navigate({ to: '/interview' })
          }}
        >
          Ir a la entrevista
        </button>
      )}
    </main>
  )
}

function TextBox(props: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-medium">{props.label}</span>
      <textarea
        className="h-64 rounded border p-2 font-mono text-xs"
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
      />
    </label>
  )
}

// "1/5 Liderazgo ✓": shows the topic of each question as it arrives, never its text.
function PlanProgress({ state }: { state: PlanState }) {
  if (state.status === 'idle') return null

  return (
    <section className="mt-8">
      <h2 className="font-medium">Preguntas</h2>
      <ol className="mt-2 space-y-1">
        {Array.from({ length: QUESTION_COUNT }, (_, index) => (
          <li key={index} className={state.topics[index] ? '' : 'text-gray-400'}>
            {index + 1}/{QUESTION_COUNT} {state.topics[index] ? `${state.topics[index]} ✓` : '…'}
          </li>
        ))}
      </ol>
      {state.status === 'ready' && <p className="mt-3 text-green-700">Listo: tu entrevista está preparada.</p>}
      {state.status === 'failed' && (
        <p className="mt-3 text-red-700">No pudimos preparar las preguntas. Intenta de nuevo.</p>
      )}
    </section>
  )
}
