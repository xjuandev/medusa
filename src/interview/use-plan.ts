import { useState } from 'react'
import { generatePlan } from '#/server/generate-plan.ts'
import type { Plan } from '#/server/interviewer/index.ts'

// Asks the server for the interview plan and keeps what has arrived so far.
// The screen only paints `topics`: the question text stays a surprise.

export type PlanState =
  | { status: 'idle' }
  | { status: 'writing'; topics: string[] }
  | { status: 'ready'; topics: string[]; plan: Plan }
  | { status: 'failed'; topics: string[] }

export function usePlan() {
  const [state, setState] = useState<PlanState>({ status: 'idle' })

  async function start(cv: string, offer: string) {
    const topics: string[] = []
    setState({ status: 'writing', topics })
    try {
      for await (const event of await generatePlan({ data: { cv, offer } })) {
        if (event.type === 'question') {
          topics.push(event.question.topic)
          setState({ status: 'writing', topics: [...topics] })
        } else {
          setState({ status: 'ready', topics: [...topics], plan: event.plan })
        }
      }
    } catch (error) {
      console.error('The plan failed', error)
      setState({ status: 'failed', topics: [...topics] })
    }
  }

  return { state, start }
}
