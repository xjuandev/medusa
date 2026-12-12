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

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-surface p-6 shadow-sm ring-1 ring-ink/5 ${className}`}>{children}</div>
}

const TONES = {
  error: 'bg-red-50 text-red-800 ring-red-200',
  warning: 'bg-amber-50 text-amber-900 ring-amber-200',
  success: 'bg-emerald-50 text-emerald-900 ring-emerald-200',
  info: 'bg-brand/5 text-ink ring-brand/15',
}

export function Notice({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return <div className={`space-y-3 rounded-xl p-4 text-sm ring-1 ${TONES[tone]}`}>{children}</div>
}
