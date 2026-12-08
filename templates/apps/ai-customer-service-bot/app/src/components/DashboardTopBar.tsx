/**
 * Dashboard top-bar CONTENT — breadcrumbs (left) and search/notifications/
 * help actions (right), rendered into `<ResponsiveAppShell.TopBar>` slots by
 * `RapportLayout`.
 *
 * The hamburger button, the mobile drawer overlay and its open state are
 * GONE: `ResponsiveAppShell.TopBar` renders the menu trigger itself and the
 * shell owns the drawer, the escape/backdrop handling and the auto-close on
 * navigation.
 */
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/** Current-page breadcrumb labels — keys match the SideNavLinks nav items. */
const PAGE_LABELS: Array<{ prefix: string; labelKey: string; labelDefault: string }> = [
  { prefix: '/dashboard', labelKey: 'sideNavBar.dashboard', labelDefault: 'Dashboard' },
  { prefix: '/conversations', labelKey: 'sideNavBar.conversations', labelDefault: 'Conversations' },
  { prefix: '/knowledge', labelKey: 'sideNavBar.knowledge', labelDefault: 'Knowledge' },
  { prefix: '/analytics', labelKey: 'sideNavBar.analytics', labelDefault: 'Analytics' },
  { prefix: '/settings', labelKey: 'sideNavBar.settings', labelDefault: 'Settings' },
  { prefix: '/profile', labelKey: 'sideNavBar.profile', labelDefault: 'Profile' },
  { prefix: '/notifications', labelKey: 'settings.notifications', labelDefault: 'Notifications' },
]

/** Left cluster — breadcrumb trail (desktop) and page title (mobile). */
export function DashboardBreadcrumbs() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const location = useLocation()
  const currentPage =
    PAGE_LABELS.find((p) => location.pathname.startsWith(p.prefix)) ?? PAGE_LABELS[0]

  return (
    <div className={cm.flex({ align: 'center', gap: 4 })}>
      <nav
        className={cm.cn(
          cm.flex({ align: 'center', gap: 2 }),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('flex'),
          cm.textColor('on-background', 60),
        )}
      >
        <span>{t('dashboardTopBar.support', {}, { defaultValue: 'Support' })}</span>
        <span
          className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
          data-icon="chevron_right"
        >
          chevron_right
        </span>
        <span
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.textColor('primary'),
            cm.when({ dark: true }).textColor('primary-container'),
          )}
        >
          {t(currentPage.labelKey, {}, { defaultValue: currentPage.labelDefault })}
        </span>
      </nav>
      <span
        className={cm.cn(
          cm.textSize('lg'),
          cm.hiddenFrom('md'),
          cm.fontWeight('black'),
          cm.textColor('primary'),
          cm.when({ dark: true }).textColor('primary-container'),
        )}
      >
        {t(currentPage.labelKey, {}, { defaultValue: currentPage.labelDefault })}
      </span>
    </div>
  )
}

/** Right cluster — knowledge search, notifications link, help button. */
export function DashboardTopBarActions() {
  const [search, setSearch] = useState('')
  const navigate = useNavigate()
  const { t } = useTranslation()
  const cm = getClassMap()

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const term = search.trim()
    if (term) {
      navigate(`/knowledge?q=${encodeURIComponent(term)}`)
    }
  }

  return (
    <div className={cm.flex({ align: 'center', gap: 6 })}>
      <form
        onSubmit={handleSearchSubmit}
        className={cm.cn(
          cm.w(64),
          cm.position('relative'),
          cm.display('hidden'),
          cm.when({ from: 'sm' }).display('block'),
        )}
        data-mol-id="topbar-search-form"
      >
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.position('absolute'),
            cm.offset('left', 3),
            cm.offset('top', '1/2'),
            cm.translateY('-1/2'),
            cm.textColor('outline-variant'),
            cm.pointerEvents('none'),
          )}
          data-icon="search"
        >
          search
        </span>
        <input
          data-mol-id="topbar-search"
          className={cm.cn(
            cm.w('full'),
            cm.roundedFull,
            cm.sp('py', 2),
            cm.sp('pl', 10),
            cm.sp('pr', 4),
            cm.textSize('sm'),
            cm.bgColor('surface-container-low'),
            cm.borderStyle('none'),
            cm.textColor('on-surface'),
            cm.when({ on: 'focus' }).ring(2),
            cm.when({ on: 'focus' }).ringColor('primary', 30),
            cm.when({ on: 'focus' }).bgColor('surface-container-lowest'),
            cm.transition('all'),
            cm.when({ part: 'placeholder' }).textColor('outline'),
          )}
          placeholder={t(
            'dashboardTopBar.searchPlaceholder',
            {},
            { defaultValue: 'Search knowledge…' },
          )}
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </form>
      <Link
        data-mol-id="nav-notifications"
        to="/notifications"
        aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
        className={cm.cn(
          cm.textColor('on-background', 60),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.when({ dark: true, on: 'hover' }).textColor('primary-container'),
          cm.transition('colors'),
          'subtle',
          cm.scale(95),
          cm.duration(200),
        )}
      >
        <span className="material-symbols-outlined" data-icon="notifications">
          notifications
        </span>
      </Link>
      <button
        data-mol-id="topbar-help"
        aria-label={t('dashboardTopBar.helpAria', {}, { defaultValue: 'Help' })}
        className={cm.cn(
          cm.textColor('on-background', 60),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.when({ dark: true, on: 'hover' }).textColor('primary-container'),
          cm.transition('colors'),
          'subtle',
          cm.scale(95),
          cm.duration(200),
        )}
        type="button"
        onClick={() => navigate('/knowledge')}
      >
        <span className="material-symbols-outlined" data-icon="help_outline">
          help_outline
        </span>
      </button>
    </div>
  )
}
