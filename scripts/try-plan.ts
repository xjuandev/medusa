// Step 3.2: write an interview plan for the sample CV and job offer.
// Run: npm run try:plan   (needs .env, see .env.example)
import { streamPlan } from '#/server/interviewer/index.ts'
import { SAMPLE_CV, SAMPLE_OFFER } from '#/samples/index.ts'

const started = Date.now()
const seconds = () => ((Date.now() - started) / 1000).toFixed(1).padStart(5) + 's'

for await (const event of streamPlan(SAMPLE_CV, SAMPLE_OFFER)) {
  if (event.type === 'question') {
    const { topic, kind, source, question } = event.question
    console.log(`${seconds()}  ${event.index + 1}/5  ${topic} (${kind}, ${source})`)
    console.log(`         "${question}"`)
  } else {
    console.log(`${seconds()}  done\n`)
    console.log(JSON.stringify(event.plan, null, 2))
  }
}
