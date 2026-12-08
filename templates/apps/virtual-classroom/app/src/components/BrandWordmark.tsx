import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the logo tile + wordmark render.
 *
 * Every surface (landing nav, side nav, auth pages, footer) consumes this
 * component so the brand is identical everywhere: the filled
 * `cast_for_education` glyph in the gradient primary tile + the bold
 * primary wordmark (with the tagline stacked beneath where the surface
 * has room), driven by `branding.ts`. Nothing else may render `APP_NAME`
 * as a brand (grep-enforced by scripts/verify-brand-consistency.mjs).
 *
 * `as` renders the wrapping element: a router Link to `/` by default;
 * pass `as="span"` inside chrome that already provides its own link
 * (the side-nav brand links to /dashboard).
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
  /** stack the tagline under the wordmark (nav + side nav) */
  withTagline?: boolean
  /** for dark chrome: light ink on the dark surface */
  invert?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tileSize =
    size === 'sm'
      ? cm.cn(cm.h(7), cm.w(7))
      : size === 'lg'
        ? cm.cn(cm.h(10), cm.w(10))
        : cm.cn(cm.h(9), cm.w(9))
  const glyphSize = size === 'sm' ? cm.textSize('base') : cm.textSize({ px: 20 })
  const textSize =
    size === 'sm' ? cm.textSize('base') : size === 'lg' ? cm.textSize('xl') : cm.textSize('lg')
  const mark = (
    <span
      data-mol-id={footer ? 'brand-wordmark-footer' : 'brand-wordmark'}
      className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.minW(0))}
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
          cm.gradientTo('primary-dark'),
          cm.shadow('md'),
          cm.shadowColor('primary', 30),
        )}
      >
        <span
          className={cm.cn(glyphSize, cm.iconGlyphFont, cm.textColor('on-primary'))}
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          cast_for_education
        </span>
      </span>
      <span className={cm.cn(cm.flex({ direction: 'col' }), cm.minW(0))}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.lineHeight('none'),
            cm.letterSpacing('tight'),
            cm.textTruncate,
            cm.minW(0),
            textSize,
            invert ? cm.textColor('surface') : cm.textColor('primary'),
          )}
        >
          {APP_NAME}
        </span>
        {withTagline ? (
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.lineHeight('none'),
              cm.sp('mt', 1),
              cm.textTruncate,
              cm.minW(0),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('brand.tagline', {}, { defaultValue: APP_TAGLINE })}
          </span>
        ) : null}
      </span>
    </span>
  )
  if (as === 'span') return mark
  return (
    <Link to="/" className={cm.cn('group', cm.flexShrink(0))} aria-label={APP_NAME}>
      {mark}
    </Link>
  )
}
