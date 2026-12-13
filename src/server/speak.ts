import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { spendFromPass } from './limits/current-pass.ts'
import { synthesize } from './speech/index.ts'

// The browser's door to Medusa's voice. Returns the mp3 as base64, because a
// server function answers with JSON. A question is at most ~35 words; the limit
// keeps a guest from spending Polly credits on long texts, and the pass caps
// the characters of a whole interview.
const SpeakInput = z.object({
  text: z.string().trim().min(1).max(600),
})

export const speak = createServerFn({ method: 'POST' })
  .validator(SpeakInput)
  .handler(async ({ data }) => {
    await spendFromPass('speechChars', data.text.length)
    const mp3 = await synthesize(data.text)
    return { mp3Base64: Buffer.from(mp3).toString('base64') }
  })
