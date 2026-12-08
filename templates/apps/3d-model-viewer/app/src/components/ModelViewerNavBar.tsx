import { useState } from 'react'
import { Link } from 'react-router'

import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { UserMenu } from './UserMenu.js'

function ModelViewerNavBar({ modelName }: { modelName?: string }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  return (
    <header
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.sp('px', 6),
        cm.sp('py', 3),
        cm.w('full'),
        cm.h('[48px]'),
        cm.position('fixed'),
        cm.offset('top', 0),
        cm.zIndex(50),
        cm.bgColor('surface-container-highest', 60),
        cm.backdropBlur('xl'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 15),
        cm.shadow('2xl'),
        cm.shadowColor('black', 40),
      )}
    >
      <div className={cm.flex({ align: 'center', gap: 6 })}>
        <Link
          to="/dashboard"
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('bold'),
            cm.textPrimary,
            cm.letterSpacing('tighter'),
            cm.fontFamily('headline'),
          )}
        >
          {t('modelViewerNavBar.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
        </Link>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 2 }),
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <Link
            to="/models"
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
              cm.cursor('pointer'),
            )}
          >
            {t('nav.models', {}, { defaultValue: 'Models' })}
          </Link>
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }), cm.textColor('outline'))}
          >
            chevron_right
          </span>
          <span className={cm.textColor('on-surface')}>
            {modelName ??
              t('modelViewerNavBar.unnamedModel', {}, { defaultValue: 'Untitled model' })}
          </span>
        </div>
      </div>
      <div className={cm.flex({ align: 'center', gap: 4 })}>
        <div
          className={cm.cn(
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
            cm.gap(1),
          )}
        >
          <button
            className={cm.cn(
              cm.sp('px', 4),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.roundedFull,
              cm.sp('py', 1.5),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface', 5),
              cm.transition('all'),
              cm.duration(300),
            )}
            onClick={() => {
              void copyTextWithFallback(window.location.href).then((copied) => {
                if (!copied) return
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              })
            }}
          >
            {copied
              ? t('common.copiedBang', {}, { defaultValue: 'Copied!' })
              : t('common.share', {}, { defaultValue: 'Share' })}
          </button>
        </div>
        <div
          className={cm.cn(
            cm.flex({ gap: 2 }),
            cm.sp('pl', 4),
            cm.borderWidth(undefined, 'left'),
            cm.borderColor('outline-variant', undefined, 20),
          )}
        >
          <Link
            to="/settings"
            aria-label={t('nav.settings', {}, { defaultValue: 'Settings' })}
            className={cm.cn(
              cm.roundedFull,
              cm.sp('p', 1.5),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface', 5),
              cm.transition('all'),
              cm.duration(300),
            )}
          >
            <span className="material-symbols-outlined">settings</span>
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
      </div>
    </header>
  )
}

export default ModelViewerNavBar
export { ModelViewerNavBar }
