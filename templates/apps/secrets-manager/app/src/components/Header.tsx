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
 * Signed-out affordances for the shared public-page header — mirrors the
 * Landing hero's Sign in / Create account buttons so logged-out visitors
 * on /pricing, /about, /privacy, /terms get a real auth entry point
 * instead of the (empty) signed-in user panel.
 */
function SignedOutActions() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()
  if (isAuthPath(pathname)) return null
  return (
    <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
      <Link
        to="/login"
        className={cm.cn(
          cm.display('inline-flex'),
          cm.h(8),
          cm.alignItems('center'),
          cm.cornerRadius('default'),
          cm.borderWidth(),
          cm.borderColor('border'),
          cm.bgColor('surface'),
          cm.sp('px', 3),
          cm.fontFamily('headline'),
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          'text-text',
          cm.transition('colors'),
          cm.when({ on: 'hover' }).borderColor('primary'),
          cm.when({ on: 'hover' }).textColor('primary'),
        )}
      >
        {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
      </Link>
      <Link
        to="/signup"
        className={cm.cn(
          cm.display('inline-flex'),
          cm.h(8),
          cm.alignItems('center'),
          cm.cornerRadius('default'),
          cm.bgColor('primary'),
          cm.sp('px', 3),
          cm.fontFamily('headline'),
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textColor('on-primary'),
          cm.transition('colors'),
          cm.when({ on: 'hover' }).bgColor('primary', 90),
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
      fixed={false}
      themeToggle={<ThemeToggle />}
      userMenu={isAuthenticated ? <UserMenu /> : <SignedOutActions />}
    />
  )
}
