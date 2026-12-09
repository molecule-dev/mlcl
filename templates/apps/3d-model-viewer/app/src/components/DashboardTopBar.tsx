import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { UserMenu } from './UserMenu.js'

function DashboardTopBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')

  return (
    <header
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('px', 8),
        cm.w('full'),
        // md+ page chrome inside the shell's Content — sticky within the
        // scroll; the shell's mobile TopBar replaces it below the breakpoint.
        cm.display('hidden'),
        cm.when({ from: 'md' }).display('flex'),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.h({ px: 56 }),
        cm.zIndex(20),
        cm.bgColor('surface', 80),
        cm.when({ dark: true }).bgColor('surface-container-lowest', 80),
        cm.backdropBlur('xl'),
      )}
    >
      {/* Search Bar Area (on_left) */}
      <div
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.sp('px', 4),
          cm.sp('py', 2),
          cm.w(36),
          cm.when({ from: 'sm' }).w(52),
          cm.when({ from: 'md' }).w(64),
          cm.bgColor('surface-container-low'),
          cm.cornerRadius('xl'),
          cm.when({ on: 'hover' }).bgColor('surface-container-high'),
          cm.transition('colors'),
          cm.minW(0),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mr', 2),
            cm.iconGlyphFont,
            cm.textColor('secondary'),
          )}
        >
          search
        </span>
        <input
          className={cm.cn(
            cm.textSize('sm'),
            cm.w('full'),
            cm.sp('p', 0),
            cm.bgColor('transparent'),
            cm.borderStyle('none'),
            cm.when({ on: 'focus' }).ring(0),
            cm.when({ part: 'placeholder' }).textColor('secondary'),
            cm.textColor('on-surface'),
          )}
          aria-label={t('dashboardTopBar.searchLabel', {}, { defaultValue: 'Search models' })}
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            // Enter jumps to the library with the query applied — the
            // dashboard itself only shows a "recent" slice.
            if (e.key === 'Enter' && search.trim()) {
              navigate(`/models?q=${encodeURIComponent(search.trim())}`)
            }
          }}
        />
      </div>
      {/* Trailing Actions & Profile */}
      <div className={cm.flex({ align: 'center', gap: 4 })}>
        <Link
          to="/notifications"
          aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
          className={cm.cn(
            cm.textColor('foreground-secondary'),
            cm.when({ on: 'hover' }).bgColor('surface-secondary'),
            cm.when({ dark: true, on: 'hover' }).bgColor('surface', 5),
            cm.cornerRadius('full'),
            cm.sp('p', 2),
            cm.scale(95),
            cm.when({ on: 'active' }).transition('all'),
          )}
        >
          <span className="material-symbols-outlined">notifications</span>
        </Link>
        {/* Styled host for the shared control — bare, it reads as an
            unstyled browser widget bolted onto the styled bar. */}
        <div
          className={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface', 5),
            cm.cornerRadius('lg'),
            cm.transition('colors'),
          )}
        >
          <UserMenu />
        </div>
      </div>
    </header>
  )
}

export default DashboardTopBar
export { DashboardTopBar }
