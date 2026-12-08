import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export default function SettingsTopBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <header
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.h(16),
        cm.sp('px', 8),
        cm.w('full'),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(10),
        cm.bgColor('surface-secondary', 80),
        cm.backdropBlur('xl'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(2))}>
        <Link
          to="/"
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
          )}
        >
          {t('common.home', {}, { defaultValue: 'Home' })}
        </Link>
        <span
          className={cm.cn(cm.textSize('xs'), cm.iconGlyphFont, cm.textColor('outline-variant'))}
        >
          chevron_right
        </span>
        <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'), cm.textPrimary)}>
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </span>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(4))}>
        <Link
          to="/notifications"
          className={cm.cn(
            cm.textColor('foreground-secondary'),
            cm.when({ on: 'hover' }).textColor('sky-600'),
            cm.transition('all'),
          )}
          aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
        >
          <span className={cm.cn('material-symbols-outlined')} data-icon="notifications">
            notifications
          </span>
        </Link>
        <Link
          to="/knowledge-base"
          className={cm.cn(
            cm.textColor('foreground-secondary'),
            cm.when({ on: 'hover' }).textColor('sky-600'),
            cm.transition('all'),
          )}
          aria-label={t('common.help', {}, { defaultValue: 'Help' })}
        >
          <span className={cm.cn('material-symbols-outlined')} data-icon="help_outline">
            help_outline
          </span>
        </Link>
      </div>
    </header>
  )
}
export { SettingsTopBar }
