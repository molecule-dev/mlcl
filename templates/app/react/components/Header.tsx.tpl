import { useLocation } from 'react-router'

import { AppHeader } from '@molecule/app-header-react'
import { useTranslation } from '@molecule/app-react'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { UserMenu } from './UserMenu.js'

export function Header() {
  const { pathname } = useLocation()
  const { t } = useTranslation()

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
        },
      }}
      userMenu={<UserMenu />}
    />
  )
}
