import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useTheme, useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { UserMenu } from './UserMenu.js'

export type TopNavBarProps = {
  /** When set, replaces the default “Dashboard” crumb (e.g. course lesson breadcrumb). */
  contextCrumb?: string
}

function TopNavBar({ contextCrumb }: TopNavBarProps = {}) {
  const cm = getClassMap()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { theme, setTheme } = useTheme()
  const handleThemeToggle = () => setTheme(theme?.mode === 'dark' ? 'light' : 'dark')

  const listRoute = useListRoute({ filters: { q: {} } })
  const [search, setSearch] = useState(listRoute.filters.q ?? '')
  return (
    <header
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.sp('px', 8),
        cm.h(16),
        cm.position('fixed'),
        cm.offset('top', 0),
        cm.offset('left', 0),
        cm.when({ from: 'md' }).offset('left', { px: 260 }),
        cm.offset('right', 0),
        cm.bgColor('surface', 80),
        cm.backdropBlur('md'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('border'),
        cm.zIndex(40),
        cm.display('hidden'),
        cm.when({ from: 'md' }).display('flex'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 2 }),
          cm.textSize('sm'),
          cm.textColor('foreground-secondary'),
          cm.minW(0),
          cm.flexFactor(1),
          cm.sp('pr', 4),
        )}
      >
        <span
          className={cm.cn(cm.fontWeight('medium'), cm.textColor('foreground'), cm.textTruncate)}
          title={contextCrumb}
        >
          {contextCrumb ?? t('nav.dashboard', {}, { defaultValue: 'Dashboard' })}
        </span>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 6 }))}>
        <div className={cm.cn(cm.position('relative'), 'group')}>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('foreground-tertiary'),
              cm.when({ group: 'focus-within' }).textColor('primary-container'),
              cm.transition('colors'),
            )}
          >
            search
          </span>
          <input
            aria-label={t(
              'topNavBar.search',
              {},
              { defaultValue: 'Search courses, lessons, and more...' },
            )}
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.sp('py', 2),
              cm.w(64),
              cm.roundedFull,
              cm.bgColor('surface-container-low'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.transition('all'),
              cm.outline('none'),
            )}
            placeholder={t(
              'topNavBar.search',
              {},
              { defaultValue: 'Search courses, lessons, and more...' },
            )}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && search.trim()) {
                navigate(`/courses?q=${encodeURIComponent(search.trim())}`)
              }
            }}
          />
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
          <button
            className={cm.cn(
              cm.sp('p', 2),
              cm.roundedFull,
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.transition('colors'),
              cm.position('relative'),
            )}
            data-mol-id="btn-notifications"
            aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
            onClick={() => navigate('/notifications')}
          >
            <span className={cm.cn('material-symbols-outlined')}>notifications</span>
            <span
              className={cm.cn(
                cm.w(2),
                cm.h(2),
                cm.roundedFull,
                cm.position('absolute'),
                cm.offset('top', 2),
                cm.offset('right', 2),
                cm.bgColor('error'),
                cm.borderWidth(2),
                cm.borderColor('surface'),
              )}
            ></span>
          </button>
          <button
            className={cm.cn(
              cm.sp('p', 2),
              cm.roundedFull,
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.transition('colors'),
            )}
            data-mol-id="btn-theme-toggle"
            aria-label={t('theme.toggle', {}, { defaultValue: 'Toggle theme' })}
            onClick={handleThemeToggle}
          >
            <span className={cm.cn('material-symbols-outlined')}>
              {theme?.mode === 'dark' ? 'light_mode' : 'dark_mode'}
            </span>
          </button>
          <UserMenu />
        </div>
      </div>
    </header>
  )
}
export default TopNavBar
export { TopNavBar }
