'use client'

/**
 * Keep the shared guard: it holds the restore window that a hand-written
 * `!isAuthenticated` redirect mistakes for signed out.
 *
 * For a custom in-page check, hold only while `status === 'loading'`, redirect
 * only on `status === 'unauthenticated'`, and let `'unavailable'` render without
 * treating it as confirmed sign-in. Keep public sections outside the guard for signed-out visitors.
 */
import type { ReactNode } from 'react'

import { useAuth, useAuthClient, useLocation, useTranslation } from '@molecule/app-react'
import { matchPath } from '@molecule/app-routing-next'
import { AuthGuard, LoadErrorBanner } from '@molecule/app-ui-react'

export { AuthGuard } from '@molecule/app-ui-react'

/** Extract a same-origin redirect path from router location state, falling back to `'/'`. */
export function getSafeRedirectFrom(state: unknown): string {
  if (!state || typeof state !== 'object' || !('from' in state)) return '/'
  const fromValue = state.from
  const rawFrom =
    typeof fromValue === 'string'
      ? fromValue
      : fromValue && typeof fromValue === 'object' && 'pathname' in fromValue
        ? typeof fromValue.pathname === 'string'
          ? fromValue.pathname
          : undefined
        : undefined
  return rawFrom && rawFrom.startsWith('/') && !rawFrom.startsWith('//') && !rawFrom.includes('\\')
    ? rawFrom
    : '/'
}

/** A path, optionally restricted to a query-selected view on that path. */
export interface RouteView {
  /** Route path pattern (e.g. `'/settings'`, `'/items/:id'`, `'/docs/*'`, or `'*'`). */
  path: string
  /** Every declared query value must match. Unrelated parameters are allowed. */
  query?: Readonly<Record<string, string>>
}

/**
 * A route access policy entry declared in `src/app/providers.tsx`.
 * Every route declares `access: 'public' | 'private'`.
 */
export interface AppRoute {
  /** Route pattern matched against the current pathname. */
  path: string
  /** Whether a signed-out visitor can open this route. */
  access: 'public' | 'private'
  /** Query values required for public access; unrelated parameters are allowed. */
  publicQuery?: Readonly<Record<string, string>>
  /** Omit to use the app shell; `'none'` opts this route into its own layout. */
  layout?: 'none'
}

/** Private query-selected views override a matching public path. */
export const privateViews: readonly RouteView[] = []

/** Match a route pattern (`'/'`, `'/items/:id'`, `'/docs/*'`, `'*'`) against a pathname. */
export function matchAppRoute(pattern: string, pathname: string): boolean {
  if (pattern === '*') return true
  if (pattern.endsWith('/*')) {
    const prefix = pattern.slice(0, -2) || '/'
    return matchPath(prefix, pathname, false) !== null
  }
  return matchPath(pattern, pathname, true) !== null
}

/** Find the first route policy entry whose pattern matches `pathname`. */
export function findMatchedRoute(routes: readonly AppRoute[], pathname: string): AppRoute | null {
  for (const route of routes) {
    if (matchAppRoute(route.path, pathname)) return route
  }
  return null
}

/** Props for the route-tree boundary. */
export interface RouteAccessProps {
  children: ReactNode
  /** Route access table declared in `src/app/providers.tsx`. */
  routes: AppRoute[]
  /** Private exceptions within a public path. These take precedence. */
  views?: readonly RouteView[]
}

/**
 * Enforce the application's private views before any protected page mounts.
 *
 * @param props - Route policy entries and children.
 * @returns Public routes, authenticated routes, or the session/redirect fallback.
 */
export function RouteAccess({
  children,
  routes,
  views = privateViews,
}: RouteAccessProps): ReactNode {
  const location = useLocation()
  const { status, state } = useAuth()
  const client = useAuthClient()
  const { t } = useTranslation()
  const query = new URLSearchParams(location.search)
  const matches = (view: RouteView): boolean =>
    matchAppRoute(view.path, location.pathname) &&
    Object.entries(view.query ?? {}).every(([name, value]) => query.get(name) === value)
  const matched = findMatchedRoute(routes, location.pathname)
  const isPrivate =
    views.some(matches) ||
    !(
      matched?.access === 'public' &&
      Object.entries(matched.publicQuery ?? {}).every(([name, value]) => query.get(name) === value)
    )
  if (isPrivate && status === 'unavailable') {
    return (
      <LoadErrorBanner
        message={
          state.error ??
          t('auth.sessionUnavailable', {}, { defaultValue: 'Could not confirm your session.' })
        }
        onRetry={client.validateSession?.bind(client)}
      />
    )
  }
  return isPrivate ? <AuthGuard>{children}</AuthGuard> : children
}
