import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { UserMenu } from './UserMenu.js'
interface HeaderProps {
  search: string
  onSearch: (q: string) => void
}
function ModelLibraryHeader({ search, onSearch }: HeaderProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <header
      className={cm.cn(
        cm.h(20),
        cm.sp('px', 4),
        cm.when({ from: 'md' }).sp('px', 8),
        cm.flex({ align: 'center', justify: 'between' }),
        // md+ page chrome inside the shell's Content — the shell's mobile
        // TopBar replaces it below the breakpoint.
        cm.display('hidden'),
        cm.when({ from: 'md' }).display('flex'),
        cm.zIndex(30),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.bgColor('surface', 90),
        cm.backdropBlur('md'),
        cm.minW(0),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }), cm.minW(0))}>
        <span
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('nav.models', {}, { defaultValue: 'Models' })}
        </span>
        <span
          className={cm.cn(cm.textSize('sm'), cm.iconGlyphFont, cm.textColor('outline-variant'))}
        >
          chevron_right
        </span>
        <span
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('header.allModels', {}, { defaultValue: 'All Models' })}
        </span>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 6 }), cm.minW(0), cm.flexShrink(1))}>
        {/* Search Pill */}
        <div
          className={cm.cn(
            cm.w(80),
            cm.position('relative'),
            cm.display('hidden'),
            cm.when({ from: 'lg' }).display('block'),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 4),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('on-surface-variant'),
            )}
          >
            search
          </span>
          <input
            className={cm.cn(
              cm.w('full'),
              cm.roundedFull,
              cm.sp('pl', 12),
              cm.sp('pr', 4),
              cm.textSize('sm'),
              cm.bgColor('surface-container-high'),
              cm.sp('py', 2.5),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 40),
              cm.borderStyle('none'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
              cm.textColor('on-surface'),
              cm.transition('all'),
            )}
            aria-label={t('header.searchLabel', {}, { defaultValue: 'Search models' })}
            type="text"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
          />
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.flexShrink(0))}>
          <Link
            className={cm.cn(
              cm.w(10),
              cm.h(10),
              cm.cornerRadius('full'),
              cm.bgColor('surface-container'),
              cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.textColor('on-surface-variant'),
              cm.transition('colors'),
            )}
            to="/notifications"
            aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>notifications</span>
          </Link>
          <Link
            className={cm.cn(
              cm.w(10),
              cm.h(10),
              cm.cornerRadius('full'),
              cm.bgColor('surface-container'),
              cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.textColor('on-surface-variant'),
              cm.transition('colors'),
            )}
            to="/settings"
            aria-label={t('nav.settings', {}, { defaultValue: 'Settings' })}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>settings</span>
          </Link>
          <Link
            className={cm.cn(
              'btn-gradient',
              cm.textColor('on-primary'),
              cm.sp('px', 3),
              cm.when({ from: 'md' }).sp('px', 5),
              cm.sp('py', 2.5),
              cm.cornerRadius('lg'),
              cm.fontWeight('medium'),
              cm.textSize('sm'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm
                .when({ on: 'hover' })
                .shadow({ x: 0, y: 8, blur: 20, color: { rgb: [99, 14, 212], alpha: 0.25 } }),
              cm.when({ on: 'active' }).scale(95),
              cm.transition('all'),
            )}
            to="/upload"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>cloud_upload</span>
            <span
              className={cm.cn(cm.display('hidden'), cm.when({ from: 'md' }).display('inline'))}
            >
              {t('header.uploadModel', {}, { defaultValue: 'Upload Model' })}
            </span>
          </Link>
          {/* Styled host for the shared control — bare, it reads as an
              unstyled browser widget bolted onto the styled header. */}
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

export default ModelLibraryHeader
export { ModelLibraryHeader }
