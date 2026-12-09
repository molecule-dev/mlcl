/**
 * Lexlet wordmark — a 2x2 grid of letter tiles (the game board in miniature)
 * with one green "correct" tile, plus the app name set in the display font.
 * Used in branded auth pages, the game screens, and landing chrome.
 *
 * The tile mark mirrors public/logo.svg — if you recolor the brand, update
 * the three --puzzle-logo-tile-* tokens in theme.css and regenerate icons.
 */
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

export type LexletLogoProps = {
  size?: 'sm' | 'md' | 'lg'
  variant?: 'onSurface' | 'onPrimary'
}

const SIZE_TO_TEXT = {
  get sm() {
    return getClassMap().textSize('xl')
  },
  get md() {
    return getClassMap().textSize('2xl')
  },
  get lg() {
    return getClassMap().textSize({ rem: 2 })
  },
} as const

const SIZE_TO_MARK = {
  get sm() {
    return getClassMap().cn(getClassMap().w(8), getClassMap().h(8))
  },
  get md() {
    return getClassMap().cn(getClassMap().w(10), getClassMap().h(10))
  },
  get lg() {
    return getClassMap().cn(getClassMap().w(12), getClassMap().h(12))
  },
} as const

export function LexletLogo({ size = 'md', variant = 'onSurface' }: LexletLogoProps) {
  const cm = getClassMap()
  const onPrimary = variant === 'onPrimary'

  return (
    <span className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
      <span
        className={cm.cn(
          SIZE_TO_MARK[size],
          cm.grid({ cols: 2, gap: 0.5 }),
          cm.rotate(-6),
          onPrimary ? cm.opacity(90) : '',
        )}
        aria-hidden="true"
      >
        {/* Tile grid: correct, empty, present, absent — one guess at a glance. */}
        <span
          className={cm.cn(cm.cornerRadius({ px: 4 }), cm.bgColor({ var: '--puzzle-logo-tile-a' }))}
        />
        <span
          className={cm.cn(
            cm.cornerRadius({ px: 4 }),
            cm.bgColor({ var: '--puzzle-logo-tile-c' }),
            cm.opacity(40),
          )}
        />
        <span
          className={cm.cn(cm.cornerRadius({ px: 4 }), cm.bgColor({ var: '--puzzle-logo-tile-b' }))}
        />
        <span
          className={cm.cn(cm.cornerRadius({ px: 4 }), cm.bgColor({ var: '--puzzle-logo-tile-c' }))}
        />
      </span>
      <span
        className={cm.cn(
          cm.fontWeight('bold'),
          SIZE_TO_TEXT[size],
          cm.letterSpacing('tight'),
          onPrimary ? cm.textColor('white') : cm.textColor('on-surface'),
        )}
      >
        {APP_NAME.slice(0, -2)}
        <span className={cm.cn(cm.textColor('primary'))}>{APP_NAME.slice(-2)}</span>
      </span>
    </span>
  )
}

export default LexletLogo
