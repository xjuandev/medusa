import assert from 'node:assert/strict'
import { test } from 'node:test'
import { judgeLevels } from './mic-check.ts'

// Five seconds of levels: mostly speech, with pauses between words.
const speaking = (speechDb: number) => Array.from({ length: 60 }, (_, i) => (i % 4 === 0 ? -58 : speechDb))

test('normal speech is ok', () => {
  assert.equal(judgeLevels(speaking(-22)), 'ok')
})

test('speech that reaches us faintly is quiet', () => {
  assert.equal(judgeLevels(speaking(-40)), 'quiet')
})

test('only background noise is silent', () => {
  assert.equal(judgeLevels(speaking(-57)), 'silent')
})

test('one bump on the desk does not make silence look ok', () => {
  const levels = speaking(-57)
  levels[10] = -5
  assert.equal(judgeLevels(levels), 'silent')
})

test('no levels at all is silent', () => {
  assert.equal(judgeLevels([]), 'silent')
})
