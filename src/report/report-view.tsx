import { useState } from 'react'
import type { InterviewResult, QuestionResult, Study } from '#/server/interviewer/index.ts'
import { Button } from '#/ui/button.tsx'
import { AiNote, Card, Notice } from '#/ui/layout.tsx'
import { ReportActions } from './report-actions.tsx'
import type { Report } from './report-state.ts'
import { studyLinks } from './study-links.ts'
import { LIMIT_MESSAGES } from '#/lib/demo-limit.ts'
import type { ReportState } from './use-report.ts'
import { SAVE_CARD_ID, SaveReportCard, useSaveReport } from './save-to-account.tsx'

// The report on screen. It only paints what it receives: a section that has not
// arrived yet shows "Medusa está escribiendo…" in its place.
export function ReportView(props: {
  result: InterviewResult
  state: ReportState
  onRetry: () => void
  saved?: boolean // a report opened from "Mis informes": no "Guardar" button
}) {
  const { result, state, onRetry, saved = false } = props
  const { report, status } = state
  const writing = status === 'writing'
  const save = useSaveReport(result, report, status === 'done')
  const [saveCardHidden, setSaveCardHidden] = useState(false)

  // "Guardar en mi cuenta" further down: bring the card back, go to it and save.
  function offerSave() {
    setSaveCardHidden(false)
    requestAnimationFrame(() => document.getElementById(SAVE_CARD_ID)?.scrollIntoView({ behavior: 'smooth' }))
    save.save()
  }

  return (
    <article className="space-y-8">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Tu informe</h1>
        <div className="flex flex-wrap gap-2 text-sm">
          <Pill>Entrevista de {Math.max(1, Math.round(result.durationMs / 60_000))} min</Pill>
          <Pill>
            Respondiste {result.questions.length} de {result.plan.questions.length} preguntas
          </Pill>
        </div>
        <AiNote>
          Este informe lo escribe una IA y puede equivocarse. Tómalo como una guía para practicar, no como una
          evaluación definitiva.
        </AiNote>
        <TranscriptionNote />
      </header>

      {status === 'failed' && (
        <div className="print:hidden">
          <Notice tone="error">
            {state.limit ? (
              <p>{LIMIT_MESSAGES[state.limit]}</p>
            ) : (
              <>
                <p>El informe se cortó antes de terminar. Lo que alcanzó a llegar sigue abajo.</p>
                <Button onClick={onRetry}>Volver a escribirlo</Button>
              </>
            )}
          </Notice>
        </div>
      )}

      <Card tone="brand">
        <Section title="Resumen" pending={writing && !report.summary}>
          <p className="text-lg leading-relaxed text-pretty">{report.summary}</p>
        </Section>
      </Card>

      {!saved && status !== 'failed' && (
        <SaveReportCard save={save} hidden={saveCardHidden} onHide={() => setSaveCardHidden(true)} />
      )}

      <div className="space-y-6">
        <Card>
          <Section title="Lo que hiciste bien" pending={writing && report.improvements.length === 0}>
            <ul className="space-y-4">
              {report.strengths.map((strength, index) => (
                <li key={index} className="flex gap-3">
                  <Mark tone="success">✓</Mark>
                  <div>
                    <p className="font-semibold">{strength.title}</p>
                    <p className="text-sm leading-relaxed text-ink/75">{strength.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Section>
        </Card>

        <Card>
          <Section title="Qué mejorar" pending={writing && report.questions.length === 0}>
            <ul className="space-y-4">
              {report.improvements.map((improvement, index) => (
                <li key={index} className="flex gap-3">
                  <Mark tone="brand">↑</Mark>
                  <div className="space-y-1">
                    <p className="font-semibold">{improvement.title}</p>
                    <p className="text-sm leading-relaxed text-ink/75">{improvement.detail}</p>
                    {improvement.practice && (
                      <p className="text-sm">
                        <span className="font-semibold text-brand">Para practicar:</span> {improvement.practice}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </Section>
        </Card>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-bold">Pregunta por pregunta</h2>
        {result.questions.map((item, index) => (
          <QuestionCard
            key={index}
            number={index + 1}
            item={item}
            feedback={report.questions[index]}
            writing={writing}
          />
        ))}
      </section>

      {!(status !== 'writing' && report.study.every((item) => !item)) && (
        <Card>
          <Section title="Para reforzar" pending={writing && report.study.length < result.questions.length}>
            <p className="text-sm text-muted">
              Lo que conviene estudiar para cada pregunta, según lo que le faltó a tu respuesta y lo que pide la oferta.
            </p>
            <ul className="grid gap-3 sm:grid-cols-2">
              {result.questions.map((item, index) => {
                const study = report.study[index]
                return study && <StudyCard key={index} number={index + 1} topic={item.question.topic} study={study} />
              })}
            </ul>
          </Section>
        </Card>
      )}

      {status === 'done' && (
        <ReportActions result={result} save={saved ? undefined : save} onOfferSave={offerSave} />
      )}
    </article>
  )
}

// A titled section. While its content is still on its way it shows a quiet note;
// `pending` stays true until the next section starts, since a list can still grow.
function Section(props: { title: string; pending: boolean; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-bold">{props.title}</h2>
      {props.children}
      {props.pending && <Writing />}
    </section>
  )
}

function QuestionCard(props: {
  number: number
  item: QuestionResult
  feedback: Report['questions'][number]
  writing: boolean
}) {
  const { number, item, feedback, writing } = props
  return (
    <Card className="space-y-4 break-inside-avoid">
      <div className="flex items-center gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-white">
          {number}
        </span>
        <p className="text-sm font-semibold text-muted">{item.question.topic}</p>
      </div>
      <p className="text-lg font-medium italic" lang="en">
        {item.question.question}
      </p>

      <ul className="space-y-1.5 text-sm">
        {item.question.rubric.map((point, rubricIndex) => {
          const covered = item.covered.includes(rubricIndex)
          return (
            <li key={rubricIndex} className="flex gap-2">
              <span
                className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded text-[10px] font-bold ${
                  covered ? 'bg-success text-white' : 'bg-ink/10'
                }`}
                aria-label={covered ? 'cubierto' : 'no cubierto'}
              >
                {covered && '✓'}
              </span>
              <span className={covered ? '' : 'text-muted'}>{point}</span>
            </li>
          )
        })}
      </ul>

      {feedback ? <p className="leading-relaxed">{feedback.feedback}</p> : writing && <Writing />}

      {feedback?.tryThis && (
        <div className="rounded-xl bg-brand/5 p-4">
          <p className="text-sm font-semibold text-brand">Prueba decirlo así</p>
          <p className="mt-1 italic" lang="en">
            {feedback.tryThis}
          </p>
        </div>
      )}

      <details className="group text-sm">
        <summary className="cursor-pointer font-medium text-muted hover:text-ink">
          Lo que respondiste (según la transcripción)
        </summary>
        <div className="mt-3 space-y-3 rounded-xl bg-canvas p-4">
          {item.exchanges.map((exchange, turn) => (
            <div key={turn} className="space-y-1">
              {turn > 0 && <p className="font-medium italic">{exchange.question}</p>}
              <p className="text-ink/75" lang="en">
                {exchange.answer || '(sin respuesta)'}
              </p>
            </div>
          ))}
        </div>
      </details>
    </Card>
  )
}

// How far to trust the transcribed answers, with the figure from our own accent test
// (in our accent test, 26–30% of words differed, mostly technical terms).
function TranscriptionNote() {
  return (
    <Notice tone="info">
      <p className="font-semibold">Tus respuestas se pasaron a texto automáticamente.</p>
      <p>
        En nuestras pruebas con acento latino, cerca de 1 de cada 4 palabras sale distinta a lo que se dijo, sobre todo
        en términos técnicos (por ejemplo, "Lambda" puede salir como "London"). Medusa evalúa la idea de tu respuesta,
        no cada palabra, y no te penaliza por esos errores.
      </p>
    </Notice>
  )
}

// One question's reinforcement: the concepts to learn and two ready-made searches.
function StudyCard({ number, topic, study }: { number: number; topic: string; study: Study }) {
  return (
    <li className="space-y-3 rounded-xl bg-canvas p-4">
      <p className="text-sm font-semibold text-muted">
        {number}. {topic}
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {study.concepts.map((concept) => (
          <li key={concept} className="rounded-full bg-brand/10 px-2.5 py-0.5 text-sm font-medium text-brand">
            {concept}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {studyLinks(study.query).map((link) => (
          <a
            key={link.url}
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-brand underline-offset-4 hover:underline"
          >
            {link.label} ↗
          </a>
        ))}
      </div>
    </li>
  )
}

function Pill({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-ink/5 px-3 py-1 text-muted">{children}</span>
}

function Mark({ tone, children }: { tone: 'success' | 'brand'; children: React.ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
        tone === 'success' ? 'bg-success/15 text-emerald-700' : 'bg-brand/10 text-brand'
      }`}
    >
      {children}
    </span>
  )
}

function Writing() {
  return <p className="animate-pulse text-sm text-muted">Medusa está escribiendo…</p>
}
