import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useGet, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { UserMenu } from './UserMenu.js'

function SettingsTopNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const { data: notif } = useGet<{ data: unknown[]; count: number }>('/notifications', {
    immediate: true,
  })
  const unreadCount = notif?.count ?? 0
  return (
    <header
      className={cm.cn(
        cm.w('full'),
        cm.flex({ justify: 'between', align: 'center' }),
        cm.sp('px', 8),
        cm.sp('py', 4),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(40),
        cm.bgColor('surface', 80),
        cm.backdropBlur('xl'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.flex1)}>
        <div className={cm.cn(cm.w('full'), cm.maxW('md'), cm.position('relative'))}>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('foreground-tertiary'),
            )}
            data-icon="search"
          >
            search
          </span>
          <input
            className={cm.cn(
              cm.w('full'),
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.roundedFull,
              cm.bgColor('surface-container-low'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(1),
              cm.when({ on: 'focus' }).ringColor('primary'),
              cm.when({ part: 'placeholder' }).textColor('foreground-secondary'),
            )}
            placeholder={t(
              'settingsTopNavBar.searchPlaceholder',
              {},
              { defaultValue: 'Search transactions...' },
            )}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && search.trim()) {
                navigate(`/transactions?search=${encodeURIComponent(search.trim())}`)
              }
            }}
          />
        </div>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
        <div className={cm.flex({ align: 'center', gap: 'md' })}>
          <Link
            to="/notifications"
            aria-label={t(
              'settingsTopNavBar.notificationsAria',
              { count: unreadCount },
              { defaultValue: 'Notifications ({{count}} unread)' },
            )}
            data-unread-count={unreadCount}
            className={cm.cn(
              cm.sp('p', 2),
              cm.roundedFull,
              cm.textMuted,
              cm.when({ on: 'hover' }).textColor('success'),
              cm.transition('colors'),
              cm.position('relative'),
            )}
          >
            <span className={cm.cn('material-symbols-outlined')} data-icon="notifications">
              notifications
            </span>
            {unreadCount > 0 && (
              <span
                className={cm.cn(
                  cm.w(2),
                  cm.h(2),
                  cm.roundedFull,
                  cm.position('absolute'),
                  cm.offset('top', 2),
                  cm.offset('right', 2),
                  cm.bgColor('primary'),
                )}
              ></span>
            )}
          </Link>
          <Link
            to="/accounts"
            aria-label={t('nav.accounts', {}, { defaultValue: 'Accounts' })}
            className={cm.cn(
              cm.sp('p', 2),
              cm.roundedFull,
              cm.textMuted,
              cm.when({ on: 'hover' }).textColor('success'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn('material-symbols-outlined')} data-icon="account_balance_wallet">
              account_balance_wallet
            </span>
          </Link>
        </div>
        <UserMenu />
      </div>
    </header>
  )
}

export default SettingsTopNavBar
export { SettingsTopNavBar }
