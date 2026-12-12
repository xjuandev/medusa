import assert from 'node:assert/strict'
import { test } from 'node:test'
import { StreamStalledError, withIdleTimeout } from './idle-timeout.ts'

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

test('passes every value of a healthy stream through', async () => {
  async function* healthy() {
    for (const value of [1, 2, 3]) {
      await wait(5)
      yield value
    }
  }
  const values: number[] = []
  for await (const value of withIdleTimeout(healthy(), 100)) values.push(value)
  assert.deepEqual(values, [1, 2, 3])
})

test('fails a stream that goes silent, after what it already sent', async () => {
  async function* stalls() {
    yield 1
    await new Promise(() => {}) // never resolves, like a broken server function stream
  }
  const values: number[] = []
  await assert.rejects(async () => {
    for await (const value of withIdleTimeout(stalls(), 50)) values.push(value)
  }, StreamStalledError)
  assert.deepEqual(values, [1])
})

test('an error from the stream itself still comes through', async () => {
  async function* breaks() {
    yield 1
    throw new Error('boom')
  }
  await assert.rejects(async () => {
    for await (const _ of withIdleTimeout(breaks(), 100));
  }, /boom/)
})
