import { useState } from 'react'
import { generatePlan } from '#/server/generate-plan.ts'
import { startInterview } from '#/server/interview-pass.ts'
import { limitReason } from '#/lib/demo-limit.ts'
import type { LimitReason } from '#/lib/demo-limit.ts'
import type { Plan } from '#/server/interviewer/index.ts'
import { withIdleTimeout } from '#/lib/idle-timeout.ts'
import { SAMPLE_PLAN, isSample } from '#/samples/index.ts'

// Asks the server for a pass (the demo's limits) and then for the interview plan,
// and keeps what has arrived so far. The screen only paints `topics`: the question
// text stays a surprise.
//
// The untouched example ("Usar el ejemplo") does not ask the AI: it always gets the
// same hand-written plan, shown one topic at a time. It still takes a pass, because
// its voice, judgments and report cost like any interview.

// The model sends a question every second or two: this much silence means the stream broke.
const STALLED_AFTER_MS = 20_000
// The example's topics appear one by one at this pace, so the list reads like the real one.
const EXAMPLE_TOPIC_MS = 350

export type PlanState =
  | { status: 'idle' }
  | { status: 'writing'; topics: string[]; example: boolean }
  | { status: 'ready'; topics: string[]; plan: Plan; example: boolean } // example: the fixed plan of the example
  | { status: 'failed'; topics: string[]; limit: LimitReason | null } // limit: refused by the demo's limits

export function usePlan() {
  const [state, setState] = useState<PlanState>({ status: 'idle' })

  async function start(cv: string, offer: string) {
    const topics: string[] = []
    const example = isSample(cv, offer)
    setState({ status: 'writing', topics, example })
    try {
      const pass = await startInterview()
      if (!pass.ok) return setState({ status: 'failed', topics, limit: pass.reason })
      if (example) {
        for (const question of SAMPLE_PLAN.questions) {
          await new Promise((resolve) => setTimeout(resolve, EXAMPLE_TOPIC_MS))
          topics.push(question.topic)
          setState({ status: 'writing', topics: [...topics], example })
        }
        return setState({ status: 'ready', topics: [...topics], plan: SAMPLE_PLAN, example })
      }
      for await (const event of withIdleTimeout(await generatePlan({ data: { cv, offer } }), STALLED_AFTER_MS)) {
        if (event.type === 'question') {
          topics.push(event.question.topic)
          setState({ status: 'writing', topics: [...topics], example })
        } else {
          setState({ status: 'ready', topics: [...topics], plan: event.plan, example })
        }
      }
    } catch (error) {
      console.error('The plan failed', error)
      setState({ status: 'failed', topics: [...topics], limit: limitReason(error) })
    }
  }

  return { state, start }
}
