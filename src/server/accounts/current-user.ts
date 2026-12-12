import { getCookie } from '@tanstack/react-start/server'
import type { CognitoUser } from './cognito.ts'
import { findSession } from './sessions.ts'

// Server only: other server functions ask here who is signed in.
export const SESSION_COOKIE = 'medusa_session'

export async function sessionUser(): Promise<CognitoUser | null> {
  const token = getCookie(SESSION_COOKIE)
  return token ? findSession(token) : null
}
