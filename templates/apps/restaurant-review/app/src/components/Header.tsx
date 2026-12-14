import { Link, useLocation } from 'react-router'

import { AppHeader } from '@molecule/app-header-react'
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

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
 * Signed-out header actions — a plain "Sign in" link + a "Create account"
 * pill. Public pages (About, Pricing, Terms, Privacy) share this Header, so
 * a logged-out visitor must get a path into auth rather than an account
 * panel that assumes a session.
 */
function SignedOutActions() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()
  if (isAuthPath(pathname)) return null
  return (
    <div className={cm.flex({ align: 'center', gap: 'sm' })}>
      <Link
        to="/login"
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('semibold'),
          cm.display('hidden'),
          cm.when({ from: 'sm' }).display('inline'),
          cm.textColor('on-surface'),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.transition('colors'),
        )}
      >
        {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
      </Link>
      <Link
        to="/signup"
        className={cm.cn(
          cm.sp('px', 4),
          cm.sp('py', 2),
          cm.textSize('sm'),
          cm.fontWeight('bold'),
          cm.cornerRadius('full'),
          cm.bgColor('primary'),
          cm.textColor('on-primary'),
          cm.when({ on: 'hover' }).bgColor('primary-container'),
          cm.transition('colors'),
        )}
      >
        {t('auth.signup.createAccount', {}, { defaultValue: 'Create account' })}
      </Link>
    </div>
  )
}

export function Header() {
  const isAuthenticated = useIsAuthenticated()
  return (
    <AppHeader
      appName={APP_NAME}
      logoSize={LOGO_SIZE}
      themeToggle={<ThemeToggle />}
      userMenu={isAuthenticated ? <UserMenu /> : <SignedOutActions />}
    />
  )
}
