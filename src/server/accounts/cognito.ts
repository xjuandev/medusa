import {
  CognitoIdentityProviderClient,
  ConfirmSignUpCommand,
  GetUserCommand,
  InitiateAuthCommand,
  ResendConfirmationCodeCommand,
  SignUpCommand,
} from '@aws-sdk/client-cognito-identity-provider'
import { AWS_REGION, requiredEnv } from '../env.ts'

// Amazon Cognito keeps the accounts: email, password (hashed by Cognito, never
// by us) and whether the email is verified. Medusa only asks it two questions:
// "create this account" and "are these credentials right, and whose are they?".
// Cognito's tokens are used once, to learn who the user is, and then dropped:
// the session is Medusa's own (sessions.ts).
//
// These are Cognito's public APIs: they need the app client ID, not IAM
// permissions, so the server's role has none for Cognito.

const cognito = new CognitoIdentityProviderClient({ region: AWS_REGION })
const clientId = () => requiredEnv('COGNITO_CLIENT_ID')

export type CognitoUser = { userId: string; email: string }

// Why an account action failed, in words the screen can turn into Spanish.
export type AccountError =
  | 'email_taken'
  | 'weak_password'
  | 'invalid_email'
  | 'wrong_credentials'
  | 'not_confirmed'
  | 'wrong_code'
  | 'expired_code'
  | 'too_many_attempts'

export class AccountFailure extends Error {
  readonly reason: AccountError
  constructor(reason: AccountError) {
    super(reason)
    this.reason = reason
  }
}

// Creates the account; Cognito emails a 6-digit code to verify the address.
export async function signUp(email: string, password: string) {
  await call(() =>
    cognito.send(
      new SignUpCommand({
        ClientId: clientId(),
        Username: email,
        Password: password,
        UserAttributes: [{ Name: 'email', Value: email }],
      }),
    ),
  )
}

export async function confirmSignUp(email: string, code: string) {
  await call(() => cognito.send(new ConfirmSignUpCommand({ ClientId: clientId(), Username: email, ConfirmationCode: code })))
}

export async function resendCode(email: string) {
  await call(() => cognito.send(new ResendConfirmationCodeCommand({ ClientId: clientId(), Username: email })))
}

// Checks the credentials and says whose they are.
export async function checkCredentials(email: string, password: string): Promise<CognitoUser> {
  const auth = await call(() =>
    cognito.send(
      new InitiateAuthCommand({
        ClientId: clientId(),
        AuthFlow: 'USER_PASSWORD_AUTH',
        AuthParameters: { USERNAME: email, PASSWORD: password },
      }),
    ),
  )
  const accessToken = auth.AuthenticationResult?.AccessToken
  if (!accessToken) throw new Error(`Cognito asked for a challenge Medusa does not use: ${auth.ChallengeName}`)

  // GetUser answers with the user's attributes; "sub" is their permanent ID.
  const user = await call(() => cognito.send(new GetUserCommand({ AccessToken: accessToken })))
  const attribute = (name: string) => user.UserAttributes?.find((item) => item.Name === name)?.Value
  const userId = attribute('sub')
  if (!userId) throw new Error('Cognito returned a user without "sub".')
  return { userId, email: attribute('email') ?? email }
}

// Cognito's errors, by name, to the reasons the screen explains.
const REASONS: Record<string, AccountError> = {
  UsernameExistsException: 'email_taken',
  InvalidPasswordException: 'weak_password',
  InvalidParameterException: 'invalid_email',
  NotAuthorizedException: 'wrong_credentials',
  UserNotFoundException: 'wrong_credentials',
  UserNotConfirmedException: 'not_confirmed',
  CodeMismatchException: 'wrong_code',
  ExpiredCodeException: 'expired_code',
  TooManyRequestsException: 'too_many_attempts',
  TooManyFailedAttemptsException: 'too_many_attempts',
  LimitExceededException: 'too_many_attempts',
}

async function call<T>(request: () => Promise<T>): Promise<T> {
  try {
    return await request()
  } catch (error) {
    const reason = REASONS[(error as Error).name]
    if (reason) throw new AccountFailure(reason)
    throw error
  }
}
