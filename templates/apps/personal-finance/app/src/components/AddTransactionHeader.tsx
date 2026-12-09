import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function AddTransactionHeader() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [notificationsOn, setNotificationsOn] = useState(true)
  return (
    <header
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('px', 12),
        cm.h(20),
        cm.w('full'),
        cm.bgColor('surface', 80),
        cm.backdropBlur('lg'),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(40),
      )}
    >
      <div className={cm.flex({ align: 'center', gap: 'md' })}>
        <Link
          to="/transactions"
          className={cm.cn(
            cm.w(10),
            cm.h(10),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.cornerRadius('full'),
            cm.textColor('foreground-secondary'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn('material-symbols-outlined')}>arrow_back</span>
        </Link>
        <h2
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.fontFamily('headline'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('addTransactionHeader.title', {}, { defaultValue: 'Add Transaction' })}
        </h2>
      </div>
      <div className={cm.flex({ align: 'center', gap: 'lg' })}>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.textColor('foreground-secondary'),
          )}
        >
          <button
            type="button"
            aria-pressed={notificationsOn}
            aria-label={t(
              'addTransactionHeader.toggleNotifications',
              {},
              { defaultValue: 'Toggle notifications' },
            )}
            className={cm.cn(
              cm.cursorPointer,
              cm.iconGlyphFont,
              cm.when({ on: 'hover' }).textColor('success'),
              notificationsOn && cm.textColor('success'),
            )}
            onClick={() => setNotificationsOn((v) => !v)}
          >
            {notificationsOn ? 'notifications' : 'notifications_off'}
          </button>
        </div>
        <button
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.textColor('white'),
            cm.cornerRadius('xl'),
            cm.shadow('lg'),
            cm.shadowColor('primary', 20),
            cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
            cm.when({ on: 'active' }).scale(95),
            cm.transition('all'),
          )}
          onClick={() => navigate('/upgrade')}
        >
          {t('settings.upgrade', {}, { defaultValue: 'Upgrade' })}
        </button>
      </div>
    </header>
  )
}

export default AddTransactionHeader
export { AddTransactionHeader }
