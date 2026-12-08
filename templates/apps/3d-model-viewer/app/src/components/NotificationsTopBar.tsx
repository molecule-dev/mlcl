import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { UserMenu } from './UserMenu.js'

interface NotificationsTopBarProps {
  search?: string
  onSearch?: (q: string) => void
}

function NotificationsTopBar({ search = '', onSearch }: NotificationsTopBarProps = {}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <header
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.sp('px', 8),
        cm.h(16),
        cm.w('full'),
        // md+ page chrome inside the shell's Content — sticky within the
        // scroll; the shell's mobile TopBar replaces it below the breakpoint.
        cm.display('hidden'),
        cm.when({ from: 'md' }).display('flex'),
        cm.bgColor('surface', 80),
        cm.backdropBlur('md'),
        cm.when({ dark: true }).bgColor('surface-container-lowest', 80),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(20),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 50),
      )}
    >
      <div className={cm.flex({ align: 'center', gap: 4 })}>
        <h1
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('bold'),
            cm.textColor('foreground-tertiary'),
            cm.fontFamily('headline'),
          )}
        >
          {t('notifications.topBarTitle', {}, { defaultValue: 'Activity Feed' })}
        </h1>
      </div>
      <div className={cm.flex({ align: 'center', gap: 6 })}>
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.display('hidden'),
            cm.when({ from: 'lg' }).display('block'),
          )}
        >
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
              cm.textSize('sm'),
              cm.roundedFull,
              cm.sp('pr', 4),
              cm.w(64),
              cm.bgColor('surface-container'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.textColor('on-surface-variant'),
              cm.sp('pl', 9),
              cm.sp('py', 1.5),
              cm.when({ on: 'focus' }).outline('none'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).ring(1),
              cm.when({ on: 'focus' }).ringColor('primary'),
              cm.fontFamily('mono'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 50),
            )}
            aria-label={t(
              'notifications.searchLabel',
              {},
              { defaultValue: 'Search notifications' },
            )}
            type="text"
            value={search}
            onChange={(e) => onSearch?.(e.target.value)}
          />
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 3 }),
            cm.textSize('xs'),
            cm.textColor('primary'),
            cm.when({ dark: true }).textColor('primary'),
            cm.fontFamily('mono'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.when({ on: 'active' }).opacity(70),
          )}
        >
          <button
            type="button"
            aria-label={t('common.refresh', {}, { defaultValue: 'Refresh' })}
            className={cm.cn(
              cm.iconGlyphFont,
              cm.when({ on: 'hover' }).textColor('primary', 80),
              cm.transition('colors'),
              cm.sp('p', 1.5),
              cm.cornerRadius('md'),
              cm.when({ on: 'hover' }).bgColor('foreground', 50),
            )}
            onClick={() => window.location.reload()}
          >
            refresh
          </button>
        </div>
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

export default NotificationsTopBar
export { NotificationsTopBar }
