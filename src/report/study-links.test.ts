import assert from 'node:assert/strict'
import { test } from 'node:test'
import { studyLinks } from './study-links.ts'

test('the search words go into the links, encoded', () => {
  const [youtube, google] = studyLinks(' patrones de acceso DynamoDB ')
  assert.equal(youtube.url, 'https://www.youtube.com/results?search_query=patrones%20de%20acceso%20DynamoDB')
  assert.equal(google.url, 'https://www.google.com/search?q=patrones%20de%20acceso%20DynamoDB')
})

test('words that look like a link or a parameter stay search words', () => {
  const [, google] = studyLinks('a&b=c https://evil.example/#x')
  assert.equal(new URL(google.url).host, 'www.google.com')
  assert.equal(new URL(google.url).searchParams.get('q'), 'a&b=c https://evil.example/#x')
})
