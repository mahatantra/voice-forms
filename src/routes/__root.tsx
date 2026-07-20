import type { ReactNode } from 'react'
import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
  Link,
} from '@tanstack/react-router'
import type { QueryClient } from '@tanstack/react-query'
import appCss from '~/styles.css?url'

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient
}>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      {
        title: 'Voice Forms — lean async Q&A',
      },
      {
        name: 'description',
        content:
          'Simple self-hosted voice forms for mentor Q&A. No login, share via WhatsApp.',
      },
    ],
    links: [{ rel: 'stylesheet', href: appCss }],
  }),
  component: RootComponent,
})

function RootComponent() {
  return (
    <RootDocument>
      <header className="border-b border-default/60 bg-white/60 backdrop-blur sticky top-0 z-20">
        <div className="page-shell !py-3 flex items-center justify-between">
          <Link to="/" className="font-semibold tracking-tight text-lg">
            Voice Forms
          </Link>
          <span className="text-xs muted hidden sm:inline">
            Lean · self-hosted · no accounts
          </span>
        </div>
      </header>
      <Outlet />
    </RootDocument>
  )
}

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
