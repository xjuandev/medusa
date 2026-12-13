import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hideInternalErrors } from './hide-internal-errors.ts'
import { LimitReached } from './limits/rules.ts'
import { limitReason } from '#/lib/demo-limit.ts'

const SECRET = 'User: arn:aws:sts::123456789012:assumed-role/SomeRole is not authorized'
const middleware = hideInternalErrors.options.server as (ctx: { next: () => Promise<unknown> }) => Promise<unknown>

// The middleware logs the real error; keep the test output clean.
console.error = () => {}

test('an error from a server function reaches the browser without its details', async () => {
  await assert.rejects(
    middleware({ next: () => Promise.reject(new Error(SECRET)) }),
    (error: Error) => /^Server error \(ref [0-9a-f]{8}\)$/.test(error.message),
  )
})

test('a stream that fails halfway keeps what it sent and hides the details', async () => {
  async function* failsHalfway() {
    yield 'first'
    throw new Error(SECRET)
  }
  const output = (await middleware({ next: async () => ({ result: failsHalfway() }) })) as {
    result: AsyncIterable<string>
  }
  const received: string[] = []
  await assert.rejects(
    (async () => {
      for await (const item of output.result) received.push(item)
    })(),
    (error: Error) => !error.message.includes('arn:') && error.message.startsWith('Server error'),
  )
  assert.deepEqual(received, ['first'])
})

test('a normal result passes through untouched', async () => {
  const output = await middleware({ next: async () => ({ result: { ok: true } }) })
  assert.deepEqual(output, { result: { ok: true } })
})

test("a demo limit reaches the browser with its reason, so the screen can explain it", async () => {
  await assert.rejects(middleware({ next: () => Promise.reject(new LimitReached('global')) }), (error: Error) => {
    return limitReason(error) === 'global'
  })
})
