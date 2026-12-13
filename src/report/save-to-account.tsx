import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { AuthPanel } from '#/account/auth-panel.tsx'
import type { InterviewResult } from '#/server/interviewer/index.ts'
import { saveMyReport } from '#/server/saved-reports.ts'
import { Button } from '#/ui/button.tsx'
import { Card, Notice } from '#/ui/layout.tsx'
import type { Report } from './report-state.ts'

// Saving the report in an account. The account is never required: it is offered
// right under the summary, because the report lives only in this tab and goes
// away when it closes. After signing in, the report saves itself.
//
//   idle ──"Guardar"──▶ saving ──▶ saved
//    │                    └─ no session ──▶ sign in ──▶ saving
//    └─ still being written ──▶ waiting ──(report done)──▶ saving

export type SaveStatus = 'idle' | 'waiting' | 'saving' | 'needs-account' | 'saved' | 'failed'
export type SaveReport = { status: SaveStatus; save: () => void }

export function useSaveReport(result: InterviewResult, report: Report, done: boolean): SaveReport {
  const [status, setStatus] = useState<SaveStatus>('idle')
  // The sign-in form calls back later: read the report as it is then, not as it was.
  const latest = useRef({ result, report, done })
  latest.current = { result, report, done }

  async function save() {
    const { result, report, done } = latest.current
    if (!done) return setStatus('waiting')
    setStatus('saving')
    try {
      const answer = await saveMyReport({ data: { result, report: toSaveable(result, report) } })
      setStatus(answer.ok ? 'saved' : 'needs-account')
    } catch (error) {
      console.error('Saving the report failed', error)
      setStatus('failed')
    }
  }

  useEffect(() => {
    if (done && status === 'waiting') void save()
  }, [done, status])

  return { status, save: () => void save() }
}

export const SAVE_CARD_ID = 'save-report'

// Under the summary: what an account gives, in the candidate's terms. "Ahora no" hides it;
// "Guardar en mi cuenta" at the end of the report brings it back.
export function SaveReportCard(props: { save: SaveReport; hidden: boolean; onHide: () => void }) {
  const { save, hidden, onHide } = props

  if (save.status === 'saved') {
    return (
      <div id={SAVE_CARD_ID} className="scroll-mt-24 print:hidden">
        <Notice tone="success">
          <p>
            Guardado en tu cuenta por 30 días.{' '}
            <Link to="/reports" className="font-semibold underline underline-offset-4">
              Ver mis informes
            </Link>
          </p>
        </Notice>
      </div>
    )
  }

  if (hidden) return null

  return (
    <div id={SAVE_CARD_ID} className="scroll-mt-24 print:hidden">
      <Card className="space-y-4 ring-1 ring-brand/20">
        <div className="space-y-1">
          <h2 className="text-lg font-bold">Este informe se borra al cerrar la pestaña</h2>
          <p className="text-sm text-muted">
            Guárdalo gratis en tu cuenta y repásalo antes de tu entrevista real. Se guarda 30 días.
          </p>
        </div>

        {save.status === 'needs-account' ? (
          <>
            <AuthPanel intro="Entra o crea tu cuenta gratis para guardar este informe." onSignedIn={save.save} />
            <Button variant="ghost" onClick={onHide}>
              Ahora no
            </Button>
          </>
        ) : (
          <>
            <ul className="space-y-2 text-sm">
              <Benefit>Tus respuestas y cada "Prueba decirlo así", a mano para repasar.</Benefit>
              <Benefit>Desde tu celular o cualquier equipo.</Benefit>
              <Benefit>Repite la entrevista sin perder este informe.</Benefit>
            </ul>
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={save.save} disabled={save.status === 'saving' || save.status === 'waiting'}>
                {save.status === 'saving' ? 'Guardando…' : 'Guardar mi informe'}
              </Button>
              <Button variant="ghost" onClick={onHide}>
                Ahora no
              </Button>
              {save.status === 'waiting' && (
                <span className="text-sm text-muted">Se guarda en cuanto Medusa termine de escribirlo.</span>
              )}
            </div>
            {save.status === 'failed' && <p className="text-sm text-red-700">No se pudo guardar. Vuelve a intentar.</p>}
          </>
        )}
      </Card>
    </div>
  )
}

function Benefit({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2">
      <span className="font-bold text-success" aria-hidden="true">
        ✓
      </span>
      <span>{children}</span>
    </li>
  )
}

// The server stores one entry per question asked: null where feedback never came.
// (Array.from also fills the holes a sparse array has, which map() would skip.)
function toSaveable(result: InterviewResult, report: Report) {
  return {
    ...report,
    done: true as const,
    questions: Array.from({ length: result.questions.length }, (_, index) => report.questions[index] ?? null),
    study: Array.from({ length: result.questions.length }, (_, index) => report.study[index] ?? null),
  }
}
