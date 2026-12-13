import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LIMIT_ERROR_PREFIX, limitReason } from './demo-limit.ts'

test('a refusal from the server is recognized by its reason', () => {
  assert.equal(limitReason(new Error(`${LIMIT_ERROR_PREFIX}ip`)), 'ip')
  assert.equal(limitReason(new Error(`${LIMIT_ERROR_PREFIX}pass`)), 'pass')
})

test('any other error is not a limit', () => {
  assert.equal(limitReason(new Error('Server error (ref a1b2c3d4)')), null)
  assert.equal(limitReason(new Error(`${LIMIT_ERROR_PREFIX}something-else`)), null)
  assert.equal(limitReason('Demo limit: ip'), null)
})
