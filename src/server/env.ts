// Settings that change between environments come from environment variables:
// on Amplify, `aws amplifygen3 var` and the integrations set them; on your
// machine, .env (copy .env.example). None of them is a secret.
export function requiredEnv(name: string) {
  const value = process.env[name]
  if (!value) throw new Error(`Missing ${name}. On your machine, copy .env.example to .env.`)
  return value
}

// Every AWS service Medusa uses lives here: the organization allows only this
// Region for Polly, and keeping everything together keeps latency low.
export const AWS_REGION = 'us-east-2'
