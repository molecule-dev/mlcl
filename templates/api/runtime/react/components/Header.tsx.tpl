import type { ReactNode } from 'react'
import { useLocation } from 'react-router'

import { AppHeader, type AppHeaderNavigation } from '@molecule/app-header-react'
{{#feature auth}}
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
{{/feature}}
{{^feature auth}}
import { useTranslation } from '@molecule/app-react'
{{/feature}}
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, LOGO_SIZE } from '../branding.js'
import { type AppNavItem, getAppNavigation } from '../navigation.js'
{{#feature auth}}
import { UserMenu } from './UserMenu.js'
{{/feature}}

function isVisibleNavItem(item: AppNavItem, isAuthenticated: boolean): boolean {
  const visibility = item.visibility ?? 'public'
  if (visibility === 'auth') return isAuthenticated
  if (visibility === 'unauth') return !isAuthenticated
  return true
}

export function Header() {
  const cm = getClassMap()
  const { pathname } = useLocation()
  const { t } = useTranslation()
{{#feature auth}}
  const isAuthenticated = useIsAuthenticated()
{{/feature}}
{{^feature auth}}
  const isAuthenticated = false
{{/feature}}
  const navConfig: ReturnType<typeof getAppNavigation> & { extraActions?: ReactNode } =
    getAppNavigation(t)
  const visibleItems: ReadonlyArray<AppNavItem & { ariaLabel?: string }> = navConfig.items.filter(
    (item) => isVisibleNavItem(item, isAuthenticated),
  )
  const links: Record<string, AppHeaderNavigation['links'][string]> = {}
  for (const item of visibleItems) {
    const active = item.isActive ? item.isActive(pathname) : pathname === item.to
    links[item.to] = {
      children: item.label,
      'aria-current': active ? 'page' : undefined,
      ...(item.ariaLabel ? { 'aria-label': item.ariaLabel } : {}),
      ...(item.dataMolId ? { 'data-mol-id': item.dataMolId } : {}),
    }
  }
  const navigation: AppHeaderNavigation | undefined =
    visibleItems.length > 0
      ? {
          label: navConfig.label ?? t('appShell.primaryNav'),
          listClassName: cm.flex({ direction: 'row', align: 'center', gap: 'md' }),
          links,
        }
      : undefined

  return (
    <AppHeader
      appName={APP_NAME}
      logoSize={LOGO_SIZE}
      navigation={navigation}
      themeToggle={navConfig.themeToggle}
      extraActions={navConfig.extraActions}
{{#feature auth}}
      userMenu={<UserMenu />}
{{/feature}}
    />
  )
}
