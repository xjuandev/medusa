import type { ReportEvent, Resource } from '#/server/interviewer/index.ts'

// The report as the screen sees it while it is being written: each event from
// the server adds one piece. A pure function, so it is tested without a browser.

export type Report = {
  summary: string
  strengths: { title: string; detail: string }[]
  improvements: { title: string; detail: string; practice: string }[]
  // By question index; undefined while that question's feedback has not arrived.
  questions: ({ feedback: string; tryThis: string } | undefined)[]
  resources: { resource: Resource; why: string }[]
  done: boolean
}

export const EMPTY_REPORT: Report = { summary: '', strengths: [], improvements: [], questions: [], resources: [], done: false }

export function addToReport(report: Report, event: ReportEvent): Report {
  switch (event.type) {
    case 'summary':
      return { ...report, summary: event.text }
    case 'strength':
      return { ...report, strengths: [...report.strengths, { title: event.title, detail: event.detail }] }
    case 'improvement':
      return {
        ...report,
        improvements: [...report.improvements, { title: event.title, detail: event.detail, practice: event.practice }],
      }
    case 'question': {
      // A question can arrive again, more complete: it replaces the earlier one.
      const questions = [...report.questions]
      questions[event.index] = { feedback: event.feedback, tryThis: event.tryThis }
      return { ...report, questions }
    }
    case 'resource':
      return { ...report, resources: [...report.resources, { resource: event.resource, why: event.why }] }
    case 'done':
      return { ...report, done: true }
  }
}
