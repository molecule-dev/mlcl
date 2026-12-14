import { Link, useLocation } from 'react-router'

import { AppHeader } from '@molecule/app-header-react'
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, BRAND_COLOR, LOGO_SIZE } from '../branding.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

const AUTH_PATHS = new Set(['/login', '/signup', '/forgot-password', '/reset-password'])

function isAuthPath(pathname: string): boolean {
  const normalized =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  return AUTH_PATHS.has(normalized)
}

/**
 * Public-page header user area: the authenticated account menu when signed
 * in, or Sign in / Request access links for anonymous visitors. Without the
 * signed-out branch a logged-out visitor on /about, /pricing, /terms, or
 * /privacy would see a "Guest" account card that opens the settings/logout
 * drawer.
 */
function HeaderUserArea() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  const { pathname } = useLocation()
  if (isAuthenticated) return <UserMenu />
  if (isAuthPath(pathname)) return null

  return (
    <div className={cm.flex({ align: 'center', gap: 'sm' })}>
      <Link
        to="/login"
        className={cm.cn(
          // Inline padding gives the text link a ~40px tall tap target on
          // touch screens without changing its visual size.
          cm.display('inline-flex'),
          cm.alignItems('center'),
          cm.sp('px', 2),
          cm.sp('py', 2),
          cm.sp('my', -2),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textColor('on-surface'),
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
          cm.cornerRadius('md'),
          cm.textSize('sm'),
          cm.fontWeight('semibold'),
          cm.transition('all'),
          cm.when({ on: 'hover' }).opacity(90),
        )}
        style={{ backgroundColor: BRAND_COLOR, color: 'var(--color-on-primary, #ffffff)' }}
      >
        {t('login.signUp', {}, { defaultValue: 'Request access' })}
      </Link>
    </div>
  )
}

export function Header() {
  return (
    <AppHeader
      appName={APP_NAME}
      logoSize={LOGO_SIZE}
      fixed={false}
      themeToggle={<ThemeToggle />}
      userMenu={<HeaderUserArea />}
    />
  )
}
