import { Link, useLocation } from '@tanstack/react-router'
import { buttonClass } from '#/ui/button.tsx'

// The bar on every page: the brand (back to the start), the saved reports and the
// way into practice. Dark over the landing, light over the app.
export function SiteHeader() {
  const onLanding = useLocation({ select: (location) => location.pathname === '/' })

  return (
    <header
      className={`sticky top-0 z-40 backdrop-blur print:hidden ${
        onLanding ? 'bg-ink/80 text-white' : 'bg-surface/80 shadow-sm shadow-ink/5'
      }`}
    >
      <div
        className={`mx-auto flex h-16 items-center justify-between gap-4 px-6 ${onLanding ? 'max-w-6xl' : 'max-w-5xl'}`}
      >
        <Link to="/" className="flex items-center gap-3" aria-label="Medusa Interviews, inicio">
          {/* 160 px file shown at 40 px: sharp on 4x screens. Decorative: the name is next to it. */}
          <img src={`/brand/mark-on-${onLanding ? 'dark' : 'light'}-160.png`} alt="" width={40} height={40} />
          <span className="text-lg font-bold tracking-tight whitespace-nowrap">
            Medusa <span className={`font-semibold ${onLanding ? 'text-indigo-300' : 'text-brand'}`}>Interviews</span>
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-widest uppercase ${
              onLanding ? 'bg-white/10 text-indigo-200' : 'bg-brand/10 text-brand'
            }`}
          >
            Beta
          </span>
        </Link>

        <nav className="flex items-center gap-1 text-sm font-medium">
          {onLanding && (
            <>
              <a
                href="#como-funciona"
                className="hidden rounded-full px-4 py-2 text-white/70 hover:text-white md:block"
              >
                Cómo funciona
              </a>
              <a href="#para-quien" className="hidden rounded-full px-4 py-2 text-white/70 hover:text-white md:block">
                Para quién
              </a>
            </>
          )}
          <Link
            to="/reports"
            className="hidden rounded-full px-4 py-2 transition sm:block"
            activeProps={{ className: 'bg-ink/5 text-ink' }}
            inactiveProps={{
              className: onLanding ? 'text-white/70 hover:text-white' : 'text-muted hover:bg-ink/5 hover:text-ink',
            }}
          >
            Mis informes
          </Link>
          <Link to="/prepare" className={`ml-2 ${buttonClass(onLanding ? 'inverse' : 'primary')}`}>
            Practicar
          </Link>
        </nav>
      </div>
    </header>
  )
}
