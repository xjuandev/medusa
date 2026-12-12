import { Link, createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import type { InterviewResult } from '#/server/interviewer/index.ts'
import { loadResult } from '#/interview/session.ts'
import { ReportView } from '#/report/report-view.tsx'
import { useReport } from '#/report/use-report.ts'

export const Route = createFileRoute('/report')({ component: ReportPage })

// The report after the interview. The interview's result comes from /interview
// through sessionStorage.
function ReportPage() {
  // undefined: not read yet (sessionStorage only exists in the browser), null: there is none.
  const [result, setResult] = useState<InterviewResult | null>()
  const report = useReport(result)

  useEffect(() => setResult(loadResult()), [])

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-8">
      <h1 className="text-3xl font-bold">Medusa</h1>

      {result === null && (
        <p>
          No hay ninguna entrevista terminada.{' '}
          <Link to="/" className="text-blue-700 underline">
            Prepara una aquí
          </Link>
          .
        </p>
      )}

      {result && <ReportView result={result} state={report} onRetry={report.retry} />}
    </main>
  )
}
