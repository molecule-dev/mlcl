import type { ReactNode } from 'react'

import type { UseTranslationResult } from '@molecule/app-react'

/** Visibility rule for a navigation link or user menu action. */
export type NavVisibility = 'public' | 'auth' | 'unauth'

{{#feature auth}}
/** A single navigation item rendered by `Header` or `UserMenu`. */
{{/feature}}
{{^feature auth}}
/** A single navigation item rendered by `Header`. */
{{/feature}}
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

{{#feature auth}}
/** Application-owned navigation and header configuration consumed by `Header` and `UserMenu`. */
{{/feature}}
{{^feature auth}}
/** Application-owned navigation and header configuration consumed by `Header`. */
{{/feature}}
export interface AppNavigationConfig {
  /** Accessible name for the primary `<nav>` landmark. Defaults to `t('appShell.primaryNav')`. */
  label?: string
  /** Primary navigation links rendered inside `<AppHeader>`. */
  items: readonly AppNavItem[]
{{#feature auth}}
  /** Additional auth route paths where `UserMenu` omits Log in / Sign up controls. */
  extraAuthPaths?: readonly string[]
  /** Optional action links rendered inside `UserMenu` for signed-in users. */
  userMenuActions?: readonly AppNavItem[]
{{/feature}}
  /** Optional theme toggle override passed to `<AppHeader>` (`null` hides the toggle). */
  themeToggle?: ReactNode
}

{{#feature auth}}
/**
 * Return the application's navigation links, extra auth paths, user menu actions,
 * and optional theme toggle override. Edit this file instead of `Header.tsx` or `UserMenu.tsx`.
 */
{{/feature}}
{{^feature auth}}
/**
 * Return the application's navigation links and optional theme toggle override.
 * Edit this file instead of `Header.tsx`.
 */
{{/feature}}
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
