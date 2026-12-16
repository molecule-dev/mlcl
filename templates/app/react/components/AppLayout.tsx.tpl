import type { ReactNode } from 'react'
{{#feature auth}}
import { matchRoutes, useLocation } from 'react-router'
{{/feature}}
{{^feature auth}}
import { matchRoutes, type RouteObject, useLocation } from 'react-router'
{{/feature}}

import { useTranslation } from '@molecule/app-react'
import { AppShellLayout } from '@molecule/app-shell-layout-react'

{{#feature auth}}
import type { AppRoute } from './AuthGuard.js'
{{/feature}}
{{#feature footer}}
import { Footer } from './Footer.js'
{{/feature}}
import { Header } from './Header.js'

{{^feature auth}}
/** A rendered route and optional layout override, declared in App.tsx. */
export type AppRoute = RouteObject & {
  /** Omit to use the app shell; 'none' explicitly opts this branch into its own layout. */
  layout?: 'none'
  /** Nested routes. */
  children?: AppRoute[]
}

{{/feature}}
/**
 * Entry-point shell around every page. A route with `layout: 'none'` owns its
 * full layout, including any descendants. This component takes explicit children;
 * it is not a nested Route element.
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
  const branch = matchRoutes(routes, location)
  if (branch?.some(({ route }) => route.layout === 'none')) return children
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
