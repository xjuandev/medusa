import assert from 'node:assert/strict'
import { test } from 'node:test'
import { reportFilter } from './report.ts'
import type { ReportLine } from './report.ts'

const question = (number: number, feedback: string, tryThis: string): ReportLine => ({ type: 'question', number, feedback, tryThis })

test('keeps one summary and at most 3 strengths', () => {
  const accept = reportFilter(5)
  assert.ok(accept({ type: 'summary', text: 'Bien.' }))
  assert.equal(accept({ type: 'summary', text: 'Otra vez.' }), undefined)
  const strengths = [1, 2, 3, 4].map((n) => accept({ type: 'strength', title: `F${n}`, detail: '…' }))
  assert.deepEqual(strengths.map(Boolean), [true, true, true, false])
})

test('a question split over two lines arrives once complete', () => {
  const accept = reportFilter(5)
  assert.deepEqual(accept(question(2, 'Faltó un ejemplo.', '')), { type: 'question', index: 1, feedback: 'Faltó un ejemplo.', tryThis: '' })
  assert.deepEqual(accept(question(2, '', 'One time I [did X].')), {
    type: 'question',
    index: 1,
    feedback: 'Faltó un ejemplo.',
    tryThis: 'One time I [did X].',
  })
  assert.equal(accept(question(2, 'Otro texto.', 'Another.')), undefined, 'a third line changes nothing')
})

test('tryThis before its feedback is kept until the feedback arrives', () => {
  const accept = reportFilter(5)
  assert.equal(accept(question(1, '', 'Try this.')), undefined)
  assert.deepEqual(accept(question(1, 'Bien.', '')), { type: 'question', index: 0, feedback: 'Bien.', tryThis: 'Try this.' })
})

test('drops questions that were not asked', () => {
  const accept = reportFilter(3)
  assert.equal(accept(question(4, 'No existe.', '')), undefined)
})

test('one study line per question asked, with at most 3 concepts', () => {
  const accept = reportFilter(2)
  const study = (number: number, concepts: string[], query: string): ReportLine => ({ type: 'study', number, concepts, query })
  assert.deepEqual(accept(study(1, [' Método STAR ', '', 'Resultados con números', 'Uno', 'Dos'], ' método STAR entrevista ')), {
    type: 'study',
    index: 0,
    concepts: ['Método STAR', 'Resultados con números', 'Uno'],
    query: 'método STAR entrevista',
  })
  assert.equal(accept(study(1, ['Otro'], 'otra búsqueda')), undefined, 'a second line for the same question')
  assert.equal(accept(study(3, ['DynamoDB'], 'dynamodb')), undefined, 'a question that was not asked')
  assert.equal(accept(study(2, [], 'sin conceptos')), undefined, 'nothing to study')
  assert.equal(accept(study(2, ['Colas SQS'], '  ')), undefined, 'no search')
})
