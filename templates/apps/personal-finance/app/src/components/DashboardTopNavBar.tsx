import { useState } from 'react'
import { Link } from 'react-router'

import { useGet, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { UserMenu } from './UserMenu.js'

function DashboardTopNavBar({
  currentDate: controlledDate,
  onPrevMonth,
  onNextMonth,
}: {
  /** Controlled month — pass with the handlers so the page can refetch. */
  currentDate?: Date
  onPrevMonth?: () => void
  onNextMonth?: () => void
} = {}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [localDate, setLocalDate] = useState(new Date())
  const currentDate = controlledDate ?? localDate
  const { data: notif } = useGet<{ data: unknown[]; count: number }>('/notifications', {
    immediate: true,
  })
  const unreadCount = notif?.count ?? 0
  const month = currentDate.toLocaleString('default', { month: 'long' })
  const year = currentDate.getFullYear()
  const prevMonth =
    onPrevMonth ?? (() => setLocalDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1)))
  const nextMonth =
    onNextMonth ?? (() => setLocalDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1)))
  return (
    <header
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.w('full'),
        cm.sp('py', 4),
        cm.sp('pl', 4),
        cm.sp('pr', 4),
        cm.when({ from: 'md' }).sp('pr', 8),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(40),
        cm.bgColor('surface', 80),
        cm.backdropBlur('xl'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(4))}>
        <button
          className={cm.cn(
            cm.sp('p', 2),
            cm.roundedFull,
            cm.when({ on: 'hover' }).bgColor('surface-container'),
            cm.transition('colors'),
          )}
          aria-label={t('topNavBar.previousMonth', {}, { defaultValue: 'Previous month' })}
          onClick={prevMonth}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}>
            chevron_left
          </span>
        </button>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('base'),
            'font-manrope',
            cm.textColor('primary'),
          )}
        >
          {t(
            'dashboardTopNavBar.currentMonth',
            { month, year },
            { defaultValue: '{{month}} {{year}}' },
          )}
        </span>
        <button
          className={cm.cn(
            cm.sp('p', 2),
            cm.roundedFull,
            cm.when({ on: 'hover' }).bgColor('surface-container'),
            cm.transition('colors'),
          )}
          aria-label={t('topNavBar.nextMonth', {}, { defaultValue: 'Next month' })}
          onClick={nextMonth}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}>
            chevron_right
          </span>
        </button>
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.gap(2),
          cm.when({ from: 'sm' }).gap(6),
          cm.flexShrink(0),
        )}
      >
        <Link
          to="/notifications"
          aria-label={t(
            'dashboardTopNavBar.notificationsAria',
            { count: unreadCount },
            {
              defaultValue: 'Notifications ({{count}} unread)',
            },
          )}
          data-mol-id="dashboard-notifications-link"
          data-unread-count={unreadCount}
          className={cm.cn(
            cm.flex({ align: 'center' }),
            cm.sp('p', 2),
            cm.roundedFull,
            cm.gap(2),
            cm.position('relative'),
            cm.textColor('foreground-secondary'),
            cm.when({ on: 'hover' }).opacity(80),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn('material-symbols-outlined')} data-icon="notifications">
            notifications
          </span>
          {unreadCount > 0 && (
            <span
              data-mol-id="dashboard-notifications-badge"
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
        {/* The mobile bottom nav's center FAB covers "add transaction" on
            phones — the pill only renders from sm up to avoid right-edge
            clipping at 390px. */}
        <Link
          className={cm.cn(
            cm.display('hidden'),
            cm.when({ from: 'sm' }).display('inline-flex'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.textColor('white'),
            cm.sp('px', 6),
            cm.sp('py', 2.5),
            cm.cornerRadius('full'),
            'font-manrope',
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.shadow('sm'),
            cm.when({ on: 'hover' }).shadow('md'),
            cm.transition('all'),
            cm.when({ on: 'active' }).scale(95),
          )}
          to="/transactions/new"
        >
          {t('dashboardTopNavBar.addTransaction', {}, { defaultValue: 'Add Transaction' })}
        </Link>
        <UserMenu />
      </div>
    </header>
  )
}

export default DashboardTopNavBar
export { DashboardTopNavBar }
