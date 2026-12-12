import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLineReader, parseObject } from './json-lines.ts'

function read(lines: string[]) {
  const skipped: string[] = []
  const reader = createLineReader((text) => skipped.push(text))
  const objects = lines.flatMap((line) => reader.push(line))
  reader.end()
  return { objects, skipped }
}

test('quotes of the candidate inside a text are kept (real line from Haiku)', () => {
  const line =
    '{"type": "improvement", "title": "Testing automatizado", "detail": "Admitiste que tu equipo hace "mostly manual testing" y que "no tienen muchos" unit tests.", "practice": ""}'
  assert.deepEqual(parseObject(line), {
    type: 'improvement',
    title: 'Testing automatizado',
    detail: 'Admitiste que tu equipo hace "mostly manual testing" y que "no tienen muchos" unit tests.',
    practice: '',
  })
})

test('a quote followed by a comma inside the text is not taken for the end of the string', () => {
  const line = '{"type": "summary", "text": "Respondiste "siempre ayudo", "es importante" y nada más."}'
  assert.deepEqual(parseObject(line), {
    type: 'summary',
    text: 'Respondiste "siempre ayudo", "es importante" y nada más.',
  })
})

test('valid JSON with escaped quotes is untouched', () => {
  assert.deepEqual(parseObject('{"text": "Dijiste \\"I don\'t know\\"."}'), { text: 'Dijiste "I don\'t know".' })
})

test('an object split over two lines is joined (real lines from Haiku)', () => {
  const { objects, skipped } = read([
    '{"type": "question", "number": 2, "feedback": "La primera vez respondiste genérico."',
    ', "tryThis": "One time I noticed [a problem nobody owned]."}',
  ])
  assert.deepEqual(objects, [
    {
      type: 'question',
      number: 2,
      feedback: 'La primera vez respondiste genérico.',
      tryThis: 'One time I noticed [a problem nobody owned].',
    },
  ])
  assert.deepEqual(skipped, [])
})

test('a line that never closes is skipped without losing the good line after it', () => {
  const { objects, skipped } = read([
    '{"type": "strength", "title": "Broken',
    'and more text',
    'and more',
    '{"type": "summary", "text": "Bien."}',
  ])
  assert.deepEqual(objects, [{ type: 'summary', text: 'Bien.' }])
  assert.equal(skipped.length, 1)
})

test('blank lines, code fences and a numbered prefix are handled', () => {
  const { objects, skipped } = read(['```json', '', '1. {"type": "summary", "text": "Bien."}', '```'])
  assert.deepEqual(objects, [{ type: 'summary', text: 'Bien.' }])
  assert.deepEqual(skipped, [])
})
