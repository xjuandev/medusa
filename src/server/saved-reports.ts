import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { sessionUser } from './accounts/current-user.ts'
import { SaveInputSchema, deleteReport, getReport, listReports, saveReport } from './reports/index.ts'

// The browser's door to saved reports. Every call reads the session cookie on the
// server; the browser never says whose reports it wants, so it cannot ask for
// someone else's.

// "20261212T220702124Z-deadbeef": when it was saved, plus 4 random bytes.
const ReportId = z.object({ reportId: z.string().regex(/^\d{8}T\d{9}Z-[0-9a-f]{8}$/) })

type SignedOut = { ok: false; error: 'signed_out' }
const signedOut: SignedOut = { ok: false, error: 'signed_out' }

export const saveMyReport = createServerFn({ method: 'POST' })
  .validator(SaveInputSchema)
  .handler(async ({ data }) => {
    const user = await sessionUser()
    if (!user) return signedOut
    return { ok: true as const, reportId: await saveReport(user.userId, data) }
  })

export const listMyReports = createServerFn({ method: 'GET' }).handler(async () => {
  const user = await sessionUser()
  if (!user) return signedOut
  return { ok: true as const, email: user.email, reports: await listReports(user.userId) }
})

export const getMyReport = createServerFn({ method: 'GET' })
  .validator(ReportId)
  .handler(async ({ data }) => {
    const user = await sessionUser()
    if (!user) return signedOut
    const saved = await getReport(user.userId, data.reportId)
    return saved ? { ok: true as const, saved } : { ok: false as const, error: 'not_found' as const }
  })

export const deleteMyReport = createServerFn({ method: 'POST' })
  .validator(ReportId)
  .handler(async ({ data }) => {
    const user = await sessionUser()
    if (!user) return signedOut
    await deleteReport(user.userId, data.reportId)
    return { ok: true as const }
  })
