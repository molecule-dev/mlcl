'use client'

import type { ReactNode } from 'react'

import { useLocation, useTranslation } from '@molecule/app-react'
{{^feature auth}}
import { matchPath } from '@molecule/app-routing-next'
{{/feature}}
import { AppShellLayout } from '@molecule/app-shell-layout-react'

{{#feature auth}}
import { type AppRoute, findMatchedRoute } from './AuthGuard.js'
{{/feature}}
{{#feature footer}}
import { Footer } from './Footer.js'
{{/feature}}
import { Header } from './Header.js'

{{^feature auth}}
/** A route layout entry declared in `src/app/providers.tsx`. */
export interface AppRoute {
  /** Route pattern matched against the current pathname. */
  path: string
  /** Omit to use the app shell; `'none'` opts this route into its own layout. */
  layout?: 'none'
}

function matchAppRoute(pattern: string, pathname: string): boolean {
  if (pattern === '*') return true
  if (pattern.endsWith('/*')) {
    const prefix = pattern.slice(0, -2) || '/'
    return matchPath(prefix, pathname, false) !== null
  }
  return matchPath(pattern, pathname, true) !== null
}

function findMatchedRoute(routes: readonly AppRoute[], pathname: string): AppRoute | null {
  for (const route of routes) {
    if (matchAppRoute(route.path, pathname)) return route
  }
  return null
}

{{/feature}}
/**
 * Entry-point shell around every page. A route with `layout: 'none'` owns its full layout.
 */
export function AppLayout({
  children,
  routes,
}: {
  children: ReactNode
  routes: AppRoute[]
}): ReactNode {
  const location = useLocation()
  const { t } = useTranslation()
  const matched = findMatchedRoute(routes, location.pathname)
  if (matched?.layout === 'none') return children
  const skipLabel = t('common.skipToContent', undefined, { defaultValue: 'Skip to content' })

{{#feature footer}}
  return (
    <>
      <a href="#main-content" className="mol-skip-link">
        {skipLabel}
      </a>
      <AppShellLayout header={<Header />} footer={<Footer />}>
        <div id="main-content" tabIndex={-1}>
          {children}
        </div>
      </AppShellLayout>
    </>
  )
{{/feature}}
{{^feature footer}}
  return (
    <>
      <a href="#main-content" className="mol-skip-link">
        {skipLabel}
      </a>
      <AppShellLayout header={<Header />}>
        <div id="main-content" tabIndex={-1}>
          {children}
        </div>
      </AppShellLayout>
    </>
  )
{{/feature}}
}
