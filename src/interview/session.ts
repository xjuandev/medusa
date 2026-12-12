import { PlanSchema } from '#/server/interviewer/plan.ts'
import { InterviewResultSchema } from '#/server/interviewer/report.ts'
import type { InterviewResult, Plan } from '#/server/interviewer/index.ts'
import type { Report } from '#/report/report-state.ts'

// Hands the interview from one page to the next, in this browser tab only:
//   home ──plan──▶ /interview ──result──▶ /report ──report──▶ itself, after a reload
//     ▲ CV and offer, to prepare another interview                │
//     └────────────────────────────────────────────────────────────┘
// sessionStorage survives a reload and disappears when the tab closes,
// so nothing about the candidate stays behind.

export type { InterviewResult, QuestionResult } from '#/server/interviewer/index.ts'

const INPUTS_KEY = 'medusa.inputs'
const PLAN_KEY = 'medusa.plan'
const RESULT_KEY = 'medusa.result'
const REPORT_KEY = 'medusa.report'

export type Inputs = { cv: string; offer: string }

// What the candidate pasted, so "Preparar otra entrevista" does not ask for it again.
export function saveInputs(inputs: Inputs) {
  sessionStorage.setItem(INPUTS_KEY, JSON.stringify(inputs))
}

export function loadInputs(): Inputs | null {
  const inputs = readJson(INPUTS_KEY) as Partial<Inputs> | null
  return typeof inputs?.cv === 'string' && typeof inputs.offer === 'string' ? { cv: inputs.cv, offer: inputs.offer } : null
}

// A new plan starts a new interview: whatever came after the old one goes.
export function savePlan(plan: Plan) {
  sessionStorage.setItem(PLAN_KEY, JSON.stringify(plan))
  sessionStorage.removeItem(RESULT_KEY)
  sessionStorage.removeItem(REPORT_KEY)
}

export function loadPlan(): Plan | null {
  const parsed = PlanSchema.safeParse(readJson(PLAN_KEY))
  return parsed.success ? parsed.data : null
}

export function saveResult(result: InterviewResult) {
  sessionStorage.setItem(RESULT_KEY, JSON.stringify(result))
  sessionStorage.removeItem(REPORT_KEY)
}

export function loadResult(): InterviewResult | null {
  const parsed = InterviewResultSchema.safeParse(readJson(RESULT_KEY))
  return parsed.success ? parsed.data : null
}

// Only a finished report is kept, so a reload shows it instead of paying Bedrock again.
export function saveReport(report: Report) {
  if (report.done) sessionStorage.setItem(REPORT_KEY, JSON.stringify(report))
}

export function loadReport(): Report | null {
  const report = readJson(REPORT_KEY) as Report | null
  const looksRight = report?.done === true && Array.isArray(report.questions) && Array.isArray(report.resources)
  return looksRight ? report : null
}

function readJson(key: string): unknown {
  try {
    return JSON.parse(sessionStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
