import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

import { UserMenu } from './UserMenu.js'

/**
 * Dashboard top bar — the shared `ResponsiveAppShell.TopBar` (the mobile
 * menu trigger is the shell's). The search field is the brand slot; the
 * notifications/user/new-ticket cluster the actions slot. `w-full` keeps the
 * bar on its own full-width row above the sidebar/content row.
 */
function TopNavBar() {
  const cm = getClassMap()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [search, setSearch] = useState('')

  return (
    <ResponsiveAppShell.TopBar
      className={cm.cn(
        cm.w('full'),
        cm.h(16),
        cm.sp('px', 4),
        cm.when({ from: 'md' }).sp('px', 8),
        cm.bgColor('surface', 80),
        cm.backdropBlur('xl'),
        cm.shadow('sm'),
        cm.when({ dark: true }).shadow('none'),
      )}
      brand={
        <div
          className={cm.cn(
            cm.flex({ align: 'center' }),
            cm.flex1,
            cm.gap(3),
            cm.when({ from: 'md' }).gap(8),
            cm.minW(0),
          )}
        >
          <div
            className={cm.cn(
              cm.w('full'),
              cm.maxW({ rem: 10 }),
              cm.when({ from: 'sm' }).maxW('md'),
              cm.position('relative'),
              cm.minW(0),
            )}
          >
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
              data-icon="search"
            >
              search
            </span>
            <input
              className={cm.cn(
                cm.w('full'),
                cm.textSize('sm'),
                cm.sp('pl', 10),
                cm.sp('pr', 4),
                cm.sp('py', 2),
                cm.bgColor('surface-container-low'),
                cm.borderStyle('none'),
                cm.cornerRadius('xl'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.transition('all'),
              )}
              placeholder={t(
                'topNavBar.searchHint',
                {},
                { defaultValue: 'Search tickets, customers, or articles...' },
              )}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && search.trim()) {
                  // The Tickets page consumes ?q=… as the initial subject
                  // filter so the dashboard search lands somewhere with a
                  // visible result set instead of bouncing through a 404.
                  navigate(`/tickets?q=${encodeURIComponent(search.trim())}`)
                }
              }}
            />
          </div>
        </div>
      }
      actions={
        <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
          <button
            className={cm.cn(
              cm.sp('p', 2),
              cm.roundedFull,
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('colors'),
            )}
            aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
            onClick={() => navigate('/notifications')}
          >
            <span className={cm.cn('material-symbols-outlined')} data-icon="notifications">
              notifications
            </span>
          </button>
          <UserMenu />
          <button
            className={cm.cn(
              cm.sp('px', 5),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.sp('py', 2),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.textColor('on-primary'),
              cm.cornerRadius('xl'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.when({ on: 'active' }).scale(95),
              cm.duration(150),
            )}
            onClick={() => navigate('/tickets/new')}
          >
            {t('topNavBar.newTicket', {}, { defaultValue: 'New Ticket' })}
          </button>
        </div>
      }
    />
  )
}

export default TopNavBar
export { TopNavBar }
