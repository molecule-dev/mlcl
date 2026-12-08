import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { UserMenu } from './UserMenu.js'
interface EmbedTopBarProps {
  modelName: string
  modelId: string
}
function EmbedTopBar({ modelName, modelId }: EmbedTopBarProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <header
      className={cm.cn(
        cm.w('full'),
        cm.h(16),
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('px', 6),
        // md+ page chrome inside the shell's Content — sticky within the
        // scroll; the shell's mobile TopBar replaces it below the breakpoint.
        cm.display('hidden'),
        cm.when({ from: 'md' }).display('flex'),
        cm.bgColor('surface-container-highest', 60),
        cm.backdropBlur('xl'),
        cm.zIndex(10),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('surface-container-low'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.textSize('sm'),
          cm.fontFamily('Inter'),
          cm.letterSpacing('tight'),
        )}
      >
        <Link
          className={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
          )}
          to="/models"
        >
          {t('nav.models', {}, { defaultValue: 'Models' })}
        </Link>
        <span
          className={cm.cn(
            cm.sp('mx', 2),
            cm.iconGlyphFont,
            cm.textColor('on-surface-variant'),
            cm.textSize({ px: 16 }),
          )}
          data-icon="chevron_right"
        >
          chevron_right
        </span>
        <Link
          className={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
          )}
          to={`/models/${modelId}`}
        >
          {modelName || t('form.model', {}, { defaultValue: 'Model' })}
        </Link>
        <span
          className={cm.cn(
            cm.sp('mx', 2),
            cm.iconGlyphFont,
            cm.textColor('on-surface-variant'),
            cm.textSize({ px: 16 }),
          )}
          data-icon="chevron_right"
        >
          chevron_right
        </span>
        <span className={cm.cn(cm.fontWeight('medium'), cm.textColor('primary'))}>
          {t('embedTopBar.embed', {}, { defaultValue: 'Embed' })}
        </span>
      </div>
      <div className={cm.flex({ align: 'center', gap: 4 })}>
        <Link
          className={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface', 5),
            cm.sp('p', 2),
            cm.cornerRadius('full'),
            cm.transition('colors'),
            cm.when({ on: 'active' }).scale(95),
          )}
          to="/notifications"
        >
          <span className="material-symbols-outlined" data-icon="notifications">
            notifications
          </span>
        </Link>
        <Link
          className={cm.cn(
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface', 5),
            cm.sp('p', 2),
            cm.cornerRadius('full'),
            cm.transition('colors'),
            cm.when({ on: 'active' }).scale(95),
          )}
          to="/settings"
        >
          <span className="material-symbols-outlined" data-icon="settings">
            settings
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

export default EmbedTopBar
export { EmbedTopBar }
