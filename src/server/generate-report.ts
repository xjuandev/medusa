import { createServerFn } from '@tanstack/react-start'
import { streamReport } from './interviewer/index.ts'
import { InterviewResultSchema } from './interviewer/report.ts'
import { spendFromPass } from './limits/current-pass.ts'

// The browser's door to the report: it sends what happened in the interview
// (the plan, the answers and the rubric marks) and receives the report piece by
// piece. The CV and the job offer are not sent again: the plan already carries
// what the report needs from them.
export const generateReport = createServerFn({ method: 'POST' })
  .validator(InterviewResultSchema)
  .handler(async ({ data }) => {
    await spendFromPass('reports')
    return streamReport(data)
  })
