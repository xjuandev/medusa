import { createMiddleware } from '@tanstack/react-start'

// Runs around every server function (registered in src/start.ts).
//
// A server error can carry internals: an AWS error names the role and the account
// ("User: arn:aws:sts::…:assumed-role/…"), a missing setting names the variable.
// The full error stays in the server log; the browser gets a generic one with a
// short reference to find it there.
//
//   server function ──throws──▶ log { ref, error } ──▶ browser: "Server error (ref a1b2c3d4)"
//
// Streams need their own guard: they fail after the function has returned, while
// the browser is already reading them.
export const hideInternalErrors = createMiddleware({ type: 'function' }).server(async ({ next }) => {
  try {
    const output = await next()
    // The result is there at runtime (createServerFn.js), but its type does not show it.
    const { result } = output as { result?: unknown }
    return isAsyncIterable(result) ? { ...output, result: guardStream(result) } : output
  } catch (error) {
    throw publicError(error)
  }
})

async function* guardStream<T>(stream: AsyncIterable<T>) {
  try {
    yield* stream
  } catch (error) {
    throw publicError(error)
  }
}

function publicError(error: unknown) {
  const ref = crypto.randomUUID().slice(0, 8)
  console.error(`Server error (ref ${ref})`, error)
  return new Error(`Server error (ref ${ref})`)
}

function isAsyncIterable(value: unknown): value is AsyncIterable<unknown> {
  return typeof value === 'object' && value !== null && Symbol.asyncIterator in value
}
