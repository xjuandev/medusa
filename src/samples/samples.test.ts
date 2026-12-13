import assert from 'node:assert/strict'
import { test } from 'node:test'
import { INPUT_LIMITS } from '#/server/generate-plan.ts'
import { PlanSchema } from '#/server/interviewer/plan.ts'
import { SAMPLE_CV, SAMPLE_OFFER, SAMPLE_PLAN, isSample } from './index.ts'

// The hand-written plan follows the same rules the AI's plan must follow (plan.ts).

test('the example plan has the shape of a real plan', () => {
  assert.doesNotThrow(() => PlanSchema.parse(SAMPLE_PLAN))
})

test('2 behavioral and 3 technical questions, at least 2 on the gaps', () => {
  const kinds = SAMPLE_PLAN.questions.map((question) => question.kind)
  assert.equal(kinds.filter((kind) => kind === 'behavioral').length, 2)
  assert.equal(kinds.filter((kind) => kind === 'technical').length, 3)
  assert.ok(SAMPLE_PLAN.questions.filter((question) => question.source === 'gap').length >= 2)
})

test('every question can be said aloud: at most 2 sentences and about 35 words', () => {
  for (const { question } of SAMPLE_PLAN.questions) {
    assert.ok(question.split(/\s+/).length <= 35, question)
    assert.ok((question.match(/[.?!](\s|$)/g) ?? []).length <= 2, question)
    assert.doesNotMatch(question, /[()*`]/, question)
  }
})

test('topics are 1 to 3 words', () => {
  for (const { topic } of SAMPLE_PLAN.questions) assert.ok(topic.split(/\s+/).length <= 3, topic)
})

test('the example fits the form limits, and only the untouched example counts', () => {
  assert.ok(SAMPLE_CV.length >= INPUT_LIMITS.cv.min && SAMPLE_CV.length <= INPUT_LIMITS.cv.max)
  assert.ok(SAMPLE_OFFER.length >= INPUT_LIMITS.offer.min && SAMPLE_OFFER.length <= INPUT_LIMITS.offer.max)
  assert.ok(isSample(`  ${SAMPLE_CV}\n`, SAMPLE_OFFER))
  assert.ok(!isSample(SAMPLE_CV.replace('Camilo', 'Carlos'), SAMPLE_OFFER))
  assert.ok(!isSample(SAMPLE_CV, `${SAMPLE_OFFER} Extra.`))
})
