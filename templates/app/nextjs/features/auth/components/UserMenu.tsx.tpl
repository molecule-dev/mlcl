'use client'

{{#feature settings}}
import { lazy, Suspense } from 'react'

import { useAuth, useLocation, useTranslation } from '@molecule/app-react'
import { Link } from '@molecule/app-react/link'
import { getClassMap } from '@molecule/app-ui'
import { UserMenu as MoleculeUserMenu, usePanelClose } from '@molecule/app-ui-react'

{{#feature emails}}
const AUTH_PATHS = new Set(['/login', '/signup', '/forgot-password', '/reset-password'])
{{/feature}}
{{^feature emails}}
const AUTH_PATHS = new Set(['/login', '/signup'])
{{/feature}}

function isAuthPath(pathname: string): boolean {
  const normalized =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  return AUTH_PATHS.has(normalized)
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

export function UserMenu() {
  const cm = getClassMap()
  const { isAuthenticated } = useAuth()
  const { pathname } = useLocation()
  const { t } = useTranslation()
  if (!isAuthenticated) {
    if (isAuthPath(pathname)) return null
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
  return (
    <MoleculeUserMenu>
      <UserMenuPanel />
    </MoleculeUserMenu>
  )
}
{{/feature}}
{{^feature settings}}
import { useState } from 'react'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useLocation, useTranslation } from '@molecule/app-react'
import { Link } from '@molecule/app-react/link'
import { getClassMap } from '@molecule/app-ui'
import { Button } from '@molecule/app-ui-react'

{{#feature emails}}
const AUTH_PATHS = new Set(['/login', '/signup', '/forgot-password', '/reset-password'])
{{/feature}}
{{^feature emails}}
const AUTH_PATHS = new Set(['/login', '/signup'])
{{/feature}}

function isAuthPath(pathname: string): boolean {
  const normalized =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  return AUTH_PATHS.has(normalized)
}

/**
 * Header account controls: Log in / Sign up links on non-auth public pages for signed-out
 * visitors (omitted on auth pages where the form already renders them), and the signed-in user's
 * name plus a Log out button when authenticated. A settings page and drawer come with the settings
 * panel package (`npx mlcl add @molecule/app-settings-panel-react --inject`).
 */
export function UserMenu() {
  const cm = getClassMap()
  const { user, isAuthenticated, logout } = useAuth<UserProfile & { username?: string }>()
  const { pathname } = useLocation()
  const { t } = useTranslation()
  const [loggingOut, setLoggingOut] = useState(false)
  if (!isAuthenticated) {
    if (isAuthPath(pathname)) return null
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
