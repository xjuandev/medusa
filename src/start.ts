import { createStart } from '@tanstack/react-start'
import { hideInternalErrors } from './server/hide-internal-errors.ts'

// App-wide settings for TanStack Start: every server function runs inside these middlewares.
export const startInstance = createStart(() => ({
  functionMiddleware: [hideInternalErrors],
}))
