import assert from 'node:assert/strict'
import { test } from 'node:test'
import { EMPTY_REPORT, addToReport } from './report-state.ts'
import type { ReportEvent } from '#/server/interviewer/index.ts'

const build = (events: ReportEvent[]) => events.reduce(addToReport, EMPTY_REPORT)

test('pieces land in their sections, in order', () => {
  const report = build([
    { type: 'summary', text: 'Bien.' },
    { type: 'strength', title: 'A', detail: '…' },
    { type: 'strength', title: 'B', detail: '…' },
    { type: 'improvement', title: 'C', detail: '…', practice: '' },
  ])
  assert.equal(report.summary, 'Bien.')
  assert.deepEqual(report.strengths.map((strength) => strength.title), ['A', 'B'])
  assert.equal(report.improvements.length, 1)
  assert.equal(report.done, false)
})

test('questions go by index and a later one replaces the earlier one', () => {
  const report = build([
    { type: 'question', index: 1, feedback: 'Faltó un ejemplo.', tryThis: '' },
    { type: 'question', index: 1, feedback: 'Faltó un ejemplo.', tryThis: 'One time I…' },
  ])
  assert.equal(report.questions[0], undefined, 'question 1 has not arrived')
  assert.deepEqual(report.questions[1], { feedback: 'Faltó un ejemplo.', tryThis: 'One time I…' })
})

test('done marks the report complete without touching the rest', () => {
  const report = build([{ type: 'summary', text: 'Bien.' }, { type: 'done' }])
  assert.equal(report.done, true)
  assert.equal(report.summary, 'Bien.')
})

test('the empty report is never changed in place', () => {
  build([{ type: 'strength', title: 'A', detail: '…' }])
  assert.equal(EMPTY_REPORT.strengths.length, 0)
})
