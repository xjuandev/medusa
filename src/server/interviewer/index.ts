import { chat } from '@tanstack/ai'
import type { ChatStream } from '@tanstack/ai'
import { textAdapter } from './model.ts'
import { MatchSchema, PLAN_SYSTEM_PROMPT, PlanSchema, QUESTION_COUNT, QuestionSchema, planUserPrompt } from './plan.ts'
import type { Plan, Question } from './plan.ts'
import { REPORT_SYSTEM_PROMPT, ReportLineSchema, reportFilter, reportUserPrompt } from './report.ts'
import type { InterviewResult, QuestionResult, ReportEvent } from './report.ts'
import type { Resource } from './resources.ts'
import { TURN_SYSTEM_PROMPT, TurnReplySchema, turnUserPrompt } from './turn.ts'
import type { Exchange, TurnInput } from './turn.ts'

// Medusa's interviewer: everything that needs an LLM goes through here.
// Callers never see prompts, schemas, models or providers.

export type { Exchange, InterviewResult, Plan, Question, QuestionResult, ReportEvent, Resource, TurnInput }

// What Medusa does after an answer. Rubric points are indices into question.rubric.
export type Judgment = {
  covered: number[]
  missing: number[]
  action: 'follow_up' | 'next' | 'repeat'
  say: string
}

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

  const lines = jsonLines(stream, 'Plan')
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
  if (questions.length < QUESTION_COUNT) {
    throw new Error(`The model wrote only ${questions.length} of ${QUESTION_COUNT} questions.`)
  }

  yield { type: 'done', plan: PlanSchema.parse({ ...match, questions }) }
}

// Reads one answer against its question's rubric and says what Medusa does next.
export async function judgeTurn(input: TurnInput): Promise<Judgment> {
  const stream = chat({
    adapter: textAdapter(),
    threadId: crypto.randomUUID(),
    systemPrompts: [TURN_SYSTEM_PROMPT],
    messages: [{ role: 'user', content: turnUserPrompt(input) }],
  })
  let text = ''
  for await (const chunk of stream) {
    if (chunk.type === 'RUN_ERROR') throw new Error(chunk.message)
    if (chunk.type === 'TEXT_MESSAGE_CONTENT') text += chunk.delta ?? ''
  }
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end < start) throw new Error(`The turn came back without JSON: ${text.slice(0, 200)}`)
  const reply = TurnReplySchema.parse(JSON.parse(text.slice(start, end + 1)))

  // The model numbers rubric points from 1; keep only numbers that exist.
  const points = input.question.rubric.length
  const toIndices = (numbers: number[]) => [...new Set(numbers)].filter((n) => n <= points).map((n) => n - 1)
  return { covered: toIndices(reply.covered), missing: toIndices(reply.missing), action: reply.action, say: reply.say }
}

// Writes the feedback report in Spanish and hands over each piece as soon as its
// line is complete. The rules of what goes in the report live in reportFilter.
export async function* streamReport(result: InterviewResult): AsyncGenerator<ReportEvent> {
  const stream = chat({
    adapter: textAdapter(),
    threadId: crypto.randomUUID(),
    systemPrompts: [REPORT_SYSTEM_PROMPT],
    messages: [{ role: 'user', content: reportUserPrompt(result) }],
  })

  const accept = reportFilter(result.questions.length)
  let shown = 0
  for await (const object of jsonLines(stream, 'Report')) {
    const parsed = ReportLineSchema.safeParse(object)
    if (!parsed.success) {
      const problems = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')
      console.warn(`Report: skipped a line that breaks the schema (${problems}):`, JSON.stringify(object).slice(0, 200))
      continue
    }
    const event = accept(parsed.data)
    if (event) {
      shown++
      yield event
    }
  }

  if (shown === 0) throw new Error('The report came back empty.')
  yield { type: 'done' }
}

// Turns a text stream into the JSON objects it contains, one per line,
// each one as soon as its line is complete.
async function* jsonLines(stream: ChatStream, label: string): AsyncGenerator<unknown> {
  let buffer = ''
  for await (const chunk of stream) {
    if (chunk.type === 'RUN_ERROR') throw new Error(chunk.message)
    if (chunk.type !== 'TEXT_MESSAGE_CONTENT') continue
    buffer += chunk.delta ?? ''
    const lines = buffer.split('\n')
    buffer = lines.pop()! // the last piece may still be incomplete
    for (const line of lines) {
      const object = parseLine(line, label)
      if (object !== undefined) yield object
    }
  }
  const last = parseLine(buffer, label)
  if (last !== undefined) yield last
}

// The JSON object of one line, from its first "{" to its last "}", so a prefix the
// model sometimes adds ("1. {…}") does not lose a question. Blank lines and code
// fences are skipped quietly; anything else is logged, to see what the model wrote.
function parseLine(line: string, label: string): unknown {
  const text = line.trim()
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start !== -1 && end > start) {
    try {
      return JSON.parse(text.slice(start, end + 1))
    } catch {
      // Broken JSON: skipped like any other line that is not JSON.
    }
  }
  if (text && !text.startsWith('```')) console.warn(`${label}: skipped a line that is not JSON:`, text.slice(0, 200))
  return undefined
}
