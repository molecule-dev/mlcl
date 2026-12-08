import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { UserMenu } from './UserMenu.js'
function UploadTopBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <header
      className={cm.cn(
        cm.h(16),
        cm.sp('px', 8),
        cm.flex({ align: 'center', justify: 'between' }),
        // md+ page chrome inside the shell's Content — sticky within the
        // scroll; the shell's mobile TopBar replaces it below the breakpoint.
        cm.display('hidden'),
        cm.when({ from: 'md' }).display('flex'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('border'),
        cm.bgColor('surface'),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(20),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.textColor('foreground-secondary'),
        )}
      >
        <Link
          className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'), cm.transition('colors'))}
          to="/models"
        >
          {t('nav.models', {}, { defaultValue: 'Models' })}
        </Link>
        <span className={cm.cn(cm.sp('mx', 1), cm.iconGlyphFont, cm.textSize({ px: 16 }))}>
          chevron_right
        </span>
        <span className={cm.textColor('foreground')}>
          {t('common.upload', {}, { defaultValue: 'Upload' })}
        </span>
      </div>
      {/* Global Actions */}
      <div className={cm.flex({ align: 'center', gap: 4 })}>
        <Link
          className={cm.cn(
            cm.textColor('foreground-tertiary'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
          to="/notifications"
          aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
        >
          <span className="material-symbols-outlined">notifications</span>
        </Link>
        {/* Styled host for the shared control — bare, it reads as an
            unstyled browser widget bolted onto the styled bar. */}
        <div
          className={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface', 5),
            cm.cornerRadius('lg'),
            cm.transition('colors'),
          )}
        >
          <UserMenu />
        </div>
      </div>
    </header>
  )
}

export default UploadTopBar
export { UploadTopBar }
