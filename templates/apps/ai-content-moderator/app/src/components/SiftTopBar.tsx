import type { ReactNode } from 'react'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { SafeLink } from './SafeLink.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

interface Crumb {
  label: string
  to?: string
}

interface SiftCrumbsProps {
  /** Override breadcrumbs shown in the top bar. */
  crumbs?: Crumb[]
}

/**
 * Breadcrumb trail — rendered as the `brand` slot of the shell TopBar.
 * The hamburger trigger is GONE: `ResponsiveAppShell.TopBar` renders the
 * mobile menu trigger itself when a Drawer is part of the composition.
 */
export function SiftCrumbs({ crumbs }: SiftCrumbsProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()

  const trail = crumbs && crumbs.length > 0 ? crumbs : inferCrumbs(pathname, t)

  return (
    <nav
      className={cm.cn(
        cm.flex({ align: 'center' }),
        cm.gap(2),
        cm.textSize('sm'),
        cm.fontWeight('medium'),
        'font-inter',
        cm.minW(0),
      )}
      aria-label={t('topbar.breadcrumbs', {}, { defaultValue: 'Breadcrumbs' })}
    >
      {trail.map((crumb, idx) => {
        const isLast = idx === trail.length - 1
        return (
          <span key={`${crumb.label}-${idx}`} className={cm.flex({ align: 'center' })}>
            {idx > 0 && (
              <span className={cm.cn(cm.sp('mx', 2), cm.textColor('foreground-tertiary'))}>/</span>
            )}
            {!isLast && crumb.to ? (
              <SafeLink
                to={crumb.to}
                className={cm.cn(
                  cm.textColor('foreground-secondary'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                  cm.whiteSpace('nowrap'),
                )}
              >
                {crumb.label}
              </SafeLink>
            ) : (
              <span
                className={cm.cn(
                  cm.textColor('primary'),
                  cm.fontWeight('bold'),
                  cm.borderWidth(2, 'bottom'),
                  cm.borderColor('primary'),
                  cm.sp('pb', 5),
                  cm.textTruncate,
                  cm.maxW({ vw: 38 }),
                  cm.when({ from: 'md' }).maxW('none'),
                )}
              >
                {crumb.label}
              </span>
            )}
          </span>
        )
      })}
    </nav>
  )
}

interface SiftTopBarActionsProps {
  /** Right-side actions (e.g. filter toggle, "New rule" button). */
  actions?: ReactNode
  /** Show the search input on the left of actions. */
  showSearch?: boolean
}

/**
 * Trailing top-bar content — search, page actions, notifications, theme and
 * user menu — rendered as the `actions` slot of the shell TopBar.
 */
export function SiftTopBarActions({ actions, showSearch = true }: SiftTopBarActionsProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()

  const listRoute = useListRoute({ filters: { q: {} } })
  const [query, setQuery] = useState(listRoute.filters.q ?? '')

  return (
    <>
      {showSearch && (
        <form
          role="search"
          className={cm.cn(
            cm.position('relative'),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('block'),
          )}
          onSubmit={(event) => {
            event.preventDefault()
            const q = query.trim()
            navigate(q ? `/queue?q=${encodeURIComponent(q)}` : '/queue')
          }}
        >
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('foreground-tertiary'),
              cm.textSize({ px: 20 }),
              cm.pointerEvents('none'),
            )}
          >
            search
          </span>
          <input
            type="search"
            data-mol-id="topbar-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t(
              'topbar.searchHint',
              {},
              { defaultValue: 'Search queue, rules, users…' },
            )}
            aria-label={t('common.search', {}, { defaultValue: 'Search' })}
            className={cm.cn(
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.sp('py', 2),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(2, 'bottom'),
              cm.borderColor('transparent'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.outline('none'),
              cm.textSize('sm'),
              cm.w(40),
              cm.when({ from: 'lg' }).w(64),
              cm.transition('colors'),
              'font-inter',
              cm.textColor('on-surface'),
              cm.cornerRadius('md'),
            )}
          />
        </form>
      )}
      {actions}
      <SafeLink
        to="/notifications"
        data-mol-id="nav-notifications"
        className={cm.cn(
          cm.textColor('foreground-secondary'),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.transition('colors'),
          cm.sp('p', 1),
        )}
        aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
      >
        <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }))}>
          notifications
        </span>
      </SafeLink>
      {/* Styled hosts for the shared controls — bare, they read as unstyled
          browser widgets bolted onto the styled console top bar. */}
      <div
        className={cm.cn(
          cm.textColor('foreground-secondary'),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.transition('colors'),
          cm.cornerRadius('md'),
        )}
      >
        <ThemeToggle />
      </div>
      <div
        className={cm.cn(
          cm.textColor('foreground-secondary'),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.transition('colors'),
          cm.cornerRadius('md'),
        )}
      >
        <UserMenu />
      </div>
    </>
  )
}

function inferCrumbs(pathname: string, t: ReturnType<typeof useTranslation>['t']): Crumb[] {
  const root: Crumb = {
    label: t('sidebar.brand', { appName: APP_NAME }, { defaultValue: '{{appName}} Console' }),
    to: '/dashboard',
  }
  if (pathname === '/dashboard') {
    return [root, { label: t('nav.dashboard', {}, { defaultValue: 'Dashboard' }) }]
  }
  if (pathname.startsWith('/queue')) {
    const trail: Crumb[] = [
      root,
      { label: t('sidebar.queue', {}, { defaultValue: 'Queue' }), to: '/queue' },
    ]
    if (pathname !== '/queue') {
      trail.push({
        label: t('topbar.review', {}, { defaultValue: 'Review' }),
      })
    }
    return trail
  }
  if (pathname.startsWith('/rules')) {
    return [root, { label: t('sidebar.rules', {}, { defaultValue: 'Rules' }) }]
  }
  if (pathname.startsWith('/analytics')) {
    return [root, { label: t('nav.analytics', {}, { defaultValue: 'Analytics' }) }]
  }
  if (pathname.startsWith('/settings')) {
    return [root, { label: t('nav.settings', {}, { defaultValue: 'Settings' }) }]
  }
  if (pathname.startsWith('/profile')) {
    return [root, { label: t('nav.profile', {}, { defaultValue: 'Profile' }) }]
  }
  if (pathname.startsWith('/notifications')) {
    return [root, { label: t('settings.notifications', {}, { defaultValue: 'Notifications' }) }]
  }
  return [root]
}
