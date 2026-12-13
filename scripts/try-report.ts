// Step 6.1: the report for a realistic interview, printed piece by piece as it arrives.
// Run: npm run try:report   (needs .env, see .env.example)
//
// The answers are mixed on purpose: one strong, one vague, one "I don't know",
// and transcription errors ("London" for Lambda, "Dynamo TV" for DynamoDB)
// that the report must read through without mentioning them.
import { streamReport } from '#/server/interviewer/index.ts'
import { SAMPLE_INTERVIEW } from './sample-interview.ts'

const started = performance.now()
const seconds = () => ((performance.now() - started) / 1000).toFixed(1).padStart(5)
for await (const event of streamReport(SAMPLE_INTERVIEW)) {
  switch (event.type) {
    case 'summary':
      console.log(`${seconds()} s  RESUMEN  ${event.text}`)
      break
    case 'strength':
      console.log(`${seconds()} s  ✅ ${event.title}: ${event.detail}`)
      break
    case 'improvement':
      console.log(`${seconds()} s  🔧 ${event.title}: ${event.detail}\n          practica: ${event.practice}`)
      break
    case 'question':
      console.log(`${seconds()} s  P${event.index + 1}  ${event.feedback}\n          try: ${event.tryThis}`)
      break
    case 'study':
      console.log(`${seconds()} s  📚 P${event.index + 1}  ${event.concepts.join(' · ')}\n          buscar: ${event.query}`)
      break
    case 'done':
      console.log(`${seconds()} s  listo`)
      break
  }
}
