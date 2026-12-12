import { Link, createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import type { Plan } from '#/server/interviewer/index.ts'
import { InterviewRoom } from '#/interview/interview-room.tsx'
import { loadPlan, saveResult } from '#/interview/session.ts'
import type { InterviewResult } from '#/interview/session.ts'
import { useWhisperDownload } from '#/interview/use-whisper-download.ts'

export const Route = createFileRoute('/interview')({ component: InterviewPage })

// The interview room. The plan comes from the home page through sessionStorage.
function InterviewPage() {
  // undefined: not read yet (sessionStorage only exists in the browser), null: there is none.
  const [plan, setPlan] = useState<Plan | null>()
  const [result, setResult] = useState<InterviewResult>()
  const whisper = useWhisperDownload()

  useEffect(() => {
    setPlan(loadPlan())
    // Usually already downloading since "Preparar entrevista"; after a reload it starts here.
    whisper.start()
  }, [])

  function finish(finished: InterviewResult) {
    saveResult(finished)
    setResult(finished)
  }

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-8">
      <h1 className="text-3xl font-bold">Medusa</h1>

      {plan === null && (
        <p>
          No hay ninguna entrevista preparada.{' '}
          <Link to="/" className="text-blue-700 underline">
            Prepárala aquí
          </Link>
          .
        </p>
      )}

      {plan && <InterviewRoom plan={plan} whisper={whisper.download} onFinish={finish} />}

      {result && <ResultPreview result={result} />}
    </main>
  )
}

// A plain look at what was recorded, until the report arrives in step 6.
function ResultPreview({ result }: { result: InterviewResult }) {
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-bold">Tus respuestas</h2>
      <p className="text-sm text-gray-500">Duración: {Math.round(result.durationMs / 60_000)} min</p>
      {result.questions.map((item, index) => (
        <article key={index} className="space-y-2 rounded border p-3">
          <p className="text-sm text-gray-500">
            {index + 1}. {item.question.topic}
          </p>
          {item.exchanges.map((exchange, turn) => (
            <div key={turn}>
              <p className="font-medium">{exchange.question}</p>
              <p className="text-gray-700">{exchange.answer || '(sin respuesta)'}</p>
            </div>
          ))}
          <ul className="text-sm">
            {item.question.rubric.map((point, rubricIndex) => (
              <li key={rubricIndex}>
                {item.covered.includes(rubricIndex) ? '✅' : '⬜'} {point}
              </li>
            ))}
          </ul>
        </article>
      ))}
    </section>
  )
}
