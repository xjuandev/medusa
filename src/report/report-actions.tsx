import { useNavigate } from '@tanstack/react-router'
import type { InterviewResult } from '#/server/interviewer/index.ts'
import { savePlan } from '#/interview/session.ts'

// What to do once the report is written:
// - the same questions again, to try the "Prueba decirlo así" tips (no Bedrock call for the plan);
// - another interview, with the CV and the offer already filled in on the home page;
// - a PDF, through the browser's own "Save as PDF" in the print dialog.
export function ReportActions({ result }: { result: InterviewResult }) {
  const navigate = useNavigate()

  function repeatSameQuestions() {
    savePlan(result.plan) // also clears this result and its report
    void navigate({ to: '/interview' })
  }

  return (
    <section className="space-y-3 rounded border p-4 print:hidden">
      <h3 className="text-xl font-bold">¿Y ahora?</h3>
      <div className="flex flex-wrap gap-3">
        <button className="rounded bg-black px-4 py-2 text-white" onClick={repeatSameQuestions}>
          Repetir con las mismas preguntas
        </button>
        <button className="rounded border px-4 py-2" onClick={() => void navigate({ to: '/' })}>
          Preparar otra entrevista
        </button>
        <button className="rounded border px-4 py-2" onClick={printReport}>
          Guardar como PDF
        </button>
      </div>
      <p className="text-sm text-gray-500">
        Al repetir se reemplaza este informe. Si quieres conservarlo, guárdalo antes como PDF.
      </p>
    </section>
  )
}

// The PDF includes the answers: folded sections open for printing, then close again.
function printReport() {
  const folded = [...document.querySelectorAll('details:not([open])')]
  folded.forEach((details) => details.setAttribute('open', ''))
  window.print()
  folded.forEach((details) => details.removeAttribute('open'))
}
