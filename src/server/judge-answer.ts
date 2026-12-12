import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { judgeTurn } from './interviewer/index.ts'
import { QuestionSchema } from './interviewer/plan.ts'

// The browser's door to one interview turn: the current question (from the plan
// the browser already has), what was said, and what the code allows next.
// Size limits keep a guest from spending Bedrock credits on huge inputs.
const ExchangeSchema = z.object({
  question: z.string().max(600),
  answer: z.string().max(6_000), // ~2:30 of speech is about 400 words
})

const TurnInput = z.object({
  question: QuestionSchema,
  exchanges: z.array(ExchangeSchema).min(1).max(2),
  followUpAllowed: z.boolean(),
  repeatAllowed: z.boolean(),
})

export const judgeAnswer = createServerFn({ method: 'POST' })
  .validator(TurnInput)
  .handler(({ data }) => judgeTurn(data))
