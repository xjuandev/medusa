// Step 9.4: does "Prueba decirlo así" (tryThis) invent details the candidate never said?
// Run: npm run check:try-this [runs]   (needs .env; default 4 reports, in parallel)
//
// Reasoning ("I would start with unit tests…") may be written out; the candidate's
// own past may not. For every tryThis it flags:
//   - a past-tense claim ("I created…", "we reduced…") outside [brackets] that the
//     candidate never said;
//   - a number outside the brackets that the candidate never said;
//   - brackets filled in for them ("[reviewed their next 3 PRs]") instead of
//     describing what to put there.
// A flag is a candidate for invention: read it to judge.
import { streamReport } from '#/server/interviewer/index.ts'
import { SAMPLE_INTERVIEW } from './sample-interview.ts'

const runs = Number(process.argv[2] ?? 4)

// What the candidate (or the question) said, per question, lowercased.
const known = SAMPLE_INTERVIEW.questions.map((item) =>
  [
    ...item.exchanges.flatMap((exchange) => [exchange.question, exchange.answer]),
    item.question.goal,
    ...item.question.rubric,
  ]
    .join(' ')
    .toLowerCase(),
)

const PAST_CLAIM =
  /\b(?:I|we|my team|our team)\s+(?:\w+ed|did|made|built|led|taught|saw|wrote|took|got|ran|found|brought|gave|set up|sat|shipped|cut|spent|had)\b/gi
// "noticed" is the template's own opening ("One time I noticed [a problem]"): it claims nothing.
const HARMLESS = /\b(?:noticed|used|worked)\b/i
// A bracket that describes a gap talks to the candidate ("your", "what", "how"…).
const DESCRIBES_A_GAP = /\b(?:your|you|what|how|which|who|when|describe|e\.g\.|like|for example|a |an |the )\b/i

function suspiciousParts(tryThis: string, index: number) {
  const outside = tryThis.replace(/\[[^\]]*\]/g, ' ')
  const claims = (outside.match(PAST_CLAIM) ?? []).filter(
    (claim) => !HARMLESS.test(claim) && !known[index].includes(claim.toLowerCase()),
  )
  const numbers = (outside.match(/\b\d+\b/g) ?? []).filter((number) => !known[index].includes(number))
  const filled = (tryThis.match(/\[[^\]]*\]/g) ?? []).filter(
    (bracket) => /\d/.test(bracket) || !DESCRIBES_A_GAP.test(bracket),
  )
  return [...claims.map((c) => `claims "${c}"`), ...numbers.map((n) => `number ${n}`), ...filled.map((f) => `filled ${f}`)]
}

async function oneReport() {
  const lines: { index: number; tryThis: string }[] = []
  for await (const event of streamReport(SAMPLE_INTERVIEW)) {
    if (event.type === 'question' && event.tryThis) lines.push({ index: event.index, tryThis: event.tryThis })
  }
  return lines
}

const reports = await Promise.all(Array.from({ length: runs }, oneReport))
let total = 0
let flagged = 0
reports.forEach((lines, run) => {
  console.log(`\n── Report ${run + 1}`)
  for (const { index, tryThis } of lines) {
    total++
    const suspicious = [...new Set(suspiciousParts(tryThis, index))]
    if (suspicious.length) flagged++
    console.log(`${suspicious.length ? '⚠️ ' : '✅'} P${index + 1}  ${tryThis}${suspicious.length ? `\n      ${suspicious.join(' · ')}` : ''}`)
  }
})
console.log(`\n${flagged} of ${total} tryThis flagged`)
