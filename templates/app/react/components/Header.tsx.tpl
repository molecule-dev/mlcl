import { useLocation } from 'react-router'

import { AppHeader } from '@molecule/app-header-react'
import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { UserMenu as SignedInMenu } from './UserMenu.js'

export function Header() {
  const { pathname } = useLocation()
  const { isAuthenticated } = useAuth()
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <AppHeader
      appName={APP_NAME}
      logoSize={LOGO_SIZE}
      navigation={
        isAuthenticated
          ? undefined
          : {
              label: t('nav.primaryNavigation', undefined, { defaultValue: 'Primary navigation' }),
              listClassName: cm.flex({ direction: 'row', align: 'center', gap: 'sm' }),
              links: {
                '/login': {
                  children: t('auth.login.logIn', undefined, { defaultValue: 'Log in' }),
                  'aria-current': pathname === '/login' ? 'page' : undefined,
                  'data-mol-id': 'log-in',
                  className: cm.button({ variant: 'ghost', size: 'sm' }),
                },
                '/signup': {
                  children: t('auth.login.signUp', undefined, { defaultValue: 'Sign up' }),
                  'aria-current': pathname === '/signup' ? 'page' : undefined,
                  'data-mol-id': 'sign-up',
                  className: cm.button({ variant: 'solid', color: 'primary', size: 'sm' }),
                },
              },
            }
      }
      userMenu={isAuthenticated ? <SignedInMenu /> : null}
    />
  )
}
