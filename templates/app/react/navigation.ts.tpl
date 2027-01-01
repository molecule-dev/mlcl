import type { ReactNode } from 'react'

import type { UseTranslationResult } from '@molecule/app-react'

/** Visibility rule for a navigation link or user menu action. */
export type NavVisibility = 'public' | 'auth' | 'unauth'

/** A single navigation item rendered by `Header` or `UserMenu`. */
export interface AppNavItem {
  /** Router destination path (for example `'/'`, `'/items'`, or `'/editor'`). */
  to: string
  /** Visible translated label for the link. */
  label: string
  /** Who sees this item: `'public'` (everyone), `'auth'` (signed-in), or `'unauth'` (guests). */
  visibility?: NavVisibility
  /** Optional active-state matcher; defaults to exact pathname match. */
  isActive?: (pathname: string) => boolean
  /** Optional `data-mol-id` attribute for stable selectors. */
  dataMolId?: string
}

/** Application-owned navigation and header configuration consumed by `Header` and `UserMenu`. */
export interface AppNavigationConfig {
  /** Accessible name for the primary `<nav>` landmark. Defaults to `t('appShell.primaryNav')`. */
  label?: string
  /** Primary navigation links rendered inside `<AppHeader>`. */
  items: readonly AppNavItem[]
  /** Additional auth route paths where `UserMenu` omits Log in / Sign up controls. */
  extraAuthPaths?: readonly string[]
  /** Optional action links rendered inside `UserMenu` for signed-in users. */
  userMenuActions?: readonly AppNavItem[]
  /** Optional theme toggle override passed to `<AppHeader>` (`null` hides the toggle). */
  themeToggle?: ReactNode
}

/**
 * Return the application's navigation links, extra auth paths, user menu actions,
 * and optional theme toggle override. Edit this file instead of `Header.tsx` or `UserMenu.tsx`.
 */
export function getAppNavigation(t: UseTranslationResult['t']): AppNavigationConfig {
  return {
    label: t('appShell.primaryNav'),
    items: [
      {
        to: '/',
        label: t('nav.dashboard'),
{{#feature auth}}
        visibility: 'auth',
{{/feature}}
{{^feature auth}}
        visibility: 'public',
{{/feature}}
      },
    ],
  }
}
