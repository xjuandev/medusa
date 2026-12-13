import { useNavigate } from '@tanstack/react-router'
import type { InterviewResult } from '#/server/interviewer/index.ts'
import { savePlan } from '#/interview/session.ts'
import { Button } from '#/ui/button.tsx'
import { Card } from '#/ui/layout.tsx'
import type { Report } from './report-state.ts'
import { SaveToAccount } from './save-to-account.tsx'

// What to do once the report is written:
// - the same questions again, to try the "Prueba decirlo así" tips (no Bedrock call for the plan);
// - another interview, with the CV and the offer already filled in on /prepare;
// - a PDF, through the browser's own "Save as PDF" in the print dialog;
// - saving it in an account, unless it is already a saved report.
export function ReportActions(props: { result: InterviewResult; report: Report; saved: boolean }) {
  const { result, report, saved } = props
  const navigate = useNavigate()

  function repeatSameQuestions() {
    savePlan(result.plan) // also clears this result and its report
    void navigate({ to: '/interview' })
  }

  return (
    <Card className="space-y-4 print:hidden">
      <h2 className="text-xl font-bold">¿Y ahora?</h2>
      <div className="flex flex-wrap gap-3">
        <Button onClick={repeatSameQuestions}>Repetir con las mismas preguntas</Button>
        <Button variant="secondary" onClick={() => void navigate({ to: '/prepare', search: { reuse: true } })}>
          Preparar otra entrevista
        </Button>
        <Button variant="secondary" onClick={printReport}>
          Guardar como PDF
        </Button>
      </div>
      {!saved && (
        <div className="space-y-3 pt-2">
          <SaveToAccount result={result} report={report} />
          <p className="text-sm text-muted">
            Al repetir se reemplaza este informe. Si quieres conservarlo, guárdalo en tu cuenta o como PDF.
          </p>
        </div>
      )}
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
