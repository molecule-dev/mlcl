'use client'

import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation'
import { type ReactNode, Suspense, useEffect } from 'react'

import { getClient as getHttpClient } from '@molecule/app-http'
import { MoleculeProvider } from '@molecule/app-react'
import {
  MoleculeRouterProvider,
  type NextParams,
  type NextSearchParams,
} from '@molecule/app-routing-next'
import { getProvider as getStorageProvider } from '@molecule/app-storage'

import { authClient, i18nProvider, themeProvider } from '../bonds/index.js'
import { AppLayout } from '../components/AppLayout.js'
import { type AppRoute, RouteAccess } from '../components/AuthGuard.js'
import { ensureProviders, initializeAuth } from '../main.js'

ensureProviders()

/**
 * Route access policy declared alongside the Next.js App Router pages.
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

function normalizeNextParams(
  raw: Record<string, string | string[] | undefined> | null | undefined,
): NextParams {
  const result: NextParams = {}
  for (const [key, value] of Object.entries(raw ?? {})) {
    if (value !== undefined) result[key] = value
  }
  return result
}

function normalizeNextSearchParams(
  raw: { entries(): Iterable<[string, string]> } | null | undefined,
): NextSearchParams {
  const result: NextSearchParams = {}
  if (!raw) return result
  for (const [key, value] of raw.entries()) {
    const existing = result[key]
    if (existing === undefined) result[key] = value
    else if (Array.isArray(existing)) existing.push(value)
    else result[key] = [existing, value]
  }
  return result
}

/**
 * Bonded Molecule providers for the application.
 *
 * @param props - The application shell and pages.
 * @returns The children wrapped in the application's bonded providers.
 */
export function AppRoot({ children }: { children: ReactNode }): ReactNode {
  ensureProviders()

  useEffect(() => {
    initializeAuth()
  }, [])

  return (
    <MoleculeProvider
      auth={authClient}
      awaitSession
      http={getHttpClient()}
      theme={themeProvider}
      storage={getStorageProvider()}
      i18n={i18nProvider}
    >
      {children}
    </MoleculeProvider>
  )
}

function NextRouterBridge({ children }: { children: ReactNode }): ReactNode {
  const navigation = useRouter()
  const pathname = usePathname() ?? '/'
  const searchParams = normalizeNextSearchParams(useSearchParams())
  const params = normalizeNextParams(useParams())

  return (
    <MoleculeRouterProvider
      navigation={navigation}
      pathname={pathname}
      searchParams={searchParams}
      params={params}
    >
      <AppRoot>
        <AppLayout routes={routes}>
          <RouteAccess routes={routes}>{children}</RouteAccess>
        </AppLayout>
      </AppRoot>
    </MoleculeRouterProvider>
  )
}

/**
 * Root client providers mounted by `src/app/layout.tsx`.
 * Wraps `useSearchParams()` in `Suspense` so Next.js static prerendering succeeds cleanly.
 */
export function Providers({ children }: { children: ReactNode }): ReactNode {
  return (
    <Suspense fallback={null}>
      <NextRouterBridge>{children}</NextRouterBridge>
    </Suspense>
  )
}
