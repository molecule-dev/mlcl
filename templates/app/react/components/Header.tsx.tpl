import { useLocation } from 'react-router'

import { AppHeader } from '@molecule/app-header-react'
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { UserMenu } from './UserMenu.js'

export function Header() {
  const { pathname } = useLocation()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()

  return (
    <AppHeader
      appName={APP_NAME}
      logoSize={LOGO_SIZE}
      navigation={
        isAuthenticated
          ? {
              label: t('appShell.primaryNav'),
              links: {
                '/': {
                  children: t('nav.dashboard'),
                  'aria-current': pathname === '/' ? 'page' : undefined,
                },
              },
            }
          : undefined
      }
      userMenu={<UserMenu />}
    />
  )
}
