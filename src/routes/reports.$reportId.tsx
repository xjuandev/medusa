import { Link, createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { AuthPanel } from '#/account/auth-panel.tsx'
import type { SavedReport } from '#/server/reports/index.ts'
import { getMyReport } from '#/server/saved-reports.ts'
import { ReportView } from '#/report/report-view.tsx'
import type { Report } from '#/report/report-state.ts'
import { Notice, Page } from '#/ui/layout.tsx'

export const Route = createFileRoute('/reports/$reportId')({ component: SavedReportPage })

type PageState = { status: 'loading' | 'signed-out' | 'not-found' | 'failed' } | { status: 'ready'; saved: SavedReport }

// One saved report, shown exactly like the report after an interview.
function SavedReportPage() {
  const { reportId } = Route.useParams()
  const [state, setState] = useState<PageState>({ status: 'loading' })

  async function load() {
    try {
      const answer = await getMyReport({ data: { reportId } })
      if (answer.ok) setState({ status: 'ready', saved: answer.saved })
      else setState({ status: answer.error === 'signed_out' ? 'signed-out' : 'not-found' })
    } catch (error) {
      console.error('Opening the report failed', error)
      setState({ status: 'failed' })
    }
  }

  useEffect(() => void load(), [reportId])

  return (
    <Page>
      <p className="print:hidden">
        <Link to="/reports" className="text-sm font-semibold text-brand underline-offset-4 hover:underline">
          ← Mis informes
        </Link>
      </p>

      {state.status === 'loading' && <p className="animate-pulse text-muted">Cargando…</p>}
      {state.status === 'failed' && <Notice tone="error">No pudimos abrir el informe. Recarga la página.</Notice>}
      {state.status === 'not-found' && <Notice tone="info">Este informe no existe o ya se borró.</Notice>}
      {state.status === 'signed-out' && (
        <AuthPanel intro="Entra para ver este informe." onSignedIn={() => void load()} />
      )}

      {state.status === 'ready' && (
        <>
          <p className="text-sm text-muted">
            Guardado el{' '}
            {new Date(state.saved.createdAt).toLocaleString('es', { dateStyle: 'long', timeStyle: 'short' })}
          </p>
          <ReportView
            result={state.saved.result}
            state={{ status: 'done', report: toReport(state.saved) }}
            onRetry={() => {}}
            saved
          />
        </>
      )}
    </Page>
  )
}

// The stored report uses null for a question without feedback or study; the screen uses undefined.
function toReport(saved: SavedReport): Report {
  return {
    ...saved.report,
    questions: saved.report.questions.map((item) => item ?? undefined),
    study: saved.report.study.map((item) => item ?? undefined),
  }
}
