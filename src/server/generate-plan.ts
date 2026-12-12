import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { streamPlan } from './interviewer/index.ts'

// The browser's door to the interview plan. The browser sends only the CV and
// the job offer; the server writes the prompt. Size limits keep a guest from
// spending Bedrock credits on huge inputs.
const PlanInput = z.object({
  cv: z.string().trim().min(200).max(20_000),
  offer: z.string().trim().min(200).max(10_000),
})

export const generatePlan = createServerFn({ method: 'POST' })
  .validator(PlanInput)
  .handler(async function* ({ data }) {
    yield* streamPlan(data.cv, data.offer)
  })
