import { createServerFn } from '@tanstack/react-start'
import { setCookie } from '@tanstack/react-start/server'
import { LimitReached, openPass } from './limits/index.ts'
import type { LimitReason } from './limits/index.ts'
import { PASS_COOKIE, requestIp } from './limits/current-pass.ts'
import { PASS_HOURS } from './limits/rules.ts'

// The browser's door to a new interview. Before the plan (and before repeating
// the same questions), the browser asks for a pass:
//
//   startInterview ──▶ today's places for everyone and for this address
//        │                 full ──▶ { ok: false, reason: 'global' | 'ip' }
//        ▼
//   cookie medusa_pass ──▶ generatePlan, judgeAnswer, speak, generateReport
//                          each takes from the pass's allowance
//
// No account is needed: the demo stays open, and the bill stays capped.

export type StartResult = { ok: true } | { ok: false; reason: Exclude<LimitReason, 'pass'> }

export const startInterview = createServerFn({ method: 'POST' }).handler(async (): Promise<StartResult> => {
  try {
    const pass = await openPass(requestIp())
    setCookie(PASS_COOKIE, pass, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: PASS_HOURS * 60 * 60,
    })
    return { ok: true }
  } catch (error) {
    if (error instanceof LimitReached && error.reason !== 'pass') return { ok: false, reason: error.reason }
    throw error
  }
})
