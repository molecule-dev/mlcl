import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { UserMenu } from './UserMenu.js'
function TopAppBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()

  const listRoute = useListRoute({ pageSize: 12, filters: { search: {} } })
  const search = listRoute.filters.search ?? ''
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const notificationsRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false)
      }
    }
    if (notificationsOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [notificationsOpen])
  return (
    <header
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.sp('px', 6),
        cm.sp('py', 4),
        cm.w('full'),
        cm.bgColor('surface', 80),
        cm.backdropBlur('xl'),
        'docked full-width',
        cm.offset('top', 0),
        cm.zIndex(40),
        cm.position('sticky'),
        cm.shadow('sm'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.flex1)}>
        <div
          className={cm.cn(
            cm.w('full'),
            cm.maxW('md'),
            cm.position('relative'),
            cm.display('hidden'),
            cm.when({ from: 'sm' }).display('block'),
          )}
        >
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
            data-mol-id="transactions-search"
            className={cm.cn(
              cm.w('full'),
              cm.roundedFull,
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.bgColor('surface-container-low'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
            )}
            placeholder={t(
              'topAppBar.searchPlaceholder',
              {},
              { defaultValue: 'Search transactions...' },
            )}
            type="text"
            value={search}
            onChange={(e) =>
              listRoute.setFilters({ search: e.target.value || undefined }, { replace: true })
            }
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return
              const change = { page: 1, filters: { search: search.trim() || undefined } }
              if (location.pathname === '/transactions') listRoute.navigate(change)
              else
                navigate('/transactions' + listRoute.href(change).slice(location.pathname.length), {
                  state: location.state,
                })
            }}
          />
        </div>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
        <Link
          className={cm.cn(
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.cornerRadius('lg'),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.when({ on: 'hover' }).scale(95),
            cm.transition('transform'),
            cm.duration(150),
          )}
          to="/transactions/new"
        >
          <span className={cm.cn('material-symbols-outlined')}>add</span>
          {t('topAppBar.addTransaction', {}, { defaultValue: 'Add Transaction' })}
        </Link>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('ml', 4),
            cm.sp('pl', 4),
            cm.borderWidth(undefined, 'left'),
            cm.borderColor('border'),
          )}
        >
          <div className={cm.cn(cm.position('relative'))} ref={notificationsRef}>
            <button
              className={cm.cn(
                cm.sp('p', 2),
                cm.roundedFull,
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).bgColor('success-light', 50),
                cm.transition('colors'),
              )}
              onClick={() => setNotificationsOpen((o) => !o)}
              aria-pressed={notificationsOpen}
              aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
            >
              <span className={cm.cn('material-symbols-outlined')}>notifications</span>
            </button>
            {notificationsOpen && (
              <div
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.sp('p', 4),
                  cm.w(80),
                  cm.position('absolute'),
                  cm.offset('right', 0),
                  cm.offset('top', 'full'),
                  cm.bgColor('surface'),
                  cm.cornerRadius('xl'),
                  cm.shadow('lg'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.zIndex(50),
                )}
              >
                <h3
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.sp('mb', 2),
                    cm.textColor('foreground'),
                  )}
                >
                  {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
                </h3>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('foreground-secondary'))}>
                  {t('topAppBar.noNotifications', {}, { defaultValue: 'No new notifications' })}
                </p>
              </div>
            )}
          </div>
          <UserMenu />
        </div>
      </div>
    </header>
  )
}
export default TopAppBar
export { TopAppBar }
