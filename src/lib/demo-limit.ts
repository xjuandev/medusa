// Why the demo said no, shared by the server (which throws it) and the screens
// (which explain it). No AWS and no Node here, so the browser can import it.

export type LimitReason = 'ip' | 'global' | 'pass'

// A refused server call reaches the browser as an Error with this message prefix.
export const LIMIT_ERROR_PREFIX = 'Demo limit: '

export const LIMIT_MESSAGES: Record<LimitReason, string> = {
  ip: 'Llegaste al límite de entrevistas de hoy desde tu conexión. Vuelve mañana para practicar otra vez.',
  global: 'La demo llegó a su límite de entrevistas por hoy. Vuelve mañana para practicar otra vez.',
  pass: 'Esta entrevista venció o llegó a su límite. Prepara una nueva para seguir practicando.',
}

// The reason inside an error from a server call, or null for any other error.
export function limitReason(error: unknown): LimitReason | null {
  const message = error instanceof Error ? error.message : ''
  const reason = message.startsWith(LIMIT_ERROR_PREFIX) ? message.slice(LIMIT_ERROR_PREFIX.length) : ''
  return reason === 'ip' || reason === 'global' || reason === 'pass' ? reason : null
}
