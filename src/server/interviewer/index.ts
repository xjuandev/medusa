import { chat } from '@tanstack/ai'
import type { ChatStream } from '@tanstack/ai'
import { textAdapter } from './model.ts'
import { MatchSchema, PLAN_SYSTEM_PROMPT, PlanSchema, QUESTION_COUNT, QuestionSchema, planUserPrompt } from './plan.ts'
import type { Plan, Question } from './plan.ts'

// Medusa's interviewer: everything that needs an LLM goes through here.
// Callers never see prompts, schemas, models or providers.

export type { Plan, Question }

export type PlanEvent =
  | { type: 'question'; index: number; question: Question }
  | { type: 'done'; plan: Plan }

// Writes the interview plan and hands over each question as soon as it is complete,
// so the screen can show "1/5 … 5/5" while the model is still writing.
export async function* streamPlan(cv: string, offer: string): AsyncGenerator<PlanEvent> {
  const stream = chat({
    adapter: textAdapter(),
    threadId: crypto.randomUUID(),
    systemPrompts: [PLAN_SYSTEM_PROMPT],
    messages: [{ role: 'user', content: planUserPrompt(cv, offer, new Date()) }],
  })

  const lines = jsonLines(stream)
  const first = await lines.next()
  if (first.done) throw new Error('The plan came back empty.')
  const match = MatchSchema.parse(first.value)

  const questions: Question[] = []
  for await (const line of lines) {
    const question = QuestionSchema.parse(line)
    yield { type: 'question', index: questions.length, question }
    questions.push(question)
    // The code decides when the plan is complete, not the model: extra lines are ignored.
    if (questions.length === QUESTION_COUNT) break
  }

  yield { type: 'done', plan: PlanSchema.parse({ ...match, questions }) }
}

// Turns a text stream into the JSON objects it contains, one per line,
// each one as soon as its line is complete.
async function* jsonLines(stream: ChatStream): AsyncGenerator<unknown> {
  let buffer = ''
  for await (const chunk of stream) {
    if (chunk.type === 'RUN_ERROR') throw new Error(chunk.message)
    if (chunk.type !== 'TEXT_MESSAGE_CONTENT') continue
    buffer += chunk.delta ?? ''
    const lines = buffer.split('\n')
    buffer = lines.pop()! // the last piece may still be incomplete
    yield* lines.filter(isJsonLine).map((line) => JSON.parse(line))
  }
  if (isJsonLine(buffer)) yield JSON.parse(buffer)
}

// Skips blank lines and the code fences some models add anyway.
function isJsonLine(line: string) {
  return line.trim().startsWith('{')
}
