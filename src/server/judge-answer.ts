import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { judgeTurn } from './interviewer/index.ts'
import { spendFromPass } from './limits/current-pass.ts'
import { QuestionSchema } from './interviewer/plan.ts'
import { ExchangeSchema } from './interviewer/turn.ts'

// The browser's door to one interview turn: the current question (from the plan
// the browser already has), what was said, and what the code allows next.

const TurnInput = z.object({
  question: QuestionSchema,
  exchanges: z.array(ExchangeSchema).min(1).max(2),
  followUpAllowed: z.boolean(),
  repeatAllowed: z.boolean(),
})

export const judgeAnswer = createServerFn({ method: 'POST' })
  .validator(TurnInput)
  .handler(async ({ data }) => {
    await spendFromPass('judgments')
    return judgeTurn(data)
  })
