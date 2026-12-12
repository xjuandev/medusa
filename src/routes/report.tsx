import { Link, createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import type { InterviewResult } from '#/server/interviewer/index.ts'
import { loadResult } from '#/interview/session.ts'
import { ReportView } from '#/report/report-view.tsx'
import { useReport } from '#/report/use-report.ts'
import { buttonClass } from '#/ui/button.tsx'
import { Notice, Page } from '#/ui/layout.tsx'

export const Route = createFileRoute('/report')({ component: ReportPage })

// The report after the interview. The interview's result comes from /interview
// through sessionStorage.
function ReportPage() {
  // undefined: not read yet (sessionStorage only exists in the browser), null: there is none.
  const [result, setResult] = useState<InterviewResult | null>()
  const report = useReport(result)

  useEffect(() => setResult(loadResult()), [])

  return (
    <Page>
      {result === null && (
        <Notice tone="info">
          <p>No hay ninguna entrevista terminada.</p>
          <Link to="/prepare" className={buttonClass()}>
            Preparar una entrevista
          </Link>
        </Notice>
      )}

      {result && <ReportView result={result} state={report} onRetry={report.retry} />}
    </Page>
  )
}
