import { useMemo } from 'react'

import type { CommandGroup, CommandPage } from '@molecule/app-command-palette'
import { useKeyboardShortcut } from '@molecule/app-keyboard-shortcuts-react'
import { useNavigate, useTranslation } from '@molecule/app-react'

import { CommandPalette, formatShortcut } from './CommandPalette.js'

/** Global shortcut for "Create project" — also shown next to that command. */
const NEW_PROJECT_KEYS = 'shift+n'

/**
 * The app's command palette: navigation, actions, and a nested "Change
 * language" page. Mount it ONCE in the app shell (top bar or layout), inside
 * the router — `useNavigate()` needs the router context.
 *
 * Patterns to keep when you adapt it:
 * - Labels go through `t()` BEFORE they reach the palette; it never translates.
 * - `keywords` widen fuzzy search ("billing" finds "Plan & invoices").
 * - A `shortcut` label is shown ONLY for a combo that is really bound — this
 *   file binds `NEW_PROJECT_KEYS` with `useKeyboardShortcut` and labels it with
 *   the same `formatShortcut()` the trigger uses.
 * - `onSelect` returning a page id (`'language'`) drills into that page;
 *   returning nothing runs the action and closes the palette.
 * - `groups` and `pages` are memoized; a new array every render would re-sync
 *   (groups) or rebuild (pages) the palette on every keystroke.
 */
export function AppCommandPalette() {
  const { t, locale, locales, setLocale } = useTranslation()
  const navigate = useNavigate()

  useKeyboardShortcut(NEW_PROJECT_KEYS, () => navigate('/projects/new'), {
    description: t('commandPalette.actions.newProject', undefined, {
      defaultValue: 'Create project',
    }),
  })

  const groups = useMemo<CommandGroup[]>(
    () => [
      {
        id: 'navigation',
        label: t('commandPalette.groups.navigation', undefined, { defaultValue: 'Go to' }),
        priority: 2,
        commands: [
          {
            id: 'go-dashboard',
            label: t('commandPalette.nav.dashboard', undefined, { defaultValue: 'Dashboard' }),
            keywords: ['home', 'overview'],
            onSelect: () => navigate('/dashboard'),
          },
          {
            id: 'go-projects',
            label: t('commandPalette.nav.projects', undefined, { defaultValue: 'Projects' }),
            onSelect: () => navigate('/projects'),
          },
          {
            id: 'go-settings',
            label: t('commandPalette.nav.settings', undefined, { defaultValue: 'Settings' }),
            keywords: ['preferences', 'account', 'profile'],
            onSelect: () => navigate('/settings'),
          },
          {
            id: 'go-billing',
            label: t('commandPalette.nav.billing', undefined, {
              defaultValue: 'Plan & invoices',
            }),
            keywords: ['billing', 'subscription', 'payment', 'upgrade'],
            onSelect: () => navigate('/settings/billing'),
          },
        ],
      },
      {
        id: 'actions',
        label: t('commandPalette.groups.actions', undefined, { defaultValue: 'Actions' }),
        priority: 1,
        commands: [
          {
            id: 'new-project',
            label: t('commandPalette.actions.newProject', undefined, {
              defaultValue: 'Create project',
            }),
            keywords: ['add', 'new'],
            shortcut: formatShortcut(NEW_PROJECT_KEYS, t),
            onSelect: () => navigate('/projects/new'),
          },
          {
            id: 'copy-link',
            label: t('commandPalette.actions.copyLink', undefined, {
              defaultValue: 'Copy link to this page',
            }),
            keywords: ['share', 'url'],
            onSelect: () => {
              void navigator.clipboard?.writeText(window.location.href)
            },
          },
          {
            id: 'change-language',
            label: t('commandPalette.actions.changeLanguage', undefined, {
              defaultValue: 'Change language…',
            }),
            keywords: ['locale', 'translate', 'language'],
            // Returning a page id opens that nested page instead of closing.
            onSelect: () => 'language',
          },
        ],
      },
    ],
    [t, navigate],
  )

  const pages = useMemo<CommandPage[]>(
    () => [
      {
        id: 'language',
        label: t('commandPalette.language.title', undefined, { defaultValue: 'Change language' }),
        placeholder: t('commandPalette.language.placeholder', undefined, {
          defaultValue: 'Search languages…',
        }),
        groups: [
          {
            id: 'languages',
            label: t('commandPalette.language.group', undefined, { defaultValue: 'Languages' }),
            commands: locales.map((option) => ({
              id: `locale-${option.code}`,
              label: option.nativeName ?? option.name,
              keywords: [option.name, option.code],
              disabled: option.code === locale,
              onSelect: () => {
                void setLocale(option.code)
              },
            })),
          },
        ],
      },
    ],
    [t, locale, locales, setLocale],
  )

  return <CommandPalette groups={groups} pages={pages} />
}

export default AppCommandPalette
