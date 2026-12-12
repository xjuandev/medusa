import { createServerFn } from '@tanstack/react-start'
import { deleteCookie, getCookie, setCookie } from '@tanstack/react-start/server'
import { z } from 'zod'
import { AccountFailure, checkCredentials, confirmSignUp, resendCode, signUp } from './accounts/cognito.ts'
import type { AccountError } from './accounts/cognito.ts'
import { SESSION_COOKIE, sessionUser } from './accounts/current-user.ts'
import { SESSION_DAYS, createSession, deleteSession } from './accounts/sessions.ts'

// The browser's door to accounts. The session is a cookie the page's JavaScript
// cannot read (HttpOnly); the server looks it up in DynamoDB on every request.
//
//   sign up ──▶ code by email ──▶ confirm ──▶ sign in ──▶ cookie
//
// Answers are { ok: true, … } or { ok: false, error }, so the screen can explain
// a wrong password without an exception.

export type AccountResult<T = object> = ({ ok: true } & T) | { ok: false; error: AccountError }

const Email = z.string().trim().toLowerCase().email().max(254)
const Password = z.string().min(8).max(256)
const Code = z.string().trim().regex(/^\d{6}$/)

export const signUpUser = createServerFn({ method: 'POST' })
  .validator(z.object({ email: Email, password: Password }))
  .handler(({ data }) => answer(() => signUp(data.email, data.password)))

export const confirmUser = createServerFn({ method: 'POST' })
  .validator(z.object({ email: Email, code: Code }))
  .handler(({ data }) => answer(() => confirmSignUp(data.email, data.code)))

export const resendUserCode = createServerFn({ method: 'POST' })
  .validator(z.object({ email: Email }))
  .handler(({ data }) => answer(() => resendCode(data.email)))

export const signInUser = createServerFn({ method: 'POST' })
  .validator(z.object({ email: Email, password: Password }))
  .handler(({ data }) =>
    answer(async () => {
      const user = await checkCredentials(data.email, data.password)
      setCookie(SESSION_COOKIE, await createSession(user), {
        httpOnly: true, // the page's JavaScript cannot read it
        secure: true, // HTTPS only (browsers also allow it on http://localhost)
        sameSite: 'lax', // not sent on requests other sites start, such as a form posting here
        path: '/',
        maxAge: SESSION_DAYS * 24 * 60 * 60,
      })
      return { email: user.email }
    }),
  )

export const signOutUser = createServerFn({ method: 'POST' }).handler(async () => {
  const token = getCookie(SESSION_COOKIE)
  if (token) await deleteSession(token)
  deleteCookie(SESSION_COOKIE, { path: '/' })
})

// Who is signed in, or null. Pages call it to show "Entraste como …".
export const getCurrentUser = createServerFn({ method: 'GET' }).handler(async () => {
  const user = await sessionUser()
  return user ? { email: user.email } : null
})

async function answer<T extends object | void>(action: () => Promise<T>): Promise<AccountResult<T extends object ? T : object>> {
  try {
    const value = await action()
    return { ok: true, ...(value ?? {}) } as AccountResult<T extends object ? T : object>
  } catch (error) {
    if (error instanceof AccountFailure) return { ok: false, error: error.reason }
    throw error
  }
}
