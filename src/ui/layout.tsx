import type { ReactNode } from 'react'

// Page frame, title, cards and notices: the shapes every screen is built from.

export function Page({ children, width = 'normal' }: { children: ReactNode; width?: 'normal' | 'wide' }) {
  return (
    <main className={`mx-auto space-y-8 px-6 py-10 ${width === 'wide' ? 'max-w-5xl' : 'max-w-3xl'}`}>{children}</main>
  )
}

export function PageTitle({ title, subtitle }: { title: ReactNode; subtitle?: ReactNode }) {
  return (
    <header className="space-y-2">
      <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">{title}</h1>
      {subtitle && <p className="text-lg text-pretty text-muted">{subtitle}</p>}
    </header>
  )
}

// No borders anywhere: a card floats on a soft shadow; a "brand" card is flat indigo-tinted.
export function Card(props: { children: ReactNode; className?: string; tone?: 'plain' | 'brand' }) {
  const look = props.tone === 'brand' ? 'bg-brand/[0.06]' : 'bg-surface shadow-soft'
  return <div className={`rounded-2xl p-6 ${look} ${props.className ?? ''}`}>{props.children}</div>
}

const TONES = {
  error: 'bg-red-50 text-red-800',
  warning: 'bg-amber-50 text-amber-900',
  success: 'bg-emerald-50 text-emerald-900',
  info: 'bg-brand/5 text-ink',
}

export function Notice({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return <div className={`space-y-3 rounded-xl p-4 text-sm ${TONES[tone]}`}>{children}</div>
}

// Where the model's work shows (questions, transcription, report): a quiet reminder
// that it can be wrong. Medusa is in beta.
export function AiNote({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <p className={`flex items-start gap-2 text-xs leading-relaxed text-muted ${className}`}>
      <span className="mt-px shrink-0 rounded bg-ink/5 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-ink/60">
        IA
      </span>
      <span>{children}</span>
    </p>
  )
}
