import React, { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

export function SavedPropertiesTopAppBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const notificationsRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notificationsRef.current && !notificationsRef.current.contains(event.target as Node)) {
        setNotificationsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <header
      className={cm.cn(
        cm.bgColor('background'),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(50),
        cm.transition('colors'),
        cm.duration(200),
      )}
      data-mol-id="nav-01"
    >
      <nav
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.w('full'),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.maxW('7xl'),
          cm.mxAuto,
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xl' }))}>
          <Link
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('bold'),
              'font-manrope',
              cm.letterSpacing('tighter'),
              cm.textColor('primary'),
            )}
            to="/"
          >
            {t('nav.brand', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
          </Link>
          <div
            className={cm.cn(
              cm.flex({ gap: 'xl', align: 'center' }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
            )}
          >
            <Link
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('secondary'),
                cm.when({ dark: true, on: 'hover' }).textColor('blue-400'),
                cm.transition('colors'),
                cm.duration(200),
              )}
              to="/"
            >
              {t('common.buy', {}, { defaultValue: 'Buy' })}
            </Link>
            <Link
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('secondary'),
                cm.when({ dark: true, on: 'hover' }).textColor('blue-400'),
                cm.transition('colors'),
                cm.duration(200),
              )}
              to="/"
            >
              {t('common.rent', {}, { defaultValue: 'Rent' })}
            </Link>
            <Link
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('secondary'),
                cm.when({ dark: true, on: 'hover' }).textColor('blue-400'),
                cm.transition('colors'),
                cm.duration(200),
              )}
              to="/"
            >
              {t('common.sold', {}, { defaultValue: 'Sold' })}
            </Link>
          </div>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
          <div className={cm.cn(cm.position('relative'))} ref={notificationsRef}>
            <button
              onClick={() => setNotificationsOpen(!notificationsOpen)}
              aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
              aria-expanded={notificationsOpen}
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              notifications
            </button>
            {notificationsOpen && (
              <div
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.w(64),
                  cm.sp('p', 4),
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
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('foreground-secondary'))}>
                  {t('notifications.emptyState', {}, { defaultValue: 'No new notifications' })}
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            className={cm.cn(
              cm.h(10),
              cm.w(10),
              cm.roundedFull,
              cm.cursorPointer,
              cm.overflow('hidden'),
              cm.borderWidth(2),
              cm.borderColor('primary-fixed'),
            )}
            onClick={() => navigate('/saved')}
          >
            <img
              alt={t('user.avatarAlt', {}, { defaultValue: 'User profile avatar' })}
              className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
              data-alt="close-up portrait of a professional man with a friendly expression in a brightly lit modern office setting"
              src="https://picsum.photos/seed/SavedPropertiesTopAppBar-1/1200/800"
            />
          </button>
        </div>
      </nav>
    </header>
  )
}
export default SavedPropertiesTopAppBar
