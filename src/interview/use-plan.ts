import { useState } from 'react'
import { generatePlan } from '#/server/generate-plan.ts'
import { startInterview } from '#/server/interview-pass.ts'
import { limitReason } from '#/lib/demo-limit.ts'
import type { LimitReason } from '#/lib/demo-limit.ts'
import type { Plan } from '#/server/interviewer/index.ts'
import { withIdleTimeout } from '#/lib/idle-timeout.ts'

// Asks the server for a pass (the demo's limits) and then for the interview plan,
// and keeps what has arrived so far. The screen only paints `topics`: the question
// text stays a surprise.

// The model sends a question every second or two: this much silence means the stream broke.
const STALLED_AFTER_MS = 20_000

export type PlanState =
  | { status: 'idle' }
  | { status: 'writing'; topics: string[] }
  | { status: 'ready'; topics: string[]; plan: Plan }
  | { status: 'failed'; topics: string[]; limit: LimitReason | null } // limit: refused by the demo's limits

export function usePlan() {
  const [state, setState] = useState<PlanState>({ status: 'idle' })

  async function start(cv: string, offer: string) {
    const topics: string[] = []
    setState({ status: 'writing', topics })
    try {
      const pass = await startInterview()
      if (!pass.ok) return setState({ status: 'failed', topics, limit: pass.reason })
      for await (const event of withIdleTimeout(await generatePlan({ data: { cv, offer } }), STALLED_AFTER_MS)) {
        if (event.type === 'question') {
          topics.push(event.question.topic)
          setState({ status: 'writing', topics: [...topics] })
        } else {
          setState({ status: 'ready', topics: [...topics], plan: event.plan })
        }
      }
    } catch (error) {
      console.error('The plan failed', error)
      setState({ status: 'failed', topics: [...topics], limit: limitReason(error) })
    }
  }

  return { state, start }
}
