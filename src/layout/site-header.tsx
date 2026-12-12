import { Link } from '@tanstack/react-router'

// The bar on every page: the brand (back to the start) and the saved reports.
export function SiteHeader() {
  return (
    <header className="border-b border-ink/10 bg-surface/80 backdrop-blur print:hidden">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
        <Link to="/" className="flex items-center gap-3" aria-label="Medusa Interviews, inicio">
          {/* 160 px file shown at 40 px: sharp on 4x screens. Decorative: the name is next to it. */}
          <img src="/brand/mark-on-light-160.png" alt="" width={40} height={40} />
          <span className="text-lg font-bold tracking-tight">
            Medusa <span className="font-semibold text-brand">Interviews</span>
          </span>
        </Link>
        <Link
          to="/reports"
          className="rounded-full px-4 py-2 text-sm font-medium transition hover:bg-ink/5 hover:text-ink"
          activeProps={{ className: 'bg-ink/5 text-ink' }}
          inactiveProps={{ className: 'text-muted' }}
        >
          Mis informes
        </Link>
      </div>
    </header>
  )
}
