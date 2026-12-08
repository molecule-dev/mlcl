import { useState } from 'react'
import { useNavigate } from 'react-router'

import { useTheme, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'

/**
 * Ticket-detail top bar — the shared `ResponsiveAppShell.TopBar` (the mobile
 * menu trigger is the shell's). Honors the design two-icon layout
 * (notifications + theme) on the right and a search input + "Tickets" back
 * link on the left. The original baseline shipped a dead "Active" tab that
 * only toggled local state — we drop it because there is no matching route
 * in the SPA.
 */
function TicketDetailTopNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { theme, setTheme } = useTheme()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const handleThemeToggle = () => setTheme(theme?.mode === 'dark' ? 'light' : 'dark')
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
            cm.gap(3),
            cm.when({ from: 'md' }).gap(8),
            cm.minW(0),
          )}
        >
          <div
            className={cm.cn(
              cm.position('relative'),
              'group',
              cm.minW(0),
              cm.flexFactor(1),
              cm.when({ from: 'md' }).flexFactor('none'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('left', 3),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('outline'),
                cm.when({ group: 'focus-within' }).textColor('primary'),
                cm.transition('colors'),
              )}
              data-icon="search"
            >
              search
            </span>
            <input
              className={cm.cn(
                cm.sp('pl', 10),
                cm.sp('pr', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.w('full'),
                cm.when({ from: 'md' }).w(64),
                cm.bgColor('surface-container-low'),
                cm.borderStyle('none'),
                cm.cornerRadius('xl'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.transition('all'),
              )}
              data-mol-id="global-search"
              placeholder={t(
                'ticketDetailTopNavBar.searchTickets',
                {},
                { defaultValue: 'Search tickets...' },
              )}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && search.trim()) {
                  navigate(`/tickets?q=${encodeURIComponent(search.trim())}`)
                }
              }}
            />
          </div>
          <nav className={cm.cn(cm.flex({ align: 'center', gap: 6 }))}>
            <button
              type="button"
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textSize('sm'),
                cm.cursorPointer,
                cm.sp('pb', 5),
                cm.borderWidth(2, 'bottom'),
                cm.borderColor('sky-600'),
                cm.when({ dark: true }).borderColor('sky-400'),
                cm.textColor('sky-600'),
                cm.when({ dark: true }).textColor('sky-400'),
              )}
              data-mol-id="tab-tickets"
              onClick={() => navigate('/tickets')}
            >
              {t('ticketDetailTopNavBar.tickets', {}, { defaultValue: 'Tickets' })}
            </button>
          </nav>
        </div>
      }
      actions={
        <div className={cm.cn(cm.flex({ align: 'center', gap: 5 }))}>
          <button
            className={cm.cn(
              cm.sp('p', 2),
              cm.roundedFull,
              cm.textColor('foreground-tertiary'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.transition('colors'),
            )}
            aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
            data-mol-id="btn-notifications"
            onClick={() => navigate('/notifications')}
          >
            <span className={cm.cn('material-symbols-outlined')} data-icon="notifications">
              notifications
            </span>
          </button>
          <button
            className={cm.cn(
              cm.sp('p', 2),
              cm.roundedFull,
              cm.textColor('foreground-tertiary'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.transition('colors'),
            )}
            aria-label={t('theme.toggle', {}, { defaultValue: 'Toggle theme' })}
            data-mol-id={'btn-theme'}
            onClick={handleThemeToggle}
          >
            <span className={cm.cn('material-symbols-outlined')} data-icon="contrast">
              contrast
            </span>
          </button>
          <div
            className={cm.cn(
              cm.h(8),
              cm.sp('mx', 2),
              cm.w({ px: 1 }),
              cm.bgColor('surface-secondary'),
            )}
          ></div>
          <span
            className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'), cm.textColor('cyan-700'))}
          >
            {t('common.appName', { appName: APP_NAME }, { defaultValue: '{{appName}} Support' })}
          </span>
        </div>
      }
    />
  )
}

export default TicketDetailTopNavBar
export { TicketDetailTopNavBar }
