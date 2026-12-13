import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { AuthPanel } from '#/account/auth-panel.tsx'
import type { InterviewResult } from '#/server/interviewer/index.ts'
import { saveMyReport } from '#/server/saved-reports.ts'
import { Button } from '#/ui/button.tsx'
import { Notice } from '#/ui/layout.tsx'
import type { Report } from './report-state.ts'

// "Guardar en mi cuenta": the account is asked for only here, at the end, and
// only if there is no session yet. After signing in, the report saves itself.
//
//   idle ──click──▶ saving ──▶ saved
//                     └─ no session ──▶ sign in ──▶ saving

type Status = 'idle' | 'saving' | 'needs-account' | 'saved' | 'failed'

export function SaveToAccount(props: { result: InterviewResult; report: Report }) {
  const [status, setStatus] = useState<Status>('idle')

  async function save() {
    setStatus('saving')
    try {
      const answer = await saveMyReport({
        data: { result: props.result, report: toSaveable(props.result, props.report) },
      })
      setStatus(answer.ok ? 'saved' : 'needs-account')
    } catch (error) {
      console.error('Saving the report failed', error)
      setStatus('failed')
    }
  }

  if (status === 'saved') {
    return (
      <Notice tone="success">
        <p>
          Guardado en tu cuenta por 30 días.{' '}
          <Link to="/reports" className="font-semibold underline underline-offset-4">
            Ver mis informes
          </Link>
        </p>
      </Notice>
    )
  }

  if (status === 'needs-account') {
    return <AuthPanel intro="Entra o crea una cuenta para guardar este informe." onSignedIn={() => void save()} />
  }

  return (
    <div className="space-y-1">
      <Button variant="secondary" disabled={status === 'saving'} onClick={save}>
        {status === 'saving' ? 'Guardando…' : 'Guardar en mi cuenta'}
      </Button>
      {status === 'failed' && <p className="text-sm text-red-700">No se pudo guardar. Vuelve a intentar.</p>}
    </div>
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
