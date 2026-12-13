import { createCsrfMiddleware, createStart } from '@tanstack/react-start'
import { hideInternalErrors } from './server/hide-internal-errors.ts'

// Server functions are plain POST endpoints. Without this check, another site could
// make a visitor's browser call them (sign out, start an interview…). Browsers mark
// every request with Sec-Fetch-Site; only "same-origin" ones (this app's own pages)
// get through, everything else gets 403. Older browsers without that header are
// checked by Origin instead.
const csrf = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === 'serverFn', // pages and assets are not affected
})

// App-wide settings for TanStack Start: every request and every server function runs inside these middlewares.
export const startInstance = createStart(() => ({
  requestMiddleware: [csrf],
  functionMiddleware: [hideInternalErrors],
}))
