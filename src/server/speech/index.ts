import { PollyClient, SynthesizeSpeechCommand } from '@aws-sdk/client-polly'

// Medusa's voice: Amazon Polly turns a question into an mp3.
//
// Why the standard engine: in this AWS account the organization only allows Polly
// in us-east-2, and that Region has no neural or generative voices
// (docs/bitacora.md § 7). Region and voice are not secrets and do not change
// between environments, so they live here and not in environment variables.
// Credentials: the SDK's default chain, as with Bedrock (aws login locally,
// the environment's IAM role on Amplify).
const REGION = 'us-east-2'
const VOICE = 'Joanna'

// A little slower than normal: the candidate listens in a second language.
const SPEAKING_RATE = '90%'

const polly = new PollyClient({ region: REGION })

export async function synthesize(text: string): Promise<Uint8Array> {
  const response = await polly.send(
    new SynthesizeSpeechCommand({
      Engine: 'standard',
      VoiceId: VOICE,
      OutputFormat: 'mp3',
      TextType: 'ssml',
      Text: `<speak><prosody rate="${SPEAKING_RATE}">${escapeXml(text)}</prosody></speak>`,
    }),
  )
  if (!response.AudioStream) throw new Error('Polly returned no audio.')
  return response.AudioStream.transformToByteArray()
}

// The text goes inside SSML (XML), so characters like & or < must be escaped.
function escapeXml(text: string) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;')
}
