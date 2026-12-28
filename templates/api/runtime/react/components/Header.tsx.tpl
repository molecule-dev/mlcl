import { useLocation } from 'react-router'

import { AppHeader } from '@molecule/app-header-react'
{{#feature auth}}
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
{{/feature}}
{{^feature auth}}
import { useTranslation } from '@molecule/app-react'
{{/feature}}
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
{{#feature auth}}
import { UserMenu } from './UserMenu.js'
{{/feature}}

export function Header() {
  const cm = getClassMap()
  const { pathname } = useLocation()
  const { t } = useTranslation()
{{#feature auth}}
  const isAuthenticated = useIsAuthenticated()

  return (
    <AppHeader
      appName={APP_NAME}
      logoSize={LOGO_SIZE}
      navigation={
        isAuthenticated
          ? {
              label: t('appShell.primaryNav'),
              listClassName: cm.flex({ direction: 'row', align: 'center', gap: 'md' }),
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
{{/feature}}
{{^feature auth}}

  return (
    <AppHeader
      appName={APP_NAME}
      logoSize={LOGO_SIZE}
      navigation={{
        label: t('appShell.primaryNav'),
        listClassName: cm.flex({ direction: 'row', align: 'center', gap: 'md' }),
        links: {
          '/': {
            children: t('nav.dashboard'),
            'aria-current': pathname === '/' ? 'page' : undefined,
          },
        },
      }}
    />
  )
{{/feature}}
}
