import { lazy, Suspense } from 'react'
import { Link, useLocation } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { usePanelClose, UserMenu as MoleculeUserMenu } from '@molecule/app-ui-react'

const AUTH_PATHS = new Set(['/login', '/signup', '/forgot-password', '/reset-password'])

function isAuthPath(pathname: string): boolean {
  const normalized =
    pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
  return AUTH_PATHS.has(normalized)
}

const SettingsPanel = lazy(() =>
  import('./SettingsPanel.js').then((m) => ({ default: m.SettingsPanel })),
)

function UserMenuPanel() {
  return (
    <Suspense fallback={null}>
      <SettingsPanel onClose={usePanelClose()} />
    </Suspense>
  )
}

/** Sign in / Create account links shown to signed-out visitors on public pages. */
function SignedOutLinks() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div className={cm.flex({ align: 'center', gap: 'sm' })}>
      <Link
        to="/login"
        data-mol-id="nav-sign-in"
        className={cm.cn(
          cm.sp('px', 3),
          cm.sp('py', 2),
          cm.textSize('sm'),
          cm.fontWeight('semibold'),
          cm.cornerRadius('lg'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textColor('on-surface'),
          cm.transition('colors'),
        )}
      >
        {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
      </Link>
      <Link
        to="/signup"
        data-mol-id="nav-create-account"
        className={cm.cn(
          cm.sp('px', 3),
          cm.sp('py', 2),
          cm.textSize('sm'),
          cm.fontWeight('bold'),
          cm.cornerRadius('lg'),
          cm.bgColor('primary'),
          cm.textColor('on-primary'),
          cm.when({ on: 'hover' }).opacity(90),
          cm.transition('opacity'),
        )}
      >
        {t('login.createAccount', {}, { defaultValue: 'Create a workspace' })}
      </Link>
    </div>
  )
}

export function UserMenu() {
  const isAuthenticated = useIsAuthenticated()
  const { pathname } = useLocation()
  if (!isAuthenticated && isAuthPath(pathname)) return null
  if (!isAuthenticated) return <SignedOutLinks />
  return (
    // Left-sidebar trigger: the panel opens adjacent to it, not across the screen.
    <MoleculeUserMenu side="left">
      <UserMenuPanel />
    </MoleculeUserMenu>
  )
}
