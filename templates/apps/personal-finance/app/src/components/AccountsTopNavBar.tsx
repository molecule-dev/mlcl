import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useGet, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { UserMenu } from './UserMenu.js'

function AccountsTopNavBar() {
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
      data-mol-id="top-nav"
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.minW(0), cm.flexFactor(1))}>
        <Link
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tighter'),
            cm.textColor('success'),
            cm.hiddenFrom('md'),
            cm.flexShrink(0),
          )}
          data-mol-id="mobile-logo"
          to="/"
        >
          {t('accountsTopNavBar.appName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
        </Link>
        <div
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.roundedFull,
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
            cm.alignItems('center'),
            cm.bgColor('surface-container-low'),
            cm.w('full'),
            cm.maxW(96),
            cm.minW(0),
          )}
          data-mol-id="search-container"
        >
          <span className={cm.cn(cm.textMuted, 'material-symbols-outlined')}>search</span>
          <input
            className={cm.cn(
              cm.textSize('sm'),
              cm.w('full'),
              cm.bgColor('transparent'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(0),
              cm.fontFamily('body'),
              cm.when({ part: 'placeholder' }).textColor('foreground-tertiary'),
            )}
            data-mol-id="top-search"
            placeholder={t(
              'accountsTopNavBar.searchPlaceholder',
              {},
              { defaultValue: 'Search accounts or transactions...' },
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
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }), cm.flexShrink(0))}>
        <div className={cm.flex({ align: 'center', gap: 'md' })}>
          <Link
            to="/notifications"
            aria-label={t(
              'accountsTopNavBar.notificationsAria',
              { count: unreadCount },
              { defaultValue: 'Notifications ({{count}} unread)' },
            )}
            data-mol-id="icon-notif"
            data-unread-count={unreadCount}
            className={cm.cn(
              cm.sp('p', 2),
              cm.roundedFull,
              cm.textMuted,
              cm.position('relative'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn('material-symbols-outlined')}>notifications</span>
            {unreadCount > 0 && (
              <span
                data-mol-id="icon-notif-badge"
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
          <Link
            className={cm.cn(
              cm.sp('p', 2),
              cm.roundedFull,
              cm.textMuted,
              cm.when({ on: 'hover' }).textColor('success'),
              cm.transition('colors'),
            )}
            data-mol-id="icon-settings"
            to="/settings"
          >
            <span className={cm.cn('material-symbols-outlined')}>settings</span>
          </Link>
        </div>
        <div data-mol-id="profile-avatar">
          <UserMenu />
        </div>
      </div>
    </header>
  )
}

export default AccountsTopNavBar
export { AccountsTopNavBar }
