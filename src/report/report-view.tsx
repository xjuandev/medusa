import type { InterviewResult, QuestionResult } from '#/server/interviewer/index.ts'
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
      <header className="space-y-1">
        <h2 className="text-2xl font-bold">Tu informe</h2>
        <p className="text-sm text-gray-500">
          Entrevista de {Math.max(1, Math.round(result.durationMs / 60_000))} min · respondiste {result.questions.length}{' '}
          de {result.plan.questions.length} preguntas
        </p>
      </header>

      {status === 'failed' && (
        <div className="space-y-2 rounded border border-red-300 bg-red-50 p-3 print:hidden">
          <p className="text-red-700">El informe se cortó antes de terminar. Lo que alcanzó a llegar sigue abajo.</p>
          <button className="rounded bg-black px-4 py-2 text-white" onClick={onRetry}>
            Volver a escribirlo
          </button>
        </div>
      )}

      <Section title="Resumen" pending={writing && !report.summary}>
        <p className="text-lg">{report.summary}</p>
      </Section>

      <Section title="Lo que hiciste bien" pending={writing && report.improvements.length === 0}>
        <ul className="space-y-3">
          {report.strengths.map((strength, index) => (
            <li key={index}>
              <p className="font-semibold">✅ {strength.title}</p>
              <p className="text-gray-700">{strength.detail}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Qué mejorar" pending={writing && report.questions.length === 0}>
        <ul className="space-y-3">
          {report.improvements.map((improvement, index) => (
            <li key={index}>
              <p className="font-semibold">🔧 {improvement.title}</p>
              <p className="text-gray-700">{improvement.detail}</p>
              {improvement.practice && (
                <p className="mt-1 text-sm">
                  <span className="font-medium">Para practicar:</span> {improvement.practice}
                </p>
              )}
            </li>
          ))}
        </ul>
      </Section>

      <section className="space-y-4">
        <h3 className="text-xl font-bold">Pregunta por pregunta</h3>
        {result.questions.map((item, index) => (
          <QuestionCard key={index} number={index + 1} item={item} feedback={report.questions[index]} writing={writing} />
        ))}
      </section>

      <Section title="Para estudiar" pending={writing} hideWhenEmpty={!writing && report.resources.length === 0}>
        <ul className="space-y-3">
          {report.resources.map(({ resource, why }) => (
            <li key={resource.id}>
              <a href={resource.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-blue-700 underline">
                📚 {resource.title}
              </a>
              <span className="ml-2 rounded bg-gray-100 px-1.5 text-xs text-gray-600">
                {resource.language === 'es' ? 'español' : 'inglés'}
              </span>
              <p className="text-gray-700">{why}</p>
            </li>
          ))}
        </ul>
      </Section>

      {status === 'done' && <ReportActions result={result} report={report} saved={saved} />}
    </article>
  )
}

// A titled section. While its content is still on its way it shows a quiet note;
// `pending` stays true until the next section starts, since a list can still grow.
function Section(props: { title: string; pending: boolean; hideWhenEmpty?: boolean; children: React.ReactNode }) {
  if (props.hideWhenEmpty) return null
  return (
    <section className="space-y-3">
      <h3 className="text-xl font-bold">{props.title}</h3>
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
    <div className="space-y-3 rounded border p-4 break-inside-avoid">
      <p className="text-sm text-gray-500">
        Pregunta {number} · {item.question.topic}
      </p>
      <p className="font-medium italic">{item.question.question}</p>

      <ul className="space-y-1 text-sm">
        {item.question.rubric.map((point, rubricIndex) => (
          <li key={rubricIndex}>
            {item.covered.includes(rubricIndex) ? '✅' : '⬜'} {point}
          </li>
        ))}
      </ul>

      {feedback ? (
        <p>{feedback.feedback}</p>
      ) : (
        writing && <Writing />
      )}

      {feedback?.tryThis && (
        <div className="rounded bg-blue-50 p-3">
          <p className="text-sm font-medium">Prueba decirlo así:</p>
          <p className="italic" lang="en">
            {feedback.tryThis}
          </p>
        </div>
      )}

      <details className="text-sm">
        <summary className="cursor-pointer text-gray-600">Lo que respondiste</summary>
        <div className="mt-2 space-y-2">
          {item.exchanges.map((exchange, turn) => (
            <div key={turn}>
              {turn > 0 && <p className="font-medium italic">{exchange.question}</p>}
              <p className="text-gray-700" lang="en">
                {exchange.answer || '(sin respuesta)'}
              </p>
            </div>
          ))}
        </div>
      </details>
    </div>
  )
}

function Writing() {
  return <p className="animate-pulse text-gray-400">Medusa está escribiendo…</p>
}
