// The demo's limits against the real DynamoDB table, on made-up days in the year 2000
// so today's real counters are not touched (the TTL deletes those rows).
// Run: npm run try:limits   (needs LIMITS_TABLE in .env, see .env.example)
//
// 1. Per address: the third interview from the same address is refused.
// 2. For everyone: once the day is full, a new address is refused too.
// 3. At the same moment: 6 interviews at once from one address, exactly 2 get in.
// 4. The pass: one plan, 16 judgments, 12,000 characters of voice; an unknown or expired pass gets nothing.
import { LimitReached, openPass, spend } from '#/server/limits/index.ts'

process.env.INTERVIEWS_PER_IP_PER_DAY = '2'
process.env.INTERVIEWS_PER_DAY = '3'

// A different made-up day on every run, so the counters start at zero.
const base = Date.UTC(2000, 0, 1) + Math.floor(Math.random() * 300) * 86_400_000 + 12 * 3_600_000
const day = (offset: number) => new Date(base + offset * 86_400_000 * 400)
const run = `try-${Math.random().toString(36).slice(2, 8)}`

let failures = 0
const check = (label: string, ok: boolean, detail = '') => {
  console.log(`${ok ? '✅' : '❌'} ${label}${detail ? `  (${detail})` : ''}`)
  if (!ok) failures++
}
const refusal = async (work: () => Promise<unknown>) => {
  try {
    await work()
    return 'allowed'
  } catch (error) {
    if (error instanceof LimitReached) return error.reason
    throw error
  }
}

// 1 and 2: per address and for everyone, on the same day.
const first = day(0)
const started = performance.now()
const pass = await openPass(`${run}-a`, first)
check('an interview opens a pass', pass.length >= 43, `${Math.round(performance.now() - started)} ms`)
await openPass(`${run}-a`, first)
check('the third from the same address is refused', (await refusal(() => openPass(`${run}-a`, first))) === 'ip')
await openPass(`${run}-b`, first)
check('a full day refuses a new address too', (await refusal(() => openPass(`${run}-c`, first))) === 'global')

// 3: at the same moment.
const second = day(1)
const results = await Promise.all(Array.from({ length: 6 }, () => refusal(() => openPass(`${run}-d`, second))))
check(
  'six at once from one address: exactly two get in',
  results.filter((result) => result === 'allowed').length === 2,
  results.join(', '),
)

// 4: what one pass allows.
check('the first plan is allowed', (await refusal(() => spend(pass, 'plans', 1, first))) === 'allowed')
check('a second plan is refused', (await refusal(() => spend(pass, 'plans', 1, first))) === 'pass')
for (let n = 0; n < 16; n++) await spend(pass, 'judgments', 1, first)
check('judgment 17 is refused', (await refusal(() => spend(pass, 'judgments', 1, first))) === 'pass')
await spend(pass, 'speechChars', 11_500, first)
check('voice beyond 12,000 characters is refused', (await refusal(() => spend(pass, 'speechChars', 600, first))) === 'pass')
check('voice up to 12,000 characters is allowed', (await refusal(() => spend(pass, 'speechChars', 500, first))) === 'allowed')
check('a made-up pass is refused', (await refusal(() => spend('made-up-pass', 'reports', 1, first))) === 'pass')
check('no pass at all is refused', (await refusal(() => spend(undefined, 'reports', 1, first))) === 'pass')
const later = new Date(first.getTime() + 3 * 3_600_000)
check('an expired pass is refused', (await refusal(() => spend(pass, 'reports', 1, later))) === 'pass')

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed')
process.exitCode = failures ? 1 : 0
