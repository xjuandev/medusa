import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { streamPlan } from './interviewer/index.ts'
import { spendFromPass } from './limits/current-pass.ts'

// The browser's door to the interview plan. The browser sends only the CV and
// the job offer; the server writes the prompt. Size limits keep a guest from
// spending Bedrock credits on huge inputs, and the pass (startInterview) allows one plan.
export const INPUT_LIMITS = {
  cv: { min: 200, max: 20_000 },
  offer: { min: 200, max: 10_000 },
}

const PlanInput = z.object({
  cv: z.string().trim().min(INPUT_LIMITS.cv.min).max(INPUT_LIMITS.cv.max),
  offer: z.string().trim().min(INPUT_LIMITS.offer.min).max(INPUT_LIMITS.offer.max),
})

export const generatePlan = createServerFn({ method: 'POST' })
  .validator(PlanInput)
  .handler(async ({ data }) => {
    await spendFromPass('plans') // before the stream starts, so a refusal is a plain error
    return streamPlan(data.cv, data.offer)
  })
