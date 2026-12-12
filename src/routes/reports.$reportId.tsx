import { Link, createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { AuthPanel } from '#/account/auth-panel.tsx'
import type { SavedReport } from '#/server/reports/index.ts'
import { getMyReport } from '#/server/saved-reports.ts'
import { ReportView } from '#/report/report-view.tsx'
import type { Report } from '#/report/report-state.ts'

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
    <main className="mx-auto max-w-3xl space-y-6 p-8">
      <p className="print:hidden">
        <Link to="/reports" className="text-sm text-blue-700 underline">
          ← Mis informes
        </Link>
      </p>

      {state.status === 'loading' && <p className="text-gray-500">Cargando…</p>}
      {state.status === 'failed' && <p className="text-red-700">No pudimos abrir el informe. Recarga la página.</p>}
      {state.status === 'not-found' && <p>Este informe no existe o ya se borró.</p>}
      {state.status === 'signed-out' && <AuthPanel intro="Entra para ver este informe." onSignedIn={() => void load()} />}

      {state.status === 'ready' && (
        <>
          <p className="text-sm text-gray-500">
            Guardado el {new Date(state.saved.createdAt).toLocaleString('es', { dateStyle: 'long', timeStyle: 'short' })}
          </p>
          <ReportView
            result={state.saved.result}
            state={{ status: 'done', report: toReport(state.saved) }}
            onRetry={() => {}}
            saved
          />
        </>
      )}
    </main>
  )
}

// The stored report uses null for a question without feedback; the screen uses undefined.
function toReport(saved: SavedReport): Report {
  return { ...saved.report, questions: saved.report.questions.map((item) => item ?? undefined) }
}
