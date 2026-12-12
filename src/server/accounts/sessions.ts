import { createHash, randomBytes } from 'node:crypto'
import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DeleteCommand, DynamoDBDocumentClient, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb'
import { AWS_REGION, requiredEnv } from '../env.ts'
import type { CognitoUser } from './cognito.ts'

// Medusa's own sessions. The browser holds only a random token in an HttpOnly
// cookie; the table holds the token's SHA-256 hash, the user and an expiry:
//
//   cookie "medusa_session" = token ──sha256──▶ medusa-sessions: { sessionHash, userId, email, expiresAt }
//
// Storing the hash means that reading the table does not let anyone sign in.
// Signing out deletes the row, so the session ends on the server at once.

export const SESSION_DAYS = 7

const db = DynamoDBDocumentClient.from(new DynamoDBClient({ region: AWS_REGION }))
const table = () => requiredEnv('SESSIONS_TABLE')

export async function createSession(user: CognitoUser): Promise<string> {
  const token = randomBytes(32).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  await db.send(
    new PutCommand({
      TableName: table(),
      Item: {
        sessionHash: hash(token),
        userId: user.userId,
        email: user.email,
        createdAt: now,
        expiresAt: now + SESSION_DAYS * 24 * 60 * 60, // DynamoDB's TTL deletes the row after this
      },
    }),
  )
  return token
}

export async function findSession(token: string): Promise<CognitoUser | null> {
  const { Item } = await db.send(new GetCommand({ TableName: table(), Key: { sessionHash: hash(token) } }))
  // The TTL deletes expired rows within a day or two, not at the second: check the time too.
  if (!Item || Item.expiresAt <= Date.now() / 1000) return null
  return { userId: Item.userId, email: Item.email }
}

export async function deleteSession(token: string) {
  await db.send(new DeleteCommand({ TableName: table(), Key: { sessionHash: hash(token) } }))
}

function hash(token: string) {
  return createHash('sha256').update(token).digest('hex')
}
