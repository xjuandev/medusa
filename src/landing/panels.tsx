import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { TalkingFace } from '#/brand/talking-face.tsx'

// What the landing shows of an interview: one question (Liderazgo), one vague
// answer, and the tip Medusa gives for it. The same example runs through the hero
// and the four steps, so the visitor follows a single answer from start to end.

export const EXAMPLE = {
  topic: 'Liderazgo',
  question: 'Tell me about a time you helped a teammate grow or took the lead on something nobody owned.',
  answer: 'I always help my teammates when they have problems. I think it is important to be a team player.',
  followUp: 'Can you give me one specific example of a time you did that?',
  feedback:
    'Respondiste con una idea general ("I always help…") y sin un caso concreto. El entrevistador busca una situación, qué hiciste tú y qué cambió.',
  tryThis:
    'Last year, a junior developer on my team [was stuck on a task]. I [paired with them for a few days and showed them how to break it down], and after that [they shipped the next feature on their own].',
  rubric: ['Describes a concrete initiative', 'Explains how they involved others', 'Shares a measurable result'],
}

export const TOPICS = [
  { topic: 'Comunicación', from: 'De tu experiencia' },
  { topic: 'Liderazgo', from: 'Lo que tu CV no muestra' },
  { topic: 'Serverless', from: 'De tu experiencia' },
  { topic: 'Pruebas', from: 'Lo que tu CV no muestra' },
  { topic: 'Kubernetes', from: 'Lo que tu CV no muestra' },
]

// "[what to tell]" parts stand out: they are the candidate's to fill in.
export function Bracketed({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\[[^\]]+\])/).map((part, index) =>
        part.startsWith('[') ? (
          <span key={index} className="rounded bg-white/10 px-1 text-indigo-200 not-italic">
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  )
}

export function TryThis() {
  return (
    <div className="rounded-xl bg-brand/20 p-4 ring-1 ring-brand-electric/40">
      <p className="text-xs font-semibold tracking-widest text-indigo-300 uppercase">Prueba decirlo así</p>
      <p className="mt-2 leading-relaxed text-white italic" lang="en">
        <Bracketed text={EXAMPLE.tryThis} />
      </p>
    </div>
  )
}

// A window with a title bar, like the reference's code panel.
export function PanelFrame({ title, step, children }: { title: string; step?: number; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-white/5 shadow-2xl ring-1 ring-white/10">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-xs">
        <div className="flex items-center gap-3">
          <span className="flex gap-1.5" aria-hidden="true">
            <span className="size-2.5 rounded-full bg-white/15" />
            <span className="size-2.5 rounded-full bg-white/15" />
            <span className="size-2.5 rounded-full bg-white/15" />
          </span>
          <span className="font-semibold text-white/80">{title}</span>
        </div>
        {step && <span className="text-white/40">Paso {step} de 4</span>}
      </div>
      <div className="space-y-4 p-5">{children}</div>
    </div>
  )
}

// One panel per step of "Cómo funciona".
export function StepPanel({ step }: { step: number }) {
  if (step === 1) {
    return (
      <PanelFrame title="Tus preguntas" step={1}>
        <ol className="space-y-2">
          {TOPICS.map(({ topic, from }, index) => (
            <li key={topic} className="flex items-center gap-3 rounded-xl bg-white/5 px-3 py-2.5">
              <span className="grid size-7 place-items-center rounded-full bg-brand text-xs font-bold">
                {index + 1}
              </span>
              <span className="font-medium">{topic}</span>
              <span
                className={`ml-auto rounded-full px-2 py-0.5 text-xs ${
                  from.startsWith('Lo que') ? 'bg-amber-400/15 text-amber-200' : 'bg-white/10 text-white/60'
                }`}
              >
                {from}
              </span>
            </li>
          ))}
        </ol>
        <p className="text-sm text-white/50">
          5 preguntas para <span className="text-white/80">Backend Engineer (Node.js + AWS)</span>
        </p>
      </PanelFrame>
    )
  }

  if (step === 2) {
    return (
      <PanelFrame title="La entrevista" step={2}>
        <StageLine label={`Pregunta 2 de 5 · ${EXAMPLE.topic}`} />
        <div className="flex flex-col items-center gap-3 py-2 text-center">
          <TalkingFace mode="speaking" className="w-32" />
          <p className="text-sm font-semibold">Medusa está hablando…</p>
        </div>
        <p className="rounded-xl bg-white/10 p-4 italic" lang="en">
          {EXAMPLE.question}
        </p>
      </PanelFrame>
    )
  }

  if (step === 3) {
    return (
      <PanelFrame title="Te escucha" step={3}>
        <StageLine label={`Pregunta 2 de 5 · ${EXAMPLE.topic}`} />
        <ListeningFace />
        <Said who="Tú" text={EXAMPLE.answer} />
        <Said who="Medusa repregunta" text={EXAMPLE.followUp} accent />
        <p className="text-xs text-white/40">Transcrito en tu navegador. El audio no sale de tu equipo.</p>
      </PanelFrame>
    )
  }

  return (
    <PanelFrame title="Tu informe" step={4}>
      <ul className="space-y-1.5 text-sm" lang="en">
        {EXAMPLE.rubric.map((point) => (
          <li key={point} className="flex items-center gap-2 text-white/50">
            <span className="size-4 rounded ring-1 ring-white/30" aria-hidden="true" />
            {point}
          </li>
        ))}
      </ul>
      <p className="text-sm leading-relaxed text-white/80">{EXAMPLE.feedback}</p>
      <TryThis />
    </PanelFrame>
  )
}

function StageLine({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-between text-xs text-white/50">
      <span>{label}</span>
      <span className="flex gap-1" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((index) => (
          <span
            key={index}
            className={`h-1 w-4 rounded-full ${index < 1 ? 'bg-success' : index === 1 ? 'bg-brand-electric' : 'bg-white/15'}`}
          />
        ))}
      </span>
    </div>
  )
}

export function Said({ who, text, accent = false }: { who: string; text: string; accent?: boolean }) {
  return (
    <div className={`rounded-xl p-3 ${accent ? 'bg-brand/15 ring-1 ring-brand-electric/30' : 'bg-white/5'}`}>
      <p className={`text-xs font-semibold ${accent ? 'text-indigo-300' : 'text-white/50'}`}>{who}</p>
      <p className="mt-1 text-sm text-white/90" lang="en">
        "{text}"
      </p>
    </div>
  )
}

// The landing has no microphone: a made-up voice level moves the mouth instead.
function ListeningFace() {
  const [dbfs, setDbfs] = useState(-50)
  useEffect(() => {
    const started = Date.now()
    const timer = setInterval(() => {
      const t = (Date.now() - started) / 1000
      setDbfs(-42 + 22 * Math.abs(Math.sin(t * 5.3) * Math.sin(t * 1.7)))
    }, 110)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <TalkingFace mode="listening" dbfs={dbfs} className="w-24" />
      <p className="text-sm font-semibold">Te escucho</p>
    </div>
  )
}
