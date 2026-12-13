import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { startInterview } from '#/server/interview-pass.ts'
import { LIMIT_MESSAGES } from '#/lib/demo-limit.ts'
import type { InterviewResult } from '#/server/interviewer/index.ts'
import { savePlan } from '#/interview/session.ts'
import { Button } from '#/ui/button.tsx'
import { Card, Notice } from '#/ui/layout.tsx'
import type { SaveReport } from './save-to-account.tsx'

// What to do once the report is written:
// - the same questions again, to try the "Prueba decirlo así" tips (no Bedrock call for the
//   plan, but a new pass: it counts as an interview for the demo's limits);
// - another interview, with the CV and the offer already filled in on /prepare;
// - a PDF, through the browser's own "Save as PDF" in the print dialog;
// - saving it in an account (the card under the summary), unless it is already saved.
// Repeating replaces this report: while it is not saved, offer to save it first.
export function ReportActions(props: { result: InterviewResult; save?: SaveReport; onOfferSave: () => void }) {
  const { result, save, onOfferSave } = props
  const navigate = useNavigate()
  const [repeat, setRepeat] = useState<
    { status: 'idle' | 'confirming' | 'starting' } | { status: 'refused'; message: string }
  >({ status: 'idle' })
  const unsaved = save !== undefined && save.status !== 'saved'

  async function repeatSameQuestions() {
    setRepeat({ status: 'starting' })
    try {
      const pass = await startInterview()
      if (!pass.ok) return setRepeat({ status: 'refused', message: LIMIT_MESSAGES[pass.reason] })
    } catch (error) {
      console.error('Could not start the interview again', error)
      return setRepeat({
        status: 'refused',
        message: 'No pudimos empezar otra vez. Revisa tu conexión e intenta de nuevo.',
      })
    }
    savePlan(result.plan) // also clears this result and its report
    void navigate({ to: '/interview' })
  }

  return (
    <Card className="space-y-4 print:hidden">
      <h2 className="text-xl font-bold">¿Y ahora?</h2>
      <div className="flex flex-wrap gap-3">
        <Button
          onClick={() => (unsaved ? setRepeat({ status: 'confirming' }) : void repeatSameQuestions())}
          disabled={repeat.status === 'starting'}
        >
          Repetir con las mismas preguntas
        </Button>
        <Button variant="secondary" onClick={() => void navigate({ to: '/prepare', search: { reuse: true } })}>
          Preparar otra entrevista
        </Button>
        {unsaved && (
          <Button variant="secondary" onClick={onOfferSave}>
            Guardar en mi cuenta
          </Button>
        )}
        <Button variant="secondary" onClick={printReport}>
          Guardar como PDF
        </Button>
      </div>
      {repeat.status === 'confirming' && (
        <Notice tone="info">
          <p className="font-semibold">Al repetir se reemplaza este informe. ¿Lo guardas antes?</p>
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={() => {
                setRepeat({ status: 'idle' })
                onOfferSave()
              }}
            >
              Guardarlo primero
            </Button>
            <Button variant="secondary" onClick={() => void repeatSameQuestions()}>
              Repetir sin guardar
            </Button>
          </div>
        </Notice>
      )}
      {repeat.status === 'refused' && <Notice tone="error">{repeat.message}</Notice>}
    </Card>
  )
}

// The PDF includes the answers: folded sections open for printing, then close again.
function printReport() {
  const folded = [...document.querySelectorAll('details:not([open])')]
  folded.forEach((details) => details.setAttribute('open', ''))
  window.print()
  folded.forEach((details) => details.removeAttribute('open'))
}
