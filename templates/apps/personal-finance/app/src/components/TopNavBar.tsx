import { Link } from 'react-router'

import { useGet, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { UserMenu } from './UserMenu.js'
function TopNavBar({
  month = new Date().getMonth() + 1,
  year = new Date().getFullYear(),
  onPrev,
  onNext,
}: {
  month?: number
  year?: number
  onPrev?: () => void
  onNext?: () => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { data: notif } = useGet<{ data: unknown[]; count: number }>('/notifications', {
    immediate: true,
  })
  const unreadCount = notif?.count ?? 0
  return (
    <header
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('px', 8),
        cm.sp('py', 4),
        cm.w('full'),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(40),
        cm.bgColor('surface', 80),
        cm.backdropBlur('xl'),
      )}
      data-mol-id="top-nav-1"
    >
      <div className={cm.flex({ align: 'center', gap: 'md' })}>
        <h1
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('bold'),
            cm.fontFamily('headline'),
            cm.letterSpacing('tighter'),
            cm.textColor('success'),
          )}
        >
          {new Date(year, month - 1).toLocaleString('default', { month: 'long' })} {year}
        </h1>
        {onPrev && onNext && (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textColor('foreground-tertiary'),
            )}
          >
            <span
              role="button"
              tabIndex={0}
              aria-label={t('topNavBar.previousMonth', {}, { defaultValue: 'Previous month' })}
              onClick={onPrev}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onPrev()
                }
              }}
              className={cm.cn(
                cm.textSize('sm'),
                cm.cursorPointer,
                cm.iconGlyphFont,
                cm.when({ on: 'hover' }).textColor('success'),
              )}
            >
              chevron_left
            </span>
            <span
              role="button"
              tabIndex={0}
              aria-label={t('topNavBar.nextMonth', {}, { defaultValue: 'Next month' })}
              onClick={onNext}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onNext()
                }
              }}
              className={cm.cn(
                cm.textSize('sm'),
                cm.cursorPointer,
                cm.iconGlyphFont,
                cm.when({ on: 'hover' }).textColor('success'),
              )}
            >
              chevron_right
            </span>
          </div>
        )}
      </div>
      <div className={cm.flex({ align: 'center', gap: 'lg' })}>
        <div
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
            cm.alignItems('center'),
            cm.gap(8),
          )}
        >
          <Link
            className={cm.cn(
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('success'),
              cm.transition('colors'),
            )}
            to="/reports"
          >
            {t('nav.reports', {}, { defaultValue: 'Reports' })}
          </Link>
        </div>
        <div className={cm.flex({ align: 'center', gap: 'md' })}>
          <Link
            to="/notifications"
            aria-label={t(
              'topNavBar.notificationsAria',
              { count: unreadCount },
              { defaultValue: 'Notifications ({{count}} unread)' },
            )}
            data-unread-count={unreadCount}
            className={cm.cn(
              cm.sp('p', 2),
              cm.roundedFull,
              cm.position('relative'),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).bgColor('success-light', 50),
              cm.transition('all'),
            )}
          >
            <span className={cm.cn('material-symbols-outlined')}>notifications</span>
            {unreadCount > 0 && (
              <span
                className={cm.cn(
                  cm.roundedFull,
                  cm.w(2),
                  cm.h(2),
                  cm.position('absolute'),
                  cm.offset('top', 2),
                  cm.offset('right', 2),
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

export default TopNavBar
export { TopNavBar }
