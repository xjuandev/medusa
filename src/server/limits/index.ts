import { createHash, randomBytes } from 'node:crypto'
import { ConditionalCheckFailedException, DynamoDBClient, TransactionCanceledException } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient, TransactWriteCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb'
import { AWS_REGION, requiredEnv } from '../env.ts'
import { LimitReached, PASS_BUDGET, PASS_HOURS, demoDay, demoLimits, ipKey } from './rules.ts'
import type { LimitReason, Spend } from './rules.ts'

// The demo's limits in DynamoDB, one table with three kinds of rows:
//
//   medusa-limits: { id: "day#2026-12-13",            interviews, expiresAt }   everyone, today
//                  { id: "ip#<hash>#2026-12-13",      interviews, expiresAt }   one address, today
//                  { id: "pass#<sha256 of the pass>", plans, judgments, reports, speechChars, expiresAt }
//
// Every count changes with a conditional write, so two requests at the same
// moment cannot both take the last place. DynamoDB's TTL deletes old rows.

export { LimitReached, demoLimits }
export type { LimitReason, Spend }

const db = DynamoDBDocumentClient.from(new DynamoDBClient({ region: AWS_REGION }))
const table = () => requiredEnv('LIMITS_TABLE')

const COUNTERS_KEPT_SECONDS = 2 * 24 * 60 * 60
const OPEN_ATTEMPTS = 4

// Takes one interview from today's places, for everyone and for this address,
// and returns a new pass. All or nothing: if either is full, nothing is counted.
export async function openPass(ip: string, now = new Date()): Promise<string> {
  const day = demoDay(now)
  const seconds = Math.floor(now.getTime() / 1000)
  const limits = demoLimits()
  const pass = randomBytes(32).toString('base64url')
  const countOne = (id: string, max: number) => ({
    Update: {
      TableName: table(),
      Key: { id },
      UpdateExpression: 'ADD interviews :one SET expiresAt = if_not_exists(expiresAt, :expiresAt)',
      ConditionExpression: 'attribute_not_exists(interviews) OR interviews < :max',
      ExpressionAttributeValues: { ':one': 1, ':max': max, ':expiresAt': seconds + COUNTERS_KEPT_SECONDS },
    },
  })

  // Two people starting at the same moment touch the same "today" row: DynamoDB then
  // cancels one transaction with a conflict, which is worth a quick retry.
  for (let attempt = 1; ; attempt++) {
    try {
      return await tryOpen()
    } catch (error) {
      const conflict =
        error instanceof TransactionCanceledException &&
        (error.CancellationReasons ?? []).some((reason) => reason.Code === 'TransactionConflict')
      if (!conflict || attempt === OPEN_ATTEMPTS) throw error
      await new Promise((resolve) => setTimeout(resolve, 50 * attempt + Math.random() * 100))
    }
  }

  async function tryOpen() {
    try {
      await db.send(
        new TransactWriteCommand({
          TransactItems: [
            countOne(`day#${day}`, limits.perDay),
            countOne(ipKey(ip, day), limits.perIpPerDay),
            {
              Put: {
                TableName: table(),
                Item: {
                  id: passKey(pass),
                  plans: 0,
                  judgments: 0,
                  reports: 0,
                  speechChars: 0,
                  expiresAt: seconds + PASS_HOURS * 60 * 60,
                },
                ConditionExpression: 'attribute_not_exists(id)',
              },
            },
          ],
        }),
      )
    } catch (error) {
      // The reasons come in the same order as the writes: today, this address, the pass.
      if (error instanceof TransactionCanceledException) {
        const [everyone, address] = (error.CancellationReasons ?? []).map((reason) => reason.Code)
        if (everyone === 'ConditionalCheckFailed') throw new LimitReached('global')
        if (address === 'ConditionalCheckFailed') throw new LimitReached('ip')
      }
      throw error
    }
    return pass
  }
}

// Takes `amount` from what the pass allows; refuses if the pass does not exist,
// has expired or would go over its allowance.
export async function spend(pass: string | undefined, what: Spend, amount = 1, now = new Date()) {
  if (!pass) throw new LimitReached('pass')
  try {
    await db.send(
      new UpdateCommand({
        TableName: table(),
        Key: { id: passKey(pass) },
        UpdateExpression: 'ADD #used :amount',
        ConditionExpression: 'attribute_exists(id) AND expiresAt > :now AND #used <= :most',
        ExpressionAttributeNames: { '#used': what },
        ExpressionAttributeValues: {
          ':amount': amount,
          ':now': Math.floor(now.getTime() / 1000),
          ':most': PASS_BUDGET[what] - amount,
        },
      }),
    )
  } catch (error) {
    if (error instanceof ConditionalCheckFailedException) throw new LimitReached('pass')
    throw error
  }
}

// Like the sessions: the table holds the pass's hash, so reading it gives no pass.
function passKey(pass: string) {
  return `pass#${createHash('sha256').update(pass).digest('hex')}`
}
