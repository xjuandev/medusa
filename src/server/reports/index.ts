import { randomBytes } from 'node:crypto'
import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DeleteCommand, DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb'
import { z } from 'zod'
import { AWS_REGION, requiredEnv } from '../env.ts'
import { InterviewResultSchema } from '../interviewer/report.ts'
import type { InterviewResult } from '../interviewer/report.ts'
import { findResource } from '../interviewer/resources.ts'
import type { Resource } from '../interviewer/resources.ts'

// Saved reports, one DynamoDB item each, under the user's Cognito ID:
//
//   medusa-reports: { userId (partition), reportId (sort: date + random), topics, summary,
//                     result, report, createdAt, expiresAt }
//
// reportId starts with the date, so a Query returns the newest first. Items are
// deleted by DynamoDB's TTL after REPORT_DAYS: nothing about a candidate stays forever.

export const REPORT_DAYS = 30
const LIST_LIMIT = 20

const db = DynamoDBDocumentClient.from(new DynamoDBClient({ region: AWS_REGION }))
const table = () => requiredEnv('REPORTS_TABLE')

// ── What can be saved ───────────────────────────────────────────────────────────

const text = (max: number) => z.string().max(max)

// The finished report as the browser holds it. Limits keep an item far below
// DynamoDB's 400 KB; resources are rebuilt from the catalog by their id.
export const ReportContentSchema = z.object({
  summary: text(3_000),
  strengths: z.array(z.object({ title: text(200), detail: text(2_000) })).max(3),
  improvements: z.array(z.object({ title: text(200), detail: text(2_000), practice: text(2_000) })).max(3),
  // A question whose feedback never arrived is null (JSON has no "undefined" in arrays).
  questions: z.array(z.object({ feedback: text(3_000), tryThis: text(2_000) }).nullable()).max(5),
  resources: z.array(z.object({ resource: z.object({ id: z.string() }), why: text(1_000) })).max(3),
  done: z.literal(true),
})

export const SaveInputSchema = z.object({ result: InterviewResultSchema, report: ReportContentSchema })

export type ReportContent = Omit<z.infer<typeof ReportContentSchema>, 'resources'> & {
  resources: { resource: Resource; why: string }[]
}
export type SavedReport = { reportId: string; createdAt: string; result: InterviewResult; report: ReportContent }
export type SavedReportSummary = { reportId: string; createdAt: string; topics: string[]; summary: string }

// ── Storage ─────────────────────────────────────────────────────────────────────

export async function saveReport(userId: string, input: z.infer<typeof SaveInputSchema>): Promise<string> {
  const now = new Date()
  const reportId = `${now.toISOString().replace(/[-:.]/g, '')}-${randomBytes(4).toString('hex')}`
  const report: ReportContent = {
    ...input.report,
    // Only catalog resources, with the catalog's own title and link.
    resources: input.report.resources.flatMap(({ resource, why }) => {
      const known = findResource(resource.id)
      return known ? [{ resource: known, why }] : []
    }),
  }
  await db.send(
    new PutCommand({
      TableName: table(),
      Item: {
        userId,
        reportId,
        createdAt: now.toISOString(),
        expiresAt: Math.floor(now.getTime() / 1000) + REPORT_DAYS * 24 * 60 * 60,
        topics: input.result.questions.map((item) => item.question.topic),
        summary: report.summary,
        result: input.result,
        report,
      },
    }),
  )
  return reportId
}

export async function listReports(userId: string): Promise<SavedReportSummary[]> {
  const { Items = [] } = await db.send(
    new QueryCommand({
      TableName: table(),
      KeyConditionExpression: 'userId = :userId',
      ExpressionAttributeValues: { ':userId': userId },
      ProjectionExpression: 'reportId, createdAt, topics, summary', // not the whole report
      ScanIndexForward: false, // newest first
      Limit: LIST_LIMIT,
    }),
  )
  return Items.map((item) => ({
    reportId: item.reportId,
    createdAt: item.createdAt,
    topics: item.topics ?? [],
    summary: item.summary ?? '',
  }))
}

// Only the owner's: the key includes userId, so another user's reportId finds nothing.
export async function getReport(userId: string, reportId: string): Promise<SavedReport | null> {
  const { Item } = await db.send(new GetCommand({ TableName: table(), Key: { userId, reportId } }))
  if (!Item) return null
  return { reportId: Item.reportId, createdAt: Item.createdAt, result: Item.result, report: Item.report }
}

export async function deleteReport(userId: string, reportId: string) {
  await db.send(new DeleteCommand({ TableName: table(), Key: { userId, reportId } }))
}
