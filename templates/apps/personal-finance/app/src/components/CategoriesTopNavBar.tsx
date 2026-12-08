import { useState } from 'react'
import { Link } from 'react-router'

import { useGet, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { UserMenu } from './UserMenu.js'

function CategoriesTopNavBar({
  search: controlledSearch,
  onSearchChange,
}: {
  /** Controlled search value — pass with `onSearchChange` to filter the page. */
  search?: string
  /** Called as the user types; the Categories page uses it to filter cards. */
  onSearchChange?: (value: string) => void
} = {}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [localSearch, setLocalSearch] = useState('')
  const search = controlledSearch ?? localSearch
  const setSearch = onSearchChange ?? setLocalSearch
  const { data: notif } = useGet<{ data: unknown[]; count: number }>('/notifications', {
    immediate: true,
  })
  const unreadCount = notif?.count ?? 0
  return (
    <header
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center', gap: 'sm' }),
        cm.sp('px', 4),
        cm.when({ from: 'md' }).sp('px', 8),
        cm.w('full'),
        cm.sp('py', 4),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(40),
        cm.bgColor('surface', 80),
        cm.backdropBlur('xl'),
      )}
    >
      <div className={cm.flex({ align: 'center', gap: 'md' })}>
        <span
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('bold'),
            cm.textColor('success'),
            'font-manrope',
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textSize({ px: 10 }),
            cm.display('hidden'),
            cm.when({ from: 'sm' }).display('inline'),
          )}
        >
          {t('categoriesTopNavBar.sectionTitle', {}, { defaultValue: 'Financial Architecture' })}
        </span>
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.when({ from: 'md' }).gap(4),
          cm.minW(0),
          cm.flexFactor(1),
          cm.when({ from: 'sm' }).flexFactor('none'),
          cm.when({ from: 'sm' }).minW(0),
          cm.justifyContent('end'),
        )}
      >
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.minW(0),
            cm.flexFactor(1),
            cm.when({ from: 'sm' }).flexFactor('none'),
          )}
        >
          <span
            className={cm.cn(
              cm.textSize('xl'),
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('foreground-tertiary'),
              cm.iconGlyphFont,
            )}
            data-icon="search"
          >
            search
          </span>
          <input
            className={cm.cn(
              cm.roundedFull,
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.w('full'),
              cm.when({ from: 'sm' }).w(64),
              cm.bgColor('surface-container-low'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.transition('all'),
            )}
            aria-label={t(
              'categoriesTopNavBar.searchPlaceholder',
              {},
              { defaultValue: 'Search categories...' },
            )}
            placeholder={t(
              'categoriesTopNavBar.searchPlaceholder',
              {},
              { defaultValue: 'Search categories...' },
            )}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className={cm.cn(cm.flex({ gap: 'sm' }), cm.flexShrink(0))}>
          <Link
            to="/notifications"
            aria-label={t(
              'categoriesTopNavBar.notificationsAria',
              { count: unreadCount },
              { defaultValue: 'Notifications ({{count}} unread)' },
            )}
            data-mol-id="categories-notifications-link"
            data-unread-count={unreadCount}
            className={cm.cn(
              cm.sp('p', 2),
              cm.roundedFull,
              cm.textMuted,
              cm.position('relative'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.when({ on: 'hover' }).bgColor('border', 50),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn('material-symbols-outlined')} data-icon="notifications">
              notifications
            </span>
            {unreadCount > 0 && (
              <span
                className={cm.cn(
                  cm.roundedFull,
                  cm.w(2),
                  cm.h(2),
                  cm.position('absolute'),
                  cm.offset('top', 1),
                  cm.offset('right', 1),
                  cm.bgColor('tertiary'),
                )}
              ></span>
            )}
          </Link>
          <UserMenu />
        </div>
      </div>
    </header>
  )
}

export default CategoriesTopNavBar
export { CategoriesTopNavBar }
