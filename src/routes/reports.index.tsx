import { Link, createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { AuthPanel } from '#/account/auth-panel.tsx'
import { signOutUser } from '#/server/account.ts'
import type { SavedReportSummary } from '#/server/reports/index.ts'
import { deleteMyReport, listMyReports } from '#/server/saved-reports.ts'
import { Button, buttonClass } from '#/ui/button.tsx'
import { Card, Notice, Page, PageTitle } from '#/ui/layout.tsx'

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
    <Page>
      <PageTitle title="Mis informes" subtitle="Cada informe se guarda 30 días; después se borra solo." />

      {state.status === 'loading' && <p className="animate-pulse text-muted">Cargando…</p>}
      {state.status === 'failed' && <Notice tone="error">No pudimos cargar tus informes. Recarga la página.</Notice>}
      {state.status === 'signed-out' && (
        <AuthPanel intro="Entra para ver los informes que guardaste." onSignedIn={() => void load()} />
      )}

      {state.status === 'ready' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
            <span>
              Entraste como <span className="font-medium text-ink">{state.email}</span>
            </span>
            <Button variant="ghost" onClick={signOut}>
              Cerrar sesión
            </Button>
          </div>

          {state.reports.length === 0 ? (
            <Card className="space-y-4 text-center">
              <p className="text-muted">Todavía no guardaste informes.</p>
              <Link to="/prepare" className={buttonClass()}>
                Preparar una entrevista
              </Link>
            </Card>
          ) : (
            <ul className="space-y-4">
              {state.reports.map((item) => (
                <ReportRow key={item.reportId} item={item} onDelete={() => remove(item.reportId)} />
              ))}
            </ul>
          )}
        </>
      )}
    </Page>
  )
}

function ReportRow(props: { item: SavedReportSummary; onDelete: () => Promise<void> }) {
  const { item } = props
  // Deleting asks once more in place, without a browser dialog.
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  return (
    <li className="space-y-3 rounded-2xl bg-surface p-5 shadow-sm ring-1 ring-ink/5">
      <p className="text-sm text-muted">
        {new Date(item.createdAt).toLocaleString('es', { dateStyle: 'long', timeStyle: 'short' })}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {item.topics.map((topic) => (
          <span
            key={topic}
            className="rounded-full bg-brand/5 px-2.5 py-0.5 text-xs font-medium text-brand ring-1 ring-brand/15"
          >
            {topic}
          </span>
        ))}
      </div>
      <p className="line-clamp-2 text-sm leading-relaxed text-ink/75">{item.summary}</p>
      <div className="flex flex-wrap items-center gap-3 pt-1">
        <Link to="/reports/$reportId" params={{ reportId: item.reportId }} className={buttonClass('secondary')}>
          Abrir
        </Link>
        {confirming ? (
          <span className="flex flex-wrap items-center gap-2 text-sm">
            ¿Eliminarlo para siempre?
            <button
              type="button"
              className="rounded-full bg-red-600 px-4 py-2 font-semibold text-white hover:bg-red-700 disabled:opacity-40"
              disabled={deleting}
              onClick={async () => {
                setDeleting(true)
                await props.onDelete()
              }}
            >
              Sí, eliminar
            </button>
            <Button variant="ghost" onClick={() => setConfirming(false)}>
              No
            </Button>
          </span>
        ) : (
          <Button variant="ghost" className="text-muted" onClick={() => setConfirming(true)}>
            Eliminar
          </Button>
        )}
      </div>
    </li>
  )
}
