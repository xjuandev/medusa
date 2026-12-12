import { Link, createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { AuthPanel } from '#/account/auth-panel.tsx'
import { signOutUser } from '#/server/account.ts'
import type { SavedReportSummary } from '#/server/reports/index.ts'
import { deleteMyReport, listMyReports } from '#/server/saved-reports.ts'

export const Route = createFileRoute('/reports/')({ component: MyReportsPage })

type PageState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'ready'; email: string; reports: SavedReportSummary[] }
  | { status: 'failed' }

// "Mis informes": the reports saved in this account, newest first.
function MyReportsPage() {
  const [state, setState] = useState<PageState>({ status: 'loading' })

  async function load() {
    try {
      const answer = await listMyReports()
      setState(answer.ok ? { status: 'ready', email: answer.email, reports: answer.reports } : { status: 'signed-out' })
    } catch (error) {
      console.error('Listing reports failed', error)
      setState({ status: 'failed' })
    }
  }

  useEffect(() => void load(), [])

  async function signOut() {
    await signOutUser()
    setState({ status: 'signed-out' })
  }

  async function remove(reportId: string) {
    await deleteMyReport({ data: { reportId } })
    await load()
  }

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-8">
      <h1 className="text-3xl font-bold">Mis informes</h1>

      {state.status === 'loading' && <p className="text-gray-500">Cargando…</p>}
      {state.status === 'failed' && <p className="text-red-700">No pudimos cargar tus informes. Recarga la página.</p>}
      {state.status === 'signed-out' && (
        <AuthPanel intro="Entra para ver los informes que guardaste." onSignedIn={() => void load()} />
      )}

      {state.status === 'ready' && (
        <>
          <p className="text-sm text-gray-600">
            Entraste como {state.email} ·{' '}
            <button className="text-blue-700 underline" onClick={signOut}>
              Cerrar sesión
            </button>
          </p>

          {state.reports.length === 0 ? (
            <p>
              Todavía no guardaste informes.{' '}
              <Link to="/" className="text-blue-700 underline">
                Prepara una entrevista
              </Link>
              .
            </p>
          ) : (
            <ul className="space-y-3">
              {state.reports.map((item) => (
                <ReportRow key={item.reportId} item={item} onDelete={() => remove(item.reportId)} />
              ))}
            </ul>
          )}
          <p className="text-sm text-gray-500">Cada informe se borra solo a los 30 días de guardarlo.</p>
        </>
      )}
    </main>
  )
}

function ReportRow(props: { item: SavedReportSummary; onDelete: () => Promise<void> }) {
  const { item } = props
  // Deleting asks once more in place, without a browser dialog.
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  return (
    <li className="space-y-1 rounded border p-3">
      <p className="text-sm text-gray-500">
        {new Date(item.createdAt).toLocaleString('es', { dateStyle: 'long', timeStyle: 'short' })}
      </p>
      <p className="font-medium">{item.topics.join(' · ')}</p>
      <p className="line-clamp-2 text-gray-700">{item.summary}</p>
      <div className="flex items-center gap-4 pt-1 text-sm">
        <Link to="/reports/$reportId" params={{ reportId: item.reportId }} className="text-blue-700 underline">
          Abrir
        </Link>
        {confirming ? (
          <span>
            ¿Eliminarlo para siempre?{' '}
            <button
              className="text-red-700 underline disabled:opacity-40"
              disabled={deleting}
              onClick={async () => {
                setDeleting(true)
                await props.onDelete()
              }}
            >
              Sí, eliminar
            </button>{' '}
            <button className="underline" onClick={() => setConfirming(false)}>
              No
            </button>
          </span>
        ) : (
          <button className="text-gray-600 underline" onClick={() => setConfirming(true)}>
            Eliminar
          </button>
        )}
      </div>
    </li>
  )
}
