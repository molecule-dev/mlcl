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
 * Shared header for the public/content pages (Landing uses its own inline
 * header). Signed-in visitors get the {@link UserMenu} drawer; signed-out
 * visitors get Sign in / Start free links so an anonymous visitor never
 * sees the account/billing/sign-out panel. Mirrors Landing's auth branch.
 */
export function Header() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const { pathname } = useLocation()
  const onAuthPage = isAuthPath(pathname)

  return (
    <AppHeader
      appName={APP_NAME}
      logoSize={LOGO_SIZE}
      themeToggle={<ThemeToggle />}
      userMenu={
        isAuthenticated ? (
          <UserMenu />
        ) : onAuthPage ? null : (
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            <Link
              to="/login"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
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
                cm.sp('px', 5),
                cm.h(10),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.cornerRadius('full'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                cm.transition('colors'),
              )}
            >
              {t('common.startFree', {}, { defaultValue: 'Start free' })}
            </Link>
          </div>
        )
      }
    />
  )
}
