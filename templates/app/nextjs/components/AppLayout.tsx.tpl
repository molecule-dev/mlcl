'use client'

import type { ReactNode } from 'react'

import { useLocation, useTranslation } from '@molecule/app-react'
import { AppShellLayout } from '@molecule/app-shell-layout-react'

import { type AppRoute, findMatchedRoute } from './AuthGuard.js'
{{#feature footer}}
import { Footer } from './Footer.js'
{{/feature}}
import { Header } from './Header.js'

/**
 * Entry-point shell around every page, including public pages. Keep it outside
 * the page route tree: access policy does not decide whether navigation exists.
 * A route with `layout: 'none'` owns its full layout.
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
