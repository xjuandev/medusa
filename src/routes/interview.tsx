import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import type { Plan } from '#/server/interviewer/index.ts'
import { InterviewRoom } from '#/interview/interview-room.tsx'
import { loadPlan, saveResult } from '#/interview/session.ts'
import type { InterviewResult } from '#/interview/session.ts'
import { useWhisperDownload } from '#/interview/use-whisper-download.ts'
import { buttonClass } from '#/ui/button.tsx'
import { Notice, Page } from '#/ui/layout.tsx'

export const Route = createFileRoute('/interview')({ component: InterviewPage })

// The interview room. The plan comes from /prepare through sessionStorage.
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
    <Page>
      {plan === null && (
        <Notice tone="info">
          <p>No hay ninguna entrevista preparada.</p>
          <Link to="/prepare" className={buttonClass()}>
            Preparar una entrevista
          </Link>
        </Notice>
      )}

      {plan && (
        <InterviewRoom
          plan={plan}
          whisper={whisper.download}
          engine={whisper.engine}
          onRetryDownload={whisper.start}
          onFinish={finish}
        />
      )}
    </Page>
  )
}
