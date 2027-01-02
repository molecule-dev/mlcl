{{#feature settings}}
import { lazy, Suspense } from 'react'
import { Link, useLocation } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { UserMenu as MoleculeUserMenu, usePanelClose } from '@molecule/app-ui-react'

import { type AppNavItem, getAppNavigation } from '../navigation.js'

{{#feature emails}}
/** Auth routes where the page itself renders login/signup controls and header auth links are omitted. */
export const AUTH_PATHS: ReadonlySet<string> = new Set([
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
])
{{/feature}}
{{^feature emails}}
/** Auth routes where the page itself renders login/signup controls and header auth links are omitted. */
export const AUTH_PATHS: ReadonlySet<string> = new Set(['/login', '/signup'])
{{/feature}}

/** Returns `true` when `pathname` is a dedicated auth page where `UserMenu` omits header auth links. */
export function isAuthPath(pathname: string, extraAuthPaths?: readonly string[]): boolean {
  const normalized =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  if (AUTH_PATHS.has(normalized)) return true
  if (!extraAuthPaths?.length) return false
  return extraAuthPaths.some((entry) => {
    const normalizedEntry = entry.length > 1 && entry.endsWith('/') ? entry.slice(0, -1) : entry
    return normalizedEntry === normalized
  })
}

// The settings panel is split out of the entry: it mounts only when the user
// opens the drawer, and it is the heaviest thing the app shell can pull in
// (account, auth, billing, devices and notifications sections plus their
// translation bundles). A static import here ships all of that on every page.
const SettingsPanel = lazy(() =>
  import('./SettingsPanel.js').then((m) => ({ default: m.SettingsPanel })),
)

// Rendered inside MoleculeUserMenu's drawer, so it can read the drawer's close
// callback via usePanelClose() (no onClose prop-threading from the trigger).
function UserMenuPanel() {
  return (
    <Suspense fallback={null}>
      <SettingsPanel onClose={usePanelClose()} />
    </Suspense>
  )
}

/**
 * Header account controls:
 * - Signed-out on public non-auth routes: renders `Log in` (`/login`) and `Sign up` (`/signup`) links.
 * - Signed-out on auth pages (`isAuthPath(pathname)`): returns `null` (auth page already renders the form).
 * - Signed-in: renders optional `userMenuActions` from `navigation.ts` and `<MoleculeUserMenu>` drawer;
 *   logout clears the session so `RouteAccess` keeps public routes in guest state and redirects
 *   protected routes to `/login`.
 */
export function UserMenu() {
  const cm = getClassMap()
  const { isAuthenticated } = useAuth()
  const { pathname } = useLocation()
  const { t } = useTranslation()
  const navConfig = getAppNavigation(t)
  if (!isAuthenticated) {
    if (isAuthPath(pathname, navConfig.extraAuthPaths)) return null
    return (
      <div className={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
        <Link
          to="/login"
          className={cm.button({ variant: 'outline', color: 'success', size: 'sm' })}
          data-mol-id="log-in"
        >
          {t('auth.login.logIn', undefined, { defaultValue: 'Log in' })}
        </Link>
        <Link
          to="/signup"
          className={cm.button({ variant: 'solid', color: 'primary', size: 'sm' })}
          data-mol-id="sign-up"
        >
          {t('auth.login.signUp', undefined, { defaultValue: 'Sign up' })}
        </Link>
      </div>
    )
  }
  const menuActions: ReadonlyArray<AppNavItem & { ariaLabel?: string }> = (
    navConfig.userMenuActions ?? []
  ).filter((item) => (item.visibility ?? 'auth') !== 'unauth')
  if (menuActions.length === 0) {
    return (
      <MoleculeUserMenu>
        <UserMenuPanel />
      </MoleculeUserMenu>
    )
  }
  return (
    <div className={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
      {menuActions.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          aria-label={item.ariaLabel}
          className={cm.button({ variant: 'ghost', size: 'sm' })}
          data-mol-id={item.dataMolId}
        >
          {item.label}
        </Link>
      ))}
      <MoleculeUserMenu>
        <UserMenuPanel />
      </MoleculeUserMenu>
    </div>
  )
}
{{/feature}}
{{^feature settings}}
import { useState } from 'react'
import { Link, useLocation } from 'react-router'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Button } from '@molecule/app-ui-react'

import { type AppNavItem, getAppNavigation } from '../navigation.js'

{{#feature emails}}
/** Auth routes where the page itself renders login/signup controls and header auth links are omitted. */
export const AUTH_PATHS: ReadonlySet<string> = new Set([
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
])
{{/feature}}
{{^feature emails}}
/** Auth routes where the page itself renders login/signup controls and header auth links are omitted. */
export const AUTH_PATHS: ReadonlySet<string> = new Set(['/login', '/signup'])
{{/feature}}

/** Returns `true` when `pathname` is a dedicated auth page where `UserMenu` omits header auth links. */
export function isAuthPath(pathname: string, extraAuthPaths?: readonly string[]): boolean {
  const normalized =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  if (AUTH_PATHS.has(normalized)) return true
  if (!extraAuthPaths?.length) return false
  return extraAuthPaths.some((entry) => {
    const normalizedEntry = entry.length > 1 && entry.endsWith('/') ? entry.slice(0, -1) : entry
    return normalizedEntry === normalized
  })
}

/**
 * Header account controls:
 * - Signed-out on public non-auth routes: renders `Log in` (`/login`) and `Sign up` (`/signup`) links.
 * - Signed-out on auth pages (`isAuthPath(pathname)`): returns `null` (auth page already renders the form).
 * - Signed-in: renders optional `userMenuActions` from `navigation.ts`, display name, and `Log out`;
 *   logout clears the session without hardcoding navigation so `RouteAccess` keeps public routes in
 *   guest state and redirects protected routes to `/login`.
 * A settings page and drawer come with `@molecule/app-settings-panel-react`.
 */
export function UserMenu() {
  const cm = getClassMap()
  const { user, isAuthenticated, logout } = useAuth<UserProfile & { username?: string }>()
  const { pathname } = useLocation()
  const { t } = useTranslation()
  const [loggingOut, setLoggingOut] = useState(false)
  const navConfig = getAppNavigation(t)
  if (!isAuthenticated) {
    if (isAuthPath(pathname, navConfig.extraAuthPaths)) return null
    return (
      <div className={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
        <Link
          to="/login"
          className={cm.button({ variant: 'outline', color: 'success', size: 'sm' })}
          data-mol-id="log-in"
        >
          {t('auth.login.logIn', undefined, { defaultValue: 'Log in' })}
        </Link>
        <Link
          to="/signup"
          className={cm.button({ variant: 'solid', color: 'primary', size: 'sm' })}
          data-mol-id="sign-up"
        >
          {t('auth.login.signUp', undefined, { defaultValue: 'Sign up' })}
        </Link>
      </div>
    )
  }
  const menuActions: ReadonlyArray<AppNavItem & { ariaLabel?: string }> = (
    navConfig.userMenuActions ?? []
  ).filter((item) => (item.visibility ?? 'auth') !== 'unauth')
  const displayName = user?.name?.trim() || user?.username?.trim() || user?.email?.trim()
  const handleLogout = async (): Promise<void> => {
    if (loggingOut) return
    setLoggingOut(true)
    try {
      await logout()
    } catch (_error) {
      // Logout failure keeps the control interactive so the user can retry.
    } finally {
      setLoggingOut(false)
    }
  }
  return (
    <div className={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
      {menuActions.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          aria-label={item.ariaLabel}
          className={cm.button({ variant: 'ghost', size: 'sm' })}
          data-mol-id={item.dataMolId}
        >
          {item.label}
        </Link>
      ))}
      {displayName ? (
        <span className={cm.cn(cm.textSize('sm'), cm.textMuted)} data-mol-id="user-display-name">
          {displayName}
        </span>
      ) : null}
      <Button
        type="button"
        variant="outline"
        size="sm"
        data-mol-id="log-out"
        disabled={loggingOut}
        onClick={() => void handleLogout()}
      >
        {t('userMenu.logOut', undefined, { defaultValue: 'Log out' })}
      </Button>
    </div>
  )
}
{{/feature}}
