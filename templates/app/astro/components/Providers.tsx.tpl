import { type ReactNode, useEffect, useState } from 'react'

import { getClient as getHttpClient } from '@molecule/app-http'
import { MoleculeProvider, RouterProvider } from '@molecule/app-react'
import { getProvider as getStorageProvider } from '@molecule/app-storage'

{{#feature auth}}
import { authClient, i18nProvider, themeProvider } from '../bonds/index.js'
import { ensureProviders, initializeAuth } from '../main.js'
import { getAstroRouter } from '../router.js'
import { AppLayout } from './AppLayout.js'
import { type AppRoute, RouteAccess } from './AuthGuard.js'
{{/feature}}
{{^feature auth}}
import { i18nProvider, themeProvider } from '../bonds/index.js'
import { ensureProviders } from '../main.js'
import { getAstroRouter } from '../router.js'
import { AppLayout, type AppRoute } from './AppLayout.js'
{{/feature}}

ensureProviders()

{{#feature auth}}
/**
 * Route access policy declared alongside the Astro pages.
 * Add a public route once with `access: 'public'`; private routes stay behind `AuthGuard`.
 * A route that owns its entire layout opts out with `layout: 'none'`.
 */
export const routes: AppRoute[] = [
  { path: '/login', access: 'public' },
  { path: '/signup', access: 'public' },
{{#feature footer}}
  { path: '/about', access: 'public' },
{{/feature}}
{{#feature emails}}
  { path: '/forgot-password', access: 'public' },
  { path: '/reset-password', access: 'public' },
{{/feature}}
  { path: '/', access: 'private' },
{{#feature settings}}
  { path: '/settings', access: 'private' },
{{/feature}}
{{#feature payments}}
  { path: '/plan-updated', access: 'private' },
{{/feature}}
  { path: '*', access: 'public' },
]
{{/feature}}
{{^feature auth}}
/**
 * Route table declared alongside the Astro pages.
 * A route that owns its entire layout opts out with `layout: 'none'`.
 */
{{#feature footer}}
export const routes: AppRoute[] = [{ path: '/' }, { path: '/about' }, { path: '*' }]
{{/feature}}
{{^feature footer}}
export const routes: AppRoute[] = [{ path: '/' }, { path: '*' }]
{{/feature}}
{{/feature}}

/**
 * Bonded Molecule providers for the application.
 *
 * @param props - The application shell and pages.
 * @returns The children wrapped in the application's bonded providers.
 */
export function AppRoot({ children }: { children: ReactNode }): ReactNode {
  ensureProviders()
{{#feature auth}}

  useEffect(() => {
    initializeAuth()
  }, [])
{{/feature}}

  return (
    <MoleculeProvider
{{#feature auth}}
      auth={authClient}
      awaitSession
{{/feature}}
      http={getHttpClient()}
      theme={themeProvider}
      storage={getStorageProvider()}
      i18n={i18nProvider}
    >
      {children}
    </MoleculeProvider>
  )
}

/**
 * Root React island shell mounted by Astro pages (`client:load`).
 * Bridges SSR `initialPath` and the browser History router into Molecule's providers
 * and layout chrome.
 */
export function AstroPageShell({
  initialPath = '/',
  children,
}: {
  initialPath?: string
  children: ReactNode
}): ReactNode {
  const [router] = useState(() => getAstroRouter(initialPath))
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    setHydrated(true)
  }, [])

  if (!hydrated) {
    return <div data-mol-id="astro-shell" />
  }

  return (
    <RouterProvider router={router}>
      <AppRoot>
{{#feature auth}}
        <AppLayout routes={routes}>
          <RouteAccess routes={routes}>{children}</RouteAccess>
        </AppLayout>
{{/feature}}
{{^feature auth}}
        <AppLayout routes={routes}>{children}</AppLayout>
{{/feature}}
      </AppRoot>
    </RouterProvider>
  )
}
