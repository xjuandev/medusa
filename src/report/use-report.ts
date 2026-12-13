import { useEffect, useRef, useState } from 'react'
import { generateReport } from '#/server/generate-report.ts'
import { limitReason } from '#/lib/demo-limit.ts'
import type { LimitReason } from '#/lib/demo-limit.ts'
import type { InterviewResult } from '#/server/interviewer/index.ts'
import { loadReport, saveReport } from '#/interview/session.ts'
import { withIdleTimeout } from '#/lib/idle-timeout.ts'
import { EMPTY_REPORT, addToReport } from './report-state.ts'
import type { Report } from './report-state.ts'

// Asks the server for the report and keeps what has arrived so far, so the screen
// can paint each piece as it comes. A finished report is saved for this tab:
// after a reload it is shown again without asking Bedrock.
//
//   writing ──▶ done
//      └──▶ failed: what arrived stays on screen, retry() writes it again

// The model sends a piece every second or two: this much silence means the stream broke.
const STALLED_AFTER_MS = 20_000

// limit: the demo's limits refused it, so writing it again will not help.
export type ReportState = { status: 'writing' | 'done' | 'failed'; report: Report; limit?: LimitReason | null }

export function useReport(result: InterviewResult | null | undefined) {
  const [state, setState] = useState<ReportState>({ status: 'writing', report: EMPTY_REPORT })
  // Each write gets a number; pieces from an older write (before a retry) are ignored.
  const currentRun = useRef(0)

  async function write(interview: InterviewResult) {
    const run = ++currentRun.current
    let report = EMPTY_REPORT
    setState({ status: 'writing', report })
    try {
      for await (const event of withIdleTimeout(await generateReport({ data: interview }), STALLED_AFTER_MS)) {
        if (run !== currentRun.current) return
        report = addToReport(report, event)
        setState({ status: report.done ? 'done' : 'writing', report })
      }
      if (!report.done) throw new Error('The report stream ended before "done".')
      saveReport(report)
    } catch (error) {
      if (run !== currentRun.current) return
      console.error('The report failed', error)
      setState({ status: 'failed', report, limit: limitReason(error) })
    }
  }

  useEffect(() => {
    if (!result) return
    const saved = loadReport()
    if (saved) setState({ status: 'done', report: saved })
    else void write(result)
    // A second run of this effect (React's strict mode in development) makes the
    // first write stale, so only one report reaches the screen.
    return () => {
      currentRun.current++
    }
  }, [result])

  function retry() {
    if (result) void write(result)
  }

  return { ...state, retry }
}
