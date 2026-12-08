import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { SafeLink } from './SafeLink.js'

export interface BrandLogoProps {
  /** Render the tagline beneath the wordmark. Defaults to true. */
  showTagline?: boolean
  /** Where the logo links to. Default `/`. */
  to?: string
  /** Larger sizing for hero / auth surfaces. */
  size?: 'sm' | 'md' | 'lg'
}

/**
 * Reverie brand mark — sparkle glyph paired with the gradient wordmark and the
 * brand tagline from branding.ts. Used in the sidebar, auth shells and the
 * landing-page nav.
 */
export function BrandLogo({ showTagline = true, to = '/', size = 'md' }: BrandLogoProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const glyphSize =
    size === 'lg'
      ? cm.cn(cm.w(12), cm.h(12), cm.textSize('2xl'))
      : size === 'sm'
        ? cm.cn(cm.w(8), cm.h(8), cm.textSize('base'))
        : cm.cn(cm.w(10), cm.h(10), cm.textSize('xl'))
  const wordmarkSize =
    size === 'lg' ? cm.textSize('3xl') : size === 'sm' ? cm.textSize('base') : cm.textSize('xl')

  return (
    <SafeLink to={to} className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), 'group')}>
      <span
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          glyphSize,
          cm.cornerRadius('xl'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('secondary'),
          cm.textColor('white'),
          cm.shadow('lg'),
          cm.shadowColor('primary', 30),
          cm.when({ group: 'hover' }).shadowColor('primary', 50),
          cm.transition('shadow'),
        )}
        aria-hidden="true"
      >
        <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>
          auto_awesome
        </span>
      </span>
      <span className={cm.flex({ direction: 'col' })}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            wordmarkSize,
            cm.fontFamily('display'),
            cm.letterSpacing('tighter'),
            cm.textColor('transparent'),
            cm.bgClip('text'),
            cm.gradientDirection('r'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
          )}
        >
          {t('brand.name', {}, { defaultValue: APP_NAME })}
        </span>
        {showTagline && (
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
              cm.letterSpacing('wide'),
            )}
          >
            {t('brand.tagline', {}, { defaultValue: APP_TAGLINE })}
          </span>
        )}
      </span>
    </SafeLink>
  )
}
