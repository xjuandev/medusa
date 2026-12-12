import { PlanSchema } from '#/server/interviewer/plan.ts'
import type { Exchange, Plan, Question } from '#/server/interviewer/index.ts'

// Hands the interview from one page to the next, in this browser tab only:
//   home ──plan──▶ /interview ──result──▶ the report (step 6)
// sessionStorage survives a reload and disappears when the tab closes,
// so nothing about the candidate stays behind.

export type QuestionResult = {
  question: Question
  exchanges: Exchange[] // the question and its answer, then the follow-up and its answer
  covered: number[] // indices into question.rubric
  missing: number[]
}

export type InterviewResult = {
  plan: Plan
  warmUp: string // the answer to "tell me a little about yourself"
  questions: QuestionResult[]
  durationMs: number
}

const PLAN_KEY = 'medusa.plan'
const RESULT_KEY = 'medusa.result'

export function savePlan(plan: Plan) {
  sessionStorage.setItem(PLAN_KEY, JSON.stringify(plan))
  sessionStorage.removeItem(RESULT_KEY)
}

export function loadPlan(): Plan | null {
  const parsed = PlanSchema.safeParse(readJson(PLAN_KEY))
  return parsed.success ? parsed.data : null
}

export function saveResult(result: InterviewResult) {
  sessionStorage.setItem(RESULT_KEY, JSON.stringify(result))
}

export function loadResult(): InterviewResult | null {
  return (readJson(RESULT_KEY) as InterviewResult | null) ?? null
}

function readJson(key: string): unknown {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
