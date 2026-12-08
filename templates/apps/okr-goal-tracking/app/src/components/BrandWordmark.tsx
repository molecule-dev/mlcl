import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the Ascent lockup renders.
 *
 * Every surface (landing nav + footer, auth shell panel + card header,
 * desktop side nav, mobile top bar + drawer) consumes this component so
 * the brand is identical everywhere: the design's `landscape` glyph tile
 * beside the `font-black tracking-tighter` wordmark
 * (design-okr-goal-tracking-landing), driven by `branding.ts`. Nothing
 * else may render `APP_NAME` as a brand (grep-enforced by
 * scripts/verify-brand-consistency.mjs via
 * [data-mol-id={footer ? "brand-wordmark-footer" : "brand-wordmark"}]).
 *
 * `as` renders the wrapping element: a router Link to `/` by default; pass
 * `as="span"` inside chrome that already provides its own link (the side
 * nav and shells link to their own destinations). `invert` is for the dark
 * indigo chrome (side nav, auth hero, drawer, footer). `withTagline` adds
 * the APP_TAGLINE eyebrow (dark chrome only). `footer` carries
 * brand-wordmark-footer so the per-page "exactly one brand-wordmark" e2e
 * contract stays header-scoped.
 */
export function BrandWordmark({
  as = 'link',
  size = 'md',
  withTagline = false,
  invert = false,
  footer = false,
}: {
  as?: 'link' | 'span'
  size?: 'sm' | 'md' | 'lg'
  withTagline?: boolean
  /** for dark chrome: white ink (the tile stays the brand gradient) */
  invert?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const tileSize = size === 'sm' ? cm.cn(cm.w(9), cm.h(9)) : cm.cn(cm.w(10), cm.h(10))
  const glyphSize = size === 'sm' ? cm.textSize({ px: 20 }) : cm.textSize({ px: 22 })
  const textSize =
    size === 'sm' ? cm.textSize('lg') : size === 'lg' ? cm.textSize('2xl') : cm.textSize('xl')
  const mark = (
    <span
      data-mol-id={footer ? 'brand-wordmark-footer' : 'brand-wordmark'}
      className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0))}
    >
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          tileSize,
          cm.cornerRadius('xl'),
          cm.flexShrink(0),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('secondary'),
          cm.textColor('white'),
          cm.shadow('lg'),
          cm.shadowColor('primary', 30),
        )}
      >
        <span
          className={cm.cn('material-symbols-outlined', glyphSize)}
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          landscape
        </span>
      </span>
      <span className={cm.flex({ direction: 'col' })}>
        <span
          className={cm.cn(
            textSize,
            cm.fontWeight('black'),
            cm.letterSpacing('tighter'),
            cm.lineHeight('none'),
            cm.textTruncate,
            cm.minW(0),
            invert ? cm.textColor('white') : cm.textColor('on-surface'),
          )}
        >
          {APP_NAME}
        </span>
        {withTagline ? (
          <span
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.18 }),
              cm.textColor('indigo-300', 70),
              cm.fontWeight('bold'),
            )}
          >
            {APP_TAGLINE}
          </span>
        ) : null}
      </span>
    </span>
  )
  if (as === 'span') return mark
  return (
    <Link to="/" aria-label={APP_NAME} className={cm.cn(cm.flexShrink(0))}>
      {mark}
    </Link>
  )
}

export default BrandWordmark
