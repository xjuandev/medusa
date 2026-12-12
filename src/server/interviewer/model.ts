import { bedrockText } from '@tanstack/ai-bedrock'

// Which LLM Medusa talks to. Changing the model (or, later, the provider
// for BYOK) happens here and nowhere else.

const REGION = 'us-east-2'

// Claude Haiku 4.5 through a US cross-region inference profile.
const MODEL_ID = 'us.anthropic.claude-haiku-4-5-20251001-v1:0'

// SigV4: on your machine the AWS SDK reads the credentials from `aws login`;
// on Amplify it uses the IAM role of the compute. No API keys in the code.
export function textAdapter() {
  return bedrockText(MODEL_ID, { auth: 'sigv4', region: REGION })
}
