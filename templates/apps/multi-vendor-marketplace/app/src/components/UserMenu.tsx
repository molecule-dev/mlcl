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
  const cm = getClassMap()
  const { t } = useTranslation()
  const close = usePanelClose()
  return (
    <>
      <div className={cm.cn(cm.sp('px', 6), cm.sp('pt', 6))}>
        <Link
          to="/settings"
          onClick={close}
          data-mol-id="user-menu-settings-link"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden>
            tune
          </span>
          {t('userMenu.marketplaceSettings', {}, { defaultValue: 'Marketplace settings' })}
        </Link>
      </div>
      <Suspense fallback={null}>
        <SettingsPanel onClose={close} />
      </Suspense>
    </>
  )
}

export function UserMenu() {
  const isAuthenticated = useIsAuthenticated()
  const { pathname } = useLocation()
  const cm = getClassMap()
  const { t } = useTranslation()
  if (!isAuthenticated && isAuthPath(pathname)) return null

  // Public pages (Catalog, product/vendor pages, About, Terms, Privacy)
  // share this header — give logged-out visitors auth entry points instead
  // of an account panel they can't use.
  if (!isAuthenticated) {
    return (
      <div className={cm.flex({ align: 'center', gap: 'sm' })}>
        <Link
          to="/login"
          data-mol-id="nav-sign-in"
          className={cm.cn(
            cm.flex({ align: 'center' }),
            cm.sp('px', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.minH({ px: 40 }),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
        </Link>
        <Link
          to="/signup"
          data-mol-id="nav-create-account"
          className={cm.cn(
            cm.flex({ align: 'center' }),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.roundedFull,
            cm.minH({ px: 40 }),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary-dark'),
            cm.transition('colors'),
          )}
        >
          {t('landing.nav.signUp', {}, { defaultValue: 'Join' })}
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
