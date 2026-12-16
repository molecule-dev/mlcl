import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth, useTranslation } from '@molecule/app-react'
import { Button, Modal } from '@molecule/app-ui-react-native'
import { getClassMap } from '@molecule/app-ui'
import { Icon } from './Icon.js'
import { SettingsPanel } from './SettingsPanel.js'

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

export function UserMenu() {
  const cm = getClassMap()
  const { isAuthenticated } = useAuth()
  const { pathname } = useLocation()
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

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
    <>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        aria-label={t('userMenu.open')}
        data-mol-id="user-menu"
      >
        <Icon name="user" size={20} />
      </Button>
      <Modal open={open} onClose={() => setOpen(false)} className={cm.drawer}>
        <SettingsPanel onClose={() => setOpen(false)} />
      </Modal>
    </>
  )
}
