import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { UserMenu } from './UserMenu.js'
function ModelEditTopBar({ modelName }: { modelName?: string } = {}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <header
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.sp('px', 8),
        cm.sp('py', 4),
        cm.w('full'),
        // md+ page chrome inside the shell's Content — sticky within the
        // scroll; the shell's mobile TopBar replaces it below the breakpoint.
        cm.display('hidden'),
        cm.when({ from: 'md' }).display('flex'),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(20),
        cm.bgColor('background', 70),
        cm.backdropBlur('xl'),
        cm.shadow({ x: 0, y: 8, blur: 32, spread: 0, color: { rgb: [26, 26, 46], alpha: 0.06 } }),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 2 }),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.fontFamily('Inter'),
          cm.letterSpacing('wide'),
        )}
      >
        <Link
          className={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('primary-container'),
            cm.when({ on: 'hover' }).opacity(80),
            cm.transition('opacity'),
          )}
          to="/models"
        >
          {t('nav.models', {}, { defaultValue: 'Models' })}
        </Link>
        <span className={cm.textColor('outline-variant')}>/</span>
        <span className={cm.cn(cm.textColor('on-surface-variant'))}>
          {modelName || t('modelEditTopBar.untitledModel', {}, { defaultValue: 'Untitled model' })}
        </span>
        <span className={cm.textColor('outline-variant')}>/</span>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textColor('primary'),
            cm.borderWidth(2, 'bottom'),
            cm.borderColor('primary'),
          )}
        >
          {t('common.edit', {}, { defaultValue: 'Edit' })}
        </span>
      </div>
      <div className={cm.flex({ align: 'center', gap: 4 })}>
        <Link
          className={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('primary-container'),
            cm.transition('colors'),
            cm.sp('p', 2),
            cm.cornerRadius('full'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
          )}
          to="/notifications"
        >
          <span className="material-symbols-outlined" data-icon="notifications">
            notifications
          </span>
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

export default ModelEditTopBar
export { ModelEditTopBar }
