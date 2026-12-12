import { useLocation, useMatch } from 'react-router'

import { AppHeader } from '@molecule/app-header-react'
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { UserMenu } from './UserMenu.js'

export function Header() {
  const cm = getClassMap()
  const { pathname } = useLocation()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const isSettings = useMatch('/settings')

  return (
    <AppHeader
      appName={APP_NAME}
      logoSize={LOGO_SIZE}
      navigation={{
        label: t('appShell.primaryNav'),
        links: {
          '/': {
            children: t('nav.dashboard'),
            'aria-current': pathname === '/' ? 'page' : undefined,
          },
          ...(isAuthenticated
            ? {
                '/settings': {
                  'aria-current': isSettings ? 'page' : undefined,
                  'data-mol-id': 'nav-account',
                  className: cm.link,
                  children: t('settings.account'),
                },
              }
            : {}),
        },
      }}
      userMenu={<UserMenu />}
    />
  )
}
