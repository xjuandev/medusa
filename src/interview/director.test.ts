import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Judgment } from '#/server/interviewer/index.ts'
import { FOLLOW_UPS_UNTIL_MS, UNHEARD, allowedActions, askAgain, decide } from './director.ts'
import type { Turn } from './director.ts'

const LONG_ANSWER = 'I would design the table around the access patterns and keep the queries simple for Lambda.'

const turn = (overrides: Partial<Turn> = {}): Turn => ({
  questionIndex: 1,
  questionCount: 5,
  followUpUsed: false,
  repeatUsed: false,
  isFollowUp: false,
  answer: LONG_ANSWER,
  elapsedMs: 60_000,
  ...overrides,
})

const judged = (action: Judgment['action'], say = 'Model says this.'): Judgment => ({
  covered: [],
  missing: [0],
  action,
  say,
})

test('a follow-up the model asks for is kept', () => {
  assert.deepEqual(decide(turn(), judged('follow_up', 'Why?')), { next: 'follow_up', say: 'Why?' })
})

test('at most one follow-up per question', () => {
  const decision = decide(turn({ followUpUsed: true }), judged('follow_up', 'Why?'))
  assert.deepEqual(decision, { next: 'question', index: 2, say: 'Thank you.' })
})

test('the answer to a follow-up never gets another follow-up', () => {
  assert.equal(allowedActions(turn({ isFollowUp: true })).followUpAllowed, false)
  assert.equal(decide(turn({ isFollowUp: true }), judged('follow_up')).next, 'question')
})

test('a short answer moves on with encouragement instead of a follow-up', () => {
  const decision = decide(turn({ answer: "I don't know." }), judged('follow_up', 'Why?'))
  assert.deepEqual(decision, { next: 'question', index: 2, say: "No worries, let's keep going." })
})

test('a short request to repeat is still repeated', () => {
  const decision = decide(turn({ answer: 'Can you repeat that?' }), judged('repeat', 'Simpler question?'))
  assert.deepEqual(decision, { next: 'repeat', say: 'Simpler question?' })
})

test('a long off-topic answer is not "repeated": the rephrasing becomes the follow-up', () => {
  const decision = decide(turn(), judged('repeat', 'Let me rephrase that.'))
  assert.deepEqual(decision, { next: 'follow_up', say: 'Let me rephrase that.' })
})

test('a long off-topic answer with the follow-up used up moves on', () => {
  const decision = decide(turn({ followUpUsed: true }), judged('repeat', 'Let me rephrase that.'))
  assert.deepEqual(decision, { next: 'question', index: 2, say: 'Thank you.' })
})

test('at most one repeat per question', () => {
  const again = turn({ repeatUsed: true, answer: 'Sorry, can you repeat that again?' })
  assert.equal(decide(again, judged('repeat')).next, 'question')
})

test("the model's own acknowledgment is kept when it moves on", () => {
  assert.deepEqual(decide(turn(), judged('next', 'Thanks, that is clear.')), {
    next: 'question',
    index: 2,
    say: 'Thanks, that is clear.',
  })
})

test('after the last question comes the closing', () => {
  assert.equal(decide(turn({ questionIndex: 4 }), judged('next')).next, 'close')
})

test('after 12 minutes: no more follow-ups, but every question is still asked', () => {
  const late = turn({ elapsedMs: FOLLOW_UPS_UNTIL_MS, questionIndex: 1 })
  assert.equal(allowedActions(late).followUpAllowed, false)
  assert.equal(allowedActions(late).repeatAllowed, false)
  assert.deepEqual(decide(late, judged('follow_up')), { next: 'question', index: 2, say: 'Thank you.' })
  // Even very late, the last question is followed by the closing, not before.
  const veryLate = turn({ elapsedMs: 30 * 60_000, questionIndex: 3 })
  assert.equal(decide(veryLate, judged('next')).next, 'question')
  assert.equal(decide({ ...veryLate, questionIndex: 4 }, judged('next')).next, 'close')
})

test('an answer nobody heard gets the same question again, never the next', () => {
  assert.deepEqual(askAgain(2, 'How would you model orders in DynamoDB?'), [
    UNHEARD,
    'How would you model orders in DynamoDB?',
  ])
  // The warm-up is not repeated whole: only its request.
  assert.deepEqual(askAgain(-1, 'Hi, I am Medusa… To start, tell me a little about yourself.'), [
    UNHEARD,
    'Tell me a little about yourself.',
  ])
})
