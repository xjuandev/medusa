import { useState } from 'react'
import { confirmUser, resendUserCode, signInUser, signUpUser } from '#/server/account.ts'
import type { AccountError } from '#/server/accounts/cognito.ts'

// Sign in or create an account, in one small form:
//
//   sign in ─────────────────────────────▶ signed in
//   create account ──▶ code by email ──▶ ─┘ (signs in with the same password)
//
// The password stays in this component's memory only until the user is signed in.

type Mode = 'sign-in' | 'sign-up' | 'confirm'

const MESSAGES: Record<AccountError, string> = {
  email_taken: 'Ya existe una cuenta con ese email. Entra con tu contraseña.',
  weak_password: 'La contraseña debe tener al menos 8 caracteres.',
  invalid_email: 'Revisa el email: parece que no está bien escrito.',
  wrong_credentials: 'El email o la contraseña no coinciden.',
  not_confirmed: 'Falta verificar tu email. Te enviamos un código nuevo.',
  wrong_code: 'El código no coincide. Revisa el último email que te enviamos.',
  expired_code: 'El código venció. Te enviamos uno nuevo.',
  too_many_attempts: 'Demasiados intentos. Espera unos minutos y vuelve a probar.',
}

export function AuthPanel(props: { intro: string; onSignedIn: (email: string) => void }) {
  const [mode, setMode] = useState<Mode>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setMessage('')
    try {
      await action()
    } catch (error) {
      console.error('Account action failed', error)
      setMessage('Algo falló al hablar con el servidor. Vuelve a intentar.')
    } finally {
      setBusy(false)
    }
  }

  // Each step answers { ok } or { ok: false, error }: explain the error, or move on.
  async function signIn() {
    const answer = await signInUser({ data: { email, password } })
    if (answer.ok) return props.onSignedIn(answer.email)
    if (answer.error === 'not_confirmed') {
      await resendUserCode({ data: { email } })
      setMode('confirm')
    }
    setMessage(MESSAGES[answer.error])
  }

  async function signUp() {
    const answer = await signUpUser({ data: { email, password } })
    if (!answer.ok) {
      if (answer.error === 'email_taken') setMode('sign-in')
      return setMessage(MESSAGES[answer.error])
    }
    setMode('confirm')
  }

  async function confirm() {
    const answer = await confirmUser({ data: { email, code } })
    if (!answer.ok) {
      if (answer.error === 'expired_code') await resendUserCode({ data: { email } })
      return setMessage(MESSAGES[answer.error])
    }
    await signIn()
  }

  // Checked here first, so the server only sees well-formed requests.
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const passwordOk = password.length >= 8
  const codeOk = /^\d{6}$/.test(code.trim())

  return (
    <div className="max-w-sm space-y-3 rounded border p-4">
      <p>{mode === 'confirm' ? `Te enviamos un código de 6 dígitos a ${email}.` : props.intro}</p>

      {mode !== 'confirm' && (
        <>
          <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
          <Field
            label="Contraseña"
            type="password"
            value={password}
            onChange={setPassword}
            autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
            hint={mode === 'sign-up' ? 'Al menos 8 caracteres.' : undefined}
          />
        </>
      )}
      {mode === 'confirm' && (
        <Field label="Código" value={code} onChange={setCode} autoComplete="one-time-code" inputMode="numeric" />
      )}

      {message && <p className="text-sm text-red-700">{message}</p>}

      {mode === 'sign-in' && (
        <>
          <button className="w-full rounded bg-black px-4 py-2 text-white disabled:opacity-40" disabled={busy || !emailOk || !passwordOk} onClick={() => run(signIn)}>
            Entrar
          </button>
          <SwitchMode text="¿Primera vez?" action="Crea una cuenta" onClick={() => setMode('sign-up')} />
        </>
      )}
      {mode === 'sign-up' && (
        <>
          <button className="w-full rounded bg-black px-4 py-2 text-white disabled:opacity-40" disabled={busy || !emailOk || !passwordOk} onClick={() => run(signUp)}>
            Crear cuenta
          </button>
          <SwitchMode text="¿Ya tienes cuenta?" action="Entra" onClick={() => setMode('sign-in')} />
        </>
      )}
      {mode === 'confirm' && (
        <>
          <button className="w-full rounded bg-black px-4 py-2 text-white disabled:opacity-40" disabled={busy || !codeOk} onClick={() => run(confirm)}>
            Verificar
          </button>
          <button
            className="text-sm text-blue-700 underline disabled:opacity-40"
            disabled={busy}
            onClick={() => run(async () => void (await resendUserCode({ data: { email } })))}
          >
            Enviar otro código
          </button>
        </>
      )}
    </div>
  )
}

function Field(props: {
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  autoComplete?: string
  inputMode?: 'numeric'
  hint?: string
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm font-medium">{props.label}</span>
      <input
        className="rounded border px-2 py-1"
        type={props.type ?? 'text'}
        value={props.value}
        autoComplete={props.autoComplete}
        inputMode={props.inputMode}
        onChange={(event) => props.onChange(event.target.value)}
      />
      {props.hint && <span className="text-xs text-gray-500">{props.hint}</span>}
    </label>
  )
}

function SwitchMode(props: { text: string; action: string; onClick: () => void }) {
  return (
    <p className="text-sm text-gray-600">
      {props.text}{' '}
      <button className="text-blue-700 underline" onClick={props.onClick}>
        {props.action}
      </button>
    </p>
  )
}
