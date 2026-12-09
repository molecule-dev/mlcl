import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

interface TicketsTopNavBarProps {
  search: string
  onSearchChange: (val: string) => void
  viewTab: 'all' | 'assigned' | 'unassigned'
  onViewTabChange: (tab: 'all' | 'assigned' | 'unassigned') => void
}

/**
 * Tickets top bar — the shared `ResponsiveAppShell.TopBar` (the mobile menu
 * trigger is the shell's). Search + view tabs are the brand slot (they wrap
 * onto a second row on phones, as before); the actions cluster the actions
 * slot.
 */
export default function TicketsTopNavBar({
  search,
  onSearchChange,
  viewTab,
  onViewTabChange,
}: TicketsTopNavBarProps) {
  const cm = getClassMap()
  const navigate = useNavigate()
  const { t } = useTranslation()
  return (
    <ResponsiveAppShell.TopBar
      className={cm.cn(
        cm.w('full'),
        cm.h('auto'),
        cm.minH(16),
        cm.when({ from: 'md' }).h(16),
        cm.flexWrap('wrap'),
        cm.rowGap(1),
        cm.sp('py', 2),
        cm.when({ from: 'md' }).sp('py', 0),
        cm.sp('px', 4),
        cm.when({ from: 'md' }).sp('px', 8),
        cm.bgColor('surface', 80),
        cm.backdropBlur('xl'),
        cm.shadow('sm'),
        cm.when({ dark: true }).shadow('none'),
      )}
      dataMolId="top-nav"
      brand={
        <div
          className={cm.cn(
            cm.flex({ align: 'center' }),
            cm.gap(3),
            cm.when({ from: 'md' }).gap(8),
            cm.minW(0),
            cm.flexFactor(1),
            cm.when({ from: 'md' }).flexFactor('none'),
            cm.flexWrap('wrap'),
          )}
        >
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.minW(0),
              cm.flexFactor(1),
              cm.when({ from: 'md' }).flexFactor('none'),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('left', 3),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textColor('on-surface-variant'),
              )}
            >
              search
            </span>
            <input
              className={cm.cn(
                cm.sp('py', 2),
                cm.sp('pl', 10),
                cm.sp('pr', 4),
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
              placeholder={t(
                'ticketsTopNavBar.searchPlaceholder',
                {},
                { defaultValue: 'Search tickets...' },
              )}
              type="text"
              value={search}
              onChange={(e) => onSearchChange(e.target.value)}
            />
          </div>
          <nav
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.gap(4),
              cm.when({ from: 'md' }).gap(6),
              cm.order('last'),
              cm.flexBasis('full'),
              cm.when({ from: 'md' }).order('none'),
              cm.when({ from: 'md' }).flexBasis('auto'),
            )}
          >
            <button
              onClick={() => onViewTabChange('all')}
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.sp('pb', 5),
                cm.borderWidth(2, 'bottom'),
                cm.transition('all'),
                viewTab === 'all'
                  ? cm.cn(
                      cm.textColor('sky-600'),
                      cm.when({ dark: true }).textColor('sky-400'),
                      cm.borderColor('sky-600'),
                    )
                  : cm.cn(
                      cm.textColor('foreground-secondary'),
                      cm.borderColor('transparent'),
                      cm.when({ on: 'hover' }).textColor('foreground'),
                    ),
              )}
            >
              {t('ticketsTopNavBar.tabAll', {}, { defaultValue: 'All Tickets' })}
            </button>
            <button
              onClick={() => onViewTabChange('assigned')}
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.sp('pb', 5),
                cm.borderWidth(2, 'bottom'),
                cm.transition('all'),
                viewTab === 'assigned'
                  ? cm.cn(
                      cm.textColor('sky-600'),
                      cm.when({ dark: true }).textColor('sky-400'),
                      cm.borderColor('sky-600'),
                    )
                  : cm.cn(
                      cm.textColor('foreground-secondary'),
                      cm.borderColor('transparent'),
                      cm.when({ on: 'hover' }).textColor('foreground'),
                    ),
              )}
            >
              {t('ticketsTopNavBar.tabAssigned', {}, { defaultValue: 'Assigned to me' })}
            </button>
            <button
              onClick={() => onViewTabChange('unassigned')}
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.sp('pb', 5),
                cm.borderWidth(2, 'bottom'),
                cm.transition('all'),
                viewTab === 'unassigned'
                  ? cm.cn(
                      cm.textColor('sky-600'),
                      cm.when({ dark: true }).textColor('sky-400'),
                      cm.borderColor('sky-600'),
                    )
                  : cm.cn(
                      cm.textColor('foreground-secondary'),
                      cm.borderColor('transparent'),
                      cm.when({ on: 'hover' }).textColor('foreground'),
                    ),
              )}
            >
              {t('status.unassigned', {}, { defaultValue: 'Unassigned' })}
            </button>
          </nav>
        </div>
      }
      actions={
        <div className={cm.cn(cm.flex({ align: 'center', gap: 5 }))}>
          <button
            onClick={() => navigate('/notifications')}
            aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
            className={cm.cn(
              cm.sp('p', 2),
              cm.roundedFull,
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn('material-symbols-outlined')}>notifications</span>
          </button>
          <button
            onClick={() => navigate('/knowledge-base')}
            aria-label={t('common.help', {}, { defaultValue: 'Help' })}
            className={cm.cn(
              cm.sp('p', 2),
              cm.roundedFull,
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn('material-symbols-outlined')}>help_outline</span>
          </button>
          <button
            onClick={() => navigate('/tickets/new')}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.textColor('on-primary'),
              cm.cornerRadius('xl'),
              cm.shadow('lg'),
              cm.shadowColor('primary', 20),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.when({ on: 'active' }).scale(95),
            )}
          >
            {t('ticketsTopNavBar.createTicket', {}, { defaultValue: 'New Ticket' })}
          </button>
        </div>
      }
    />
  )
}
export { TicketsTopNavBar }
