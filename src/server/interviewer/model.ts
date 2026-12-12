import * as BedrockRuntime from '@aws-sdk/client-bedrock-runtime'
import { BEDROCK_CONVERSE_MODELS, BedrockConverseTextAdapter } from '@tanstack/ai-bedrock'
import type { BedrockConverseModels } from '@tanstack/ai-bedrock'

// Which LLM Medusa talks to. Changing the model (or, later, the provider
// for BYOK) happens here and nowhere else.
//
// The model and its Region come from two environment variables:
// - on Amplify, the Bedrock integration (medusa-haiku) passes them;
// - on your machine, copy .env.example to .env.
// Neither is a secret.
//
// No API keys either: requests are signed with SigV4. On your machine the AWS SDK
// reads the temporary credentials from `aws login`; on Amplify, the environment's
// IAM role, scoped down to the connected integrations.

export function textAdapter() {
  const region = requiredEnv('BEDROCK_REGION')
  const modelId = requiredEnv('BEDROCK_MODEL_ID')
  if (!isConverseModel(modelId)) {
    throw new Error(`BEDROCK_MODEL_ID "${modelId}" is not a model TanStack AI can call through Bedrock Converse.`)
  }
  return new BundledSdkAdapter({ region }, modelId)
}

// TanStack AI's Bedrock adapter loads the AWS SDK with import(variable), so the
// build cannot see it and the server on Amplify fails with "could not load
// @aws-sdk/client-bedrock-runtime". This subclass hands the adapter the SDK
// imported above, which the build bundles like any other library.
class BundledSdkAdapter<TModel extends BedrockConverseModels> extends BedrockConverseTextAdapter<TModel> {
  protected override importBedrockRuntime() {
    return Promise.resolve(BedrockRuntime)
  }

  // Just the Region: the SDK then uses its default credential chain
  // (`aws login` on your machine, the IAM role on Amplify).
  protected override buildClientConfig(_auth: unknown, region: string) {
    return { region }
  }
}

function requiredEnv(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`Missing ${name}. On your machine, copy .env.example to .env.`)
  return value
}

function isConverseModel(id: string): id is BedrockConverseModels {
  return (BEDROCK_CONVERSE_MODELS as readonly string[]).includes(id)
}
