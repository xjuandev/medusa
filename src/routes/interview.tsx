import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import type { Plan } from '#/server/interviewer/index.ts'
import { InterviewRoom } from '#/interview/interview-room.tsx'
import { loadPlan, saveResult } from '#/interview/session.ts'
import type { InterviewResult } from '#/interview/session.ts'
import { useWhisperDownload } from '#/interview/use-whisper-download.ts'

export const Route = createFileRoute('/interview')({ component: InterviewPage })

// The interview room. The plan comes from the home page through sessionStorage.
function InterviewPage() {
  // undefined: not read yet (sessionStorage only exists in the browser), null: there is none.
  const [plan, setPlan] = useState<Plan | null>()
  const whisper = useWhisperDownload()
  const navigate = useNavigate()

  useEffect(() => {
    setPlan(loadPlan())
    // Usually already downloading since "Preparar entrevista"; after a reload it starts here.
    whisper.start()
  }, [])

  // The report page picks the result up from sessionStorage.
  function finish(result: InterviewResult) {
    saveResult(result)
    void navigate({ to: '/report' })
  }

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-8">
      <h1 className="text-3xl font-bold">Medusa</h1>

      {plan === null && (
        <p>
          No hay ninguna entrevista preparada.{' '}
          <Link to="/" className="text-blue-700 underline">
            Prepárala aquí
          </Link>
          .
        </p>
      )}

      {plan && (
        <InterviewRoom plan={plan} whisper={whisper.download} onRetryDownload={whisper.start} onFinish={finish} />
      )}
    </main>
  )
}
