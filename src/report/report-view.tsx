import type { InterviewResult, QuestionResult } from '#/server/interviewer/index.ts'
import { Button } from '#/ui/button.tsx'
import { AiNote, Card, Notice } from '#/ui/layout.tsx'
import { ReportActions } from './report-actions.tsx'
import type { Report } from './report-state.ts'
import type { ReportState } from './use-report.ts'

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
            <p>El informe se cortó antes de terminar. Lo que alcanzó a llegar sigue abajo.</p>
            <Button onClick={onRetry}>Volver a escribirlo</Button>
          </Notice>
        </div>
      )}

      <Card tone="brand">
        <Section title="Resumen" pending={writing && !report.summary}>
          <p className="text-lg leading-relaxed text-pretty">{report.summary}</p>
        </Section>
      </Card>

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

      {!(status !== 'writing' && report.resources.length === 0) && (
        <Card>
          <Section title="Para estudiar" pending={writing}>
            <ul className="grid gap-3 sm:grid-cols-2">
              {report.resources.map(({ resource, why }) => (
                <li key={resource.id} className="rounded-xl bg-canvas p-4">
                  <div className="flex items-start justify-between gap-2">
                    <a
                      href={resource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-brand underline-offset-4 hover:underline"
                    >
                      {resource.title} ↗
                    </a>
                    <span className="shrink-0 rounded-full bg-ink/5 px-2 py-0.5 text-xs text-muted">
                      {resource.language === 'es' ? 'español' : 'inglés'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-ink/75">{why}</p>
                </li>
              ))}
            </ul>
          </Section>
        </Card>
      )}

      {status === 'done' && <ReportActions result={result} report={report} saved={saved} />}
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
// (docs/bitacora.md: 26–30% of words differ, mostly technical terms).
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
