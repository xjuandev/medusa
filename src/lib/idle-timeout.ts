// Passes a stream through, but fails it if nothing arrives for `ms`.
//
// Why: when a server function's stream breaks partway (a dropped connection),
// TanStack Start 1.170 logs "Stream processing error" and leaves the stream open
// forever, so a `for await` over it never ends and the screen waits for good.
// The model sends a line every second or two, so a long silence means it broke.

export class StreamStalledError extends Error {
  constructor(ms: number) {
    super(`Nothing arrived for ${ms / 1000} s: the stream was cut.`)
  }
}

export async function* withIdleTimeout<T>(source: AsyncIterable<T>, ms: number): AsyncGenerator<T> {
  const iterator = source[Symbol.asyncIterator]()
  try {
    for (;;) {
      let timer: ReturnType<typeof setTimeout> | undefined
      const stalled = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new StreamStalledError(ms)), ms)
      })
      try {
        const next = await Promise.race([iterator.next(), stalled])
        if (next.done) return
        yield next.value
      } finally {
        clearTimeout(timer)
      }
    }
  } finally {
    // Not awaited: a stalled stream may never answer.
    void iterator.return?.()
  }
}
