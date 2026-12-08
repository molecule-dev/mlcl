import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { UserMenu } from './UserMenu.js'
function TransactionDetailTopNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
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
    <>
      {/* TopNavBar Component */}
      <header
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.sp('px', 8),
          cm.sp('py', 4),
          cm.w('full'),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.bgColor('surface', 80),
          cm.backdropBlur('xl'),
        )}
      >
        <div></div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
          <div className={cm.cn(cm.flex({ align: 'center' }), cm.position('relative'))}>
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
            >
              search
            </span>
            <input
              className={cm.cn(
                cm.sp('py', 2),
                cm.sp('pl', 10),
                cm.sp('pr', 4),
                cm.textSize('sm'),
                cm.roundedFull,
                cm.w(64),
                cm.bgColor('surface-container-low'),
                cm.borderStyle('none'),
                cm.fontFamily('label'),
                cm.when({ on: 'focus' }).ring(1),
                cm.when({ on: 'focus' }).ringColor('primary'),
              )}
              placeholder={t(
                'topNav.searchPlaceholder',
                {},
                { defaultValue: 'Search transactions...' },
              )}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter')
                  navigate(`/transactions?search=${encodeURIComponent(search)}`)
              }}
            />
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.textColor('foreground-secondary'),
            )}
          >
            <div className={cm.cn(cm.position('relative'))} ref={notificationsRef}>
              <button
                className={cm.cn(
                  cm.sp('p', 2),
                  cm.roundedFull,
                  cm.textColor('foreground-secondary'),
                  cm.when({ on: 'hover' }).opacity(70),
                  cm.transition('opacity'),
                )}
                data-icon="notifications"
                onClick={() => setNotificationsOpen((o) => !o)}
              >
                <span className={cm.cn('material-symbols-outlined')}>notifications</span>
              </button>
              {notificationsOpen && (
                <div
                  className={cm.cn(
                    cm.sp('mt', 2),
                    cm.w(64),
                    cm.sp('p', 4),
                    cm.position('absolute'),
                    cm.offset('right', 0),
                    cm.bgColor('surface'),
                    cm.cornerRadius('md'),
                    cm.shadow('lg'),
                    cm.zIndex(50),
                    cm.borderWidth(),
                    cm.borderColor('border'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.sp('mb', 2),
                      cm.textColor('foreground'),
                    )}
                  >
                    {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
                  </div>
                  <div className={cm.cn(cm.textSize('sm'), cm.textColor('foreground-secondary'))}>
                    {t('notifications.empty', {}, { defaultValue: 'No new notifications' })}
                  </div>
                </div>
              )}
            </div>
            <UserMenu />
          </div>
        </div>
      </header>
    </>
  )
}

export default TransactionDetailTopNavBar
export { TransactionDetailTopNavBar }
