import { HeadContent, Link, Scripts, createRootRoute } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import { SiteHeader } from '../layout/site-header.tsx'
import appCss from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'Medusa Interviews · Practica tu entrevista en inglés',
      },
      {
        name: 'description',
        content: 'Practica entrevistas técnicas en inglés, con voz, para una oferta real. El informe llega en español.',
      },
      { name: 'theme-color', content: '#0F172A' },
      // The preview when the link is shared (WhatsApp, LinkedIn, Slack…).
      // TODO(step 10): make og:image absolute once the production domain exists; some sites ignore relative ones.
      { property: 'og:type', content: 'website' },
      { property: 'og:title', content: 'Medusa Interviews' },
      { property: 'og:description', content: 'Practica tu entrevista técnica en inglés, con voz, para una oferta real.' },
      { property: 'og:image', content: '/brand/share.png' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    // Brand assets: built by scripts/brand/make-assets.py into public/brand/.
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', href: '/brand/favicon.ico', sizes: '16x16 32x32 48x48' },
      { rel: 'apple-touch-icon', href: '/brand/apple-touch-icon.png' },
      { rel: 'manifest', href: '/manifest.webmanifest' },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: NotFound,
})

function NotFound() {
  return (
    <main className="mx-auto max-w-3xl space-y-3 p-8">
      <h1 className="text-3xl font-bold">Esta página no existe</h1>
      <Link to="/" className="text-blue-700 underline">
        Volver al inicio
      </Link>
    </main>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <HeadContent />
      </head>
      <body>
        <SiteHeader />
        {children}
        {import.meta.env.DEV && (
          <TanStackDevtools
            config={{
              position: 'bottom-right',
            }}
            plugins={[
              {
                name: 'Tanstack Router',
                render: <TanStackRouterDevtoolsPanel />,
              },
            ]}
          />
        )}
        <Scripts />
      </body>
    </html>
  )
}
