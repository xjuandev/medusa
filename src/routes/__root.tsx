import { HeadContent, Link, Scripts, createRootRoute } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import { SiteHeader } from '../layout/site-header.tsx'
import appCss from '../styles.css?url'
import { buttonClass } from '#/ui/button.tsx'
import { Page, PageTitle } from '#/ui/layout.tsx'

// The public address of the demo (production on Amplify).
const SITE_URL = 'https://medusa.amplify.app'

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
      // The preview when the link is shared (WhatsApp, LinkedIn, Slack…). Absolute URLs:
      // many of those sites ignore a relative og:image.
      { property: 'og:type', content: 'website' },
      { property: 'og:url', content: SITE_URL },
      { property: 'og:title', content: 'Medusa Interviews' },
      {
        property: 'og:description',
        content: 'Practica tu entrevista técnica en inglés, con voz, para una oferta real.',
      },
      { property: 'og:image', content: `${SITE_URL}/brand/share.png` },
      { property: 'og:image:width', content: '1200' },
      { property: 'og:image:height', content: '630' },
      { property: 'og:image:alt', content: 'Medusa Interviews: practica tu entrevista técnica en inglés, con voz.' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:image', content: `${SITE_URL}/brand/share.png` },
    ],
    // Brand assets: built by scripts/brand/make-assets.py into public/brand/.
    links: [
      { rel: 'stylesheet', href: appCss },
      // The SVG for browsers that take one (sharp at any size); the .ico for the rest.
      // sizes="32x32" (not "any") on the .ico keeps Chrome from picking it over the SVG.
      { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
      { rel: 'icon', href: '/brand/favicon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/brand/apple-touch-icon.png' },
      { rel: 'manifest', href: '/manifest.webmanifest' },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: NotFound,
})

function NotFound() {
  return (
    <Page>
      <PageTitle
        title="Esta página no existe"
        subtitle="Puede que el enlace esté mal escrito o que la página ya no exista."
      />
      <Link to="/" className={buttonClass()}>
        Volver al inicio
      </Link>
    </Page>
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
