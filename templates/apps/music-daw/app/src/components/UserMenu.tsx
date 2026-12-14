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

export function UserMenu({ side }: { side?: 'left' | 'right' }) {
  const cm = getClassMap()
  const isAuthenticated = useIsAuthenticated()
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
    // Trigger ships 26px tall from the shared bundle — pad it to a 40px
    // touch target here (fleet-known gap; the className composes onto the
    // trigger button without changing its icon or layout).
    <MoleculeUserMenu className={cm.cn(cm.minH({ px: 40 }), cm.minW({ px: 40 }))} side={side}>
      <UserMenuPanel />
    </MoleculeUserMenu>
  )
}
