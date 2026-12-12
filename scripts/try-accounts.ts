// Step 7.2: the accounts and saved reports against the real AWS resources,
// without creating an account. Run: npm run try:accounts   (needs .env, see .env.example)
//
// 1. Cognito: a wrong password comes back as "wrong_credentials".
// 2. Sessions: a test session is created, found, and gone after deleting it.
// 3. Reports: a test report is saved, listed, read, kept away from another user, and deleted.
import { AccountFailure, checkCredentials } from '#/server/accounts/cognito.ts'
import { createSession, deleteSession, findSession } from '#/server/accounts/sessions.ts'
import { deleteReport, getReport, listReports, saveReport } from '#/server/reports/index.ts'
import { SAMPLE_INTERVIEW } from './sample-interview.ts'

const TEST_USER = { userId: 'try-accounts-script', email: 'try@example.com' }
let failures = 0
const check = (label: string, ok: boolean, detail = '') => {
  console.log(`${ok ? '✅' : '❌'} ${label}${detail ? `  (${detail})` : ''}`)
  if (!ok) failures++
}
const timed = async <T>(work: () => Promise<T>) => {
  const started = performance.now()
  const value = await work()
  return { value, ms: Math.round(performance.now() - started) }
}

// 1. Cognito
try {
  await checkCredentials('nobody@example.com', 'not-the-password')
  check('Cognito rejects a wrong password', false, 'it accepted it')
} catch (error) {
  const reason = error instanceof AccountFailure ? error.reason : (error as Error).message
  check('Cognito rejects a wrong password', reason === 'wrong_credentials', reason)
}

// 2. Sessions
const token = await createSession(TEST_USER)
check('the cookie token is random and long', token.length >= 43, `${token.length} characters`)
const found = await timed(() => findSession(token))
check('the session is found by its token', found.value?.userId === TEST_USER.userId, `${found.ms} ms`)
check('a made-up token finds nothing', (await findSession('made-up-token')) === null)
await deleteSession(token)
check('signing out deletes the session', (await findSession(token)) === null)

// 3. Reports
const report = {
  summary: 'Resumen de prueba.',
  strengths: [{ title: 'Fortaleza', detail: 'Detalle.' }],
  improvements: [{ title: 'Mejora', detail: 'Detalle.', practice: '' }],
  questions: SAMPLE_INTERVIEW.questions.map(() => ({ feedback: 'Comentario.', tryThis: '' })),
  resources: [
    { resource: { id: 'testing' }, why: 'Del catálogo.' },
    { resource: { id: 'made-up' }, why: 'No existe: se descarta.' },
  ],
  done: true as const,
}
const saved = await timed(() => saveReport(TEST_USER.userId, { result: SAMPLE_INTERVIEW, report }))
const reportId = saved.value
check('the report is saved', /^\d{8}T\d{9}Z-[0-9a-f]{8}$/.test(reportId), `${reportId}, ${saved.ms} ms`)
const list = await listReports(TEST_USER.userId)
check('it shows up in the list', list.some((item) => item.reportId === reportId), `${list.length} report(s)`)
const read = await getReport(TEST_USER.userId, reportId)
check('it reads back whole', read?.result.questions.length === SAMPLE_INTERVIEW.questions.length)
check(
  'only catalog resources were kept, with the catalog link',
  read?.report.resources.length === 1 && read.report.resources[0].resource.url.startsWith('https://martinfowler.com'),
)
check('another user cannot read it', (await getReport('someone-else', reportId)) === null)
await deleteReport(TEST_USER.userId, reportId)
check('deleting it removes it', (await getReport(TEST_USER.userId, reportId)) === null)

console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed')
process.exitCode = failures ? 1 : 0
