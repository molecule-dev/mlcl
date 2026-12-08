import { useEffect, useRef, useState } from 'react'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { useAdminOrdersRoute } from '../utils/adminOrdersRoute.js'
import { avatarUrl } from '../utils/avatar.js'

export default function AdminOrdersTopBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth() as { user?: { name?: string; email?: string } }
  const list = useAdminOrdersRoute()
  const search = list.filters.q ?? ''
  const [notifOpen, setNotifOpen] = useState(false)
  const notifRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  return (
    <header
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.sp('px', 6),
        cm.h(16),
        // In-flow page header (AdminLayout's shared shell owns the sticky
        // chrome) — was `fixed top-0 right-0 left-[260px]`, which orphaned it
        // on phones once the fixed rail went away.
        cm.bgColor('surface'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('border'),
        cm.shadow('sm'),
      )}
      data-mol-id="admin-header"
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
        <span
          className={cm.cn(cm.textSize('2xl'), cm.fontWeight('black'), cm.textColor('success'))}
          data-mol-id="brand-logo"
        >
          {t('common.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
        </span>
        <span
          className={cm.cn(
            cm.sp('px', 2),
            cm.fontWeight('bold'),
            cm.sp('py', 0.5),
            cm.bgColor('surface-secondary'),
            cm.textColor('foreground-secondary'),
            cm.textSize({ px: 10 }),
            cm.cornerRadius('default'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
          )}
        >
          {t('adminOrdersTopBar.roleLabel', {}, { defaultValue: 'Admin' })}
        </span>
      </div>
      <div
        className={cm.cn(
          cm.flex1,
          cm.maxW('md'),
          cm.sp('mx', 8),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('flex'),
        )}
      >
        <div className={cm.cn(cm.w('full'), cm.position('relative'))}>
          <span
            className={cm.cn(
              cm.textSize('lg'),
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
              cm.textSize('sm'),
              cm.bgColor('surface-secondary'),
              cm.borderStyle('none'),
              cm.cornerRadius('lg'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('green-500', 20),
            )}
            data-mol-id="global-search"
            placeholder={t(
              'adminOrdersTopBar.searchInputPlaceholder',
              {},
              { defaultValue: 'Search orders...' },
            )}
            type="text"
            value={search}
            onChange={(e) => list.setFilters({ q: e.target.value || undefined }, { replace: true })}
          />
        </div>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
        <div className={cm.cn(cm.position('relative'))} ref={notifRef}>
          <button
            className={cm.cn(
              cm.sp('p', 2),
              cm.roundedFull,
              cm.position('relative'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.transition('colors'),
            )}
            data-mol-id="notif-btn"
            onClick={() => setNotifOpen((o) => !o)}
            aria-expanded={notifOpen}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('foreground-secondary'))}
              data-icon="notifications"
            >
              notifications
            </span>
            <span
              className={cm.cn(
                cm.w(2),
                cm.h(2),
                cm.roundedFull,
                cm.position('absolute'),
                cm.offset('top', 2),
                cm.offset('right', 2),
                cm.bgColor('red-500'),
                cm.borderWidth(2),
                cm.borderColor('surface'),
              )}
            ></span>
          </button>
          {notifOpen && (
            <div
              className={cm.cn(
                cm.w(80),
                cm.sp('p', 4),
                cm.position('absolute'),
                cm.offset('right', 0),
                cm.sp('mt', 2),
                cm.bgColor('surface'),
                cm.cornerRadius('lg'),
                cm.shadow('lg'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.zIndex(50),
              )}
            >
              <h3
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.sp('mb', 2),
                  cm.textColor('foreground'),
                )}
              >
                {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
              </h3>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('foreground-secondary'))}>
                {t(
                  'adminOrdersTopBar.noNotificationsMessage',
                  {},
                  { defaultValue: 'No new notifications' },
                )}
              </p>
            </div>
          )}
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 3 }),
            cm.sp('pl', 2),
            cm.borderWidth(undefined, 'left'),
            cm.borderColor('border'),
          )}
        >
          <img
            alt={t('adminOrdersTopBar.userAvatarAltText', {}, { defaultValue: 'User Profile' })}
            className={cm.cn(
              cm.w(9),
              cm.h(9),
              cm.roundedFull,
              cm.objectFit('cover'),
              cm.borderWidth(),
              cm.borderColor('border'),
            )}
            data-mol-id="user-avatar"
            src={avatarUrl(user?.name || user?.email)}
          />
        </div>
      </div>
    </header>
  )
}
export { AdminOrdersTopBar }
