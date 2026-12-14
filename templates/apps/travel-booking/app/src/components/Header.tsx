import { Link, useLocation } from 'react-router'

import { AppHeader } from '@molecule/app-header-react'
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker } from '@molecule/app-ui-react'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

const AUTH_PATHS = new Set(['/login', '/signup', '/forgot-password', '/reset-password'])

function isAuthPath(pathname: string): boolean {
  const normalized =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  return AUTH_PATHS.has(normalized)
}

/**
 * Right-side auth actions for the public-page header: signed-in visitors
 * get the shared user-menu drawer; signed-out visitors get Sign in /
 * Create account links instead of an account panel they can't use.
 */
function HeaderAuthActions() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const { pathname } = useLocation()
  if (isAuthenticated) return <UserMenu />
  if (isAuthPath(pathname)) return null
  return (
    <>
      <Link
        to="/login"
        data-mol-id="nav-sign-in"
        className={cm.cn(cm.button({ variant: 'outline', color: 'success', size: 'sm' }))}
      >
        {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
      </Link>
      <Link
        to="/signup"
        data-mol-id="nav-create-account"
        className={cm.cn(cm.button({ variant: 'solid', color: 'primary', size: 'sm' }))}
      >
        {t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
      </Link>
    </>
  )
}

export function Header() {
  return (
    <AppHeader
      appName={APP_NAME}
      logoSize={LOGO_SIZE}
      fixed={false}
      themeToggle={<ThemeToggle />}
      extraActions={<LanguagePicker display="icon" />}
      userMenu={<HeaderAuthActions />}
    />
  )
}
