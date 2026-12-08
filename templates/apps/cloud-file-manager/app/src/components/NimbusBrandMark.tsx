import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'

/**
 * Gradient brand wordmark for the Nimbus app — used on the auth split-panel,
 * the sidebar header, and the marketing nav. The wordmark is rendered as a
 * `bg-clip-text` gradient that draws from the primary → tertiary container
 * tokens so it respects every theme override.
 *
 * Translated treatment from personal-finance's LoginBrandingHeader / blog's
 * brand wordmark — adapted for cloud's blue → teal palette.
 */
export interface NimbusBrandMarkProps {
  /** Wordmark size — `lg` is for landing/auth heroes, `md` for sidebar, `sm` for inline chrome. */
  size?: 'sm' | 'md' | 'lg'
  /** When true, render the tagline beneath the wordmark. */
  showTagline?: boolean
  /** When true, prepend the cloud icon glyph. */
  showIcon?: boolean
}

export function NimbusBrandMark({
  size = 'md',
  showTagline = false,
  showIcon = false,
}: NimbusBrandMarkProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const wordmarkClass =
    size === 'lg'
      ? cm.cn(cm.textSize('6xl'), cm.fontWeight('black'), cm.letterSpacing('tighter'))
      : size === 'sm'
        ? cm.cn(cm.textSize('xl'), cm.fontWeight('extrabold'), cm.letterSpacing('tight'))
        : cm.cn(cm.textSize('2xl'), cm.fontWeight('extrabold'), cm.letterSpacing('tighter'))

  const taglineClass =
    size === 'lg'
      ? cm.cn(cm.textSize('2xl'), cm.fontWeight('light'), cm.letterSpacing('tight'))
      : cm.cn(
          cm.textSize('xs'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.fontWeight('semibold'),
        )

  const iconSize =
    size === 'lg' ? cm.textSize('4xl') : size === 'sm' ? cm.textSize('lg') : cm.textSize('2xl')

  return (
    <div className={cm.cn(cm.flex({ direction: 'col' }), cm.sp('mb', size === 'lg' ? 4 : 2))}>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
        {showIcon && (
          <span
            className={cm.cn(iconSize, cm.iconGlyphFont, cm.textColor('primary'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            cloud
          </span>
        )}
        <span
          className={cm.cn(
            wordmarkClass,
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('tertiary-container'),
            cm.bgClip('text'),
            cm.textColor('transparent'),
          )}
        >
          {t('nimbusBrandMark.appName', {}, { defaultValue: APP_NAME })}
        </span>
      </div>
      {showTagline && (
        <p
          className={cm.cn(
            taglineClass,
            cm.sp('mt', size === 'lg' ? 4 : 1),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('nimbusBrandMark.tagline', {}, { defaultValue: APP_TAGLINE })}
        </p>
      )}
    </div>
  )
}
