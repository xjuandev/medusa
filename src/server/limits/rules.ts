import { createHash } from 'node:crypto'
import type { LimitReason } from '#/lib/demo-limit.ts'

// The demo's limits, as rules with no AWS in them, so they are tested on their own.
// Three layers keep a public demo from spending more than planned:
//
//   1. a pass per interview: a fixed allowance of Bedrock and Polly calls
//   2. interviews per IP per day
//   3. interviews per day for everyone: the real ceiling on the bill
//
// One interview costs at most ~0.10 USD, so the daily total caps the bill at
// INTERVIEWS_PER_DAY × 0.10 USD a day, however many people or bots try.

// What one pass allows. An interview asks 5 questions, each with at most one
// follow-up and one repeat (src/interview/director.ts): 15 judgments at most.
// Reports: the first, one retry if it fails, and React's double run in development.
export const PASS_BUDGET = { plans: 1, judgments: 16, reports: 3, speechChars: 12_000 } as const
export type Spend = keyof typeof PASS_BUDGET

// Long enough to download Whisper, interview and read the report.
export const PASS_HOURS = 2

// Defaults for the demo; each one can be changed with an environment variable.
export function demoLimits(env: Record<string, string | undefined> = process.env) {
  return {
    perIpPerDay: positiveInt(env.INTERVIEWS_PER_IP_PER_DAY, 3),
    perDay: positiveInt(env.INTERVIEWS_PER_DAY, 50),
  }
}

// Why an interview is refused. The browser receives the reason, never the details.
export type { LimitReason }

export class LimitReached extends Error {
  readonly reason: LimitReason
  constructor(reason: LimitReason) {
    super(`Demo limit reached: ${reason}`)
    this.reason = reason
  }
}

// The demo's day runs on Colombia's clock (UTC−5, no daylight saving time),
// so "vuelve mañana" means after midnight where its users live.
const DAY_OFFSET_HOURS = -5

export function demoDay(now: Date): string {
  return new Date(now.getTime() + DAY_OFFSET_HOURS * 3_600_000).toISOString().slice(0, 10)
}

// Who is asking, as the proxies in front of the app saw it.
//
// X-Forwarded-For is "client, proxy1, proxy2": each proxy appends the address it
// received the request from. The browser can send its own header first, so only
// the entries added by our own proxies can be trusted: the client is the one
// `proxyHops` places from the right. CloudFront's own header wins when present.
export function clientIp(request: {
  viewerAddress?: string | null // CloudFront-Viewer-Address: "203.0.113.7:46532"
  forwardedFor?: string | null
  socket?: string
  proxyHops: number
}): string {
  if (request.viewerAddress) {
    const address = request.viewerAddress.slice(0, request.viewerAddress.lastIndexOf(':')) // without the port
    return address.replace(/^\[|\]$/g, '') // IPv6 may come as [2001:db8::1]
  }
  const chain = (request.forwardedFor ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
  const fromProxies = chain[chain.length - 1 - request.proxyHops]
  return fromProxies ?? request.socket ?? 'unknown'
}

// The table keeps a hash, not the address, and deletes it after two days.
export function ipKey(ip: string, day: string) {
  return `ip#${createHash('sha256').update(`${day}|${ip}`).digest('hex').slice(0, 32)}#${day}`
}

function positiveInt(value: string | undefined, fallback: number) {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback
}
