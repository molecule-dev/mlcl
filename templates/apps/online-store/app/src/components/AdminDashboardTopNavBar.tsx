import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { avatarUrl } from '../utils/avatar.js'

function AdminDashboardTopNavBar() {
  const cm = getClassMap()
  const navigate = useNavigate()
  const { user, logout } = useAuth() as {
    user?: { name?: string; email?: string }
    logout: () => Promise<void>
  }
  const { t } = useTranslation()
  const displayName = user?.name?.trim() || user?.email || 'Admin'
  const [search, setSearch] = useState('')
  const [profileOpen, setProfileOpen] = useState(false)
  const profileRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false)
      }
    }
    if (profileOpen) document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [profileOpen])

  return (
    <header
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.sp('px', 6),
        cm.w('full'),
        cm.h(16),
        // In-flow page header (AdminLayout's shared shell owns the sticky
        // chrome) — was `fixed top-0 right-0 left-64`, which orphaned it on
        // phones once the fixed rail went away.
        cm.bgColor('surface'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('border'),
        cm.shadow('sm'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center' }), cm.flex1, cm.gap(8))}>
        <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.textColor('foreground'))}>
          {t('nav.dashboard', {}, { defaultValue: 'Dashboard' })}
        </h2>
        <div className={cm.cn(cm.w('full'), cm.maxW('md'), cm.position('relative'), 'group')}>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('foreground-tertiary'),
            )}
          >
            search
          </span>
          <input
            className={cm.cn(
              cm.w('full'),
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.textSize('sm'),
              cm.bgColor('surface-secondary'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('green-500'),
              cm.transition('all'),
            )}
            placeholder={t(
              'adminTopNav.searchPlaceholder',
              {},
              { defaultValue: 'Search analytics, orders...' },
            )}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(4))}>
        <button
          type="button"
          data-mol-id="admin-topnav-notifications"
          className={cm.cn(
            cm.sp('p', 2),
            cm.position('relative'),
            cm.textColor('foreground-secondary'),
            cm.when({ on: 'hover' }).textColor('success'),
            cm.transition('colors'),
          )}
          onClick={() => navigate('/notifications')}
          aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
        >
          <span className={cm.cn('material-symbols-outlined')} data-icon="notifications">
            notifications
          </span>
        </button>
        <div className={cm.cn(cm.h(8), cm.w('px'), cm.sp('mx', 2), cm.bgColor('border'))}></div>
        <div ref={profileRef} className={cm.cn(cm.position('relative'))}>
          <button
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.sp('p', 1),
              cm.roundedFull,
              cm.gap(2),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.transition('colors'),
            )}
            onClick={() => setProfileOpen((o) => !o)}
            aria-expanded={profileOpen}
            aria-label={t('adminTopNav.userMenuLabel', {}, { defaultValue: 'User menu' })}
          >
            <img
              alt={displayName}
              className={cm.cn(cm.w(8), cm.h(8), cm.roundedFull, cm.objectFit('cover'))}
              src={avatarUrl(displayName)}
            />
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('foreground-secondary'))}
              data-icon="account_circle"
            >
              account_circle
            </span>
          </button>
          {profileOpen && (
            <div
              className={cm.cn(
                cm.sp('mt', 1),
                cm.w(48),
                cm.position('absolute'),
                cm.offset('right', 0),
                cm.offset('top', 'full'),
                cm.bgColor('surface'),
                cm.cornerRadius('lg'),
                cm.shadow('lg'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.zIndex(50),
              )}
            >
              <Link
                to="/settings"
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.textAlign('left'),
                  cm.textColor('foreground'),
                  cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                  cm.cornerRadius('lg', 'top'),
                )}
                onClick={() => setProfileOpen(false)}
              >
                {t('nav.profile', {}, { defaultValue: 'Profile' })}
              </Link>
              <Link
                to="/admin/settings"
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.textAlign('left'),
                  cm.textColor('foreground'),
                  cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                )}
                onClick={() => setProfileOpen(false)}
              >
                {t('nav.settings', {}, { defaultValue: 'Settings' })}
              </Link>
              <button
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.textAlign('left'),
                  cm.textColor('error'),
                  cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                  cm.cornerRadius('lg', 'bottom'),
                )}
                onClick={() => {
                  logout()
                    .catch(() => {}) // logout failure still clears local session state
                    .finally(() => navigate('/login'))
                }}
              >
                {t('common.logout', {}, { defaultValue: 'Logout' })}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}

export default AdminDashboardTopNavBar
export { AdminDashboardTopNavBar }
