import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'

/**
 * Hearth's brand mark — the ONLY place the flame tile + wordmark render.
 *
 * Every surface (landing nav, auth panel, mobile chrome, public-page nav,
 * footer) consumes this component so the brand is identical across the app:
 * the filled flame glyph in the primary→tertiary gradient tile and the
 * display-face wordmark, both driven by `branding.ts`. Nothing else may
 * render `APP_NAME` as a brand (grep-enforced by
 * scripts/verify-brand-consistency.mjs and asserted per page by
 * e2e/brand.spec.ts via [data-mol-id={footer ? "brand-wordmark-footer" : "brand-wordmark"}]).
 *
 * `as` renders the wrapping element: a router Link to `/` by default;
 * pass `as="span"` inside chrome that already provides its own link.
 * `invert` is for the auth panel's primary→tertiary gradient: a glassy
 * tile with on-primary ink instead of the solid gradient tile.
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
  /** on the gradient auth panel: glassy tile + on-primary ink */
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
        : cm.cn(cm.h(8), cm.w(8))
  const glyphSize =
    size === 'sm' ? cm.textSize('base') : size === 'lg' ? cm.textSize('3xl') : cm.textSize('xl')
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
          cm.roundedFull,
          tileSize,
          cm.flexShrink(0),
          invert
            ? cm.cn(cm.bgColor('surface', 20), cm.backdropBlur('md'))
            : cm.cn(
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('tertiary'),
              ),
        )}
      >
        <span
          className={cm.cn(cm.iconGlyphFont, cm.textColor('on-primary'), glyphSize)}
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          local_fire_department
        </span>
      </span>
      <span className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.minW(0))}>
        <span
          className={cm.cn(
            cm.fontFamily('display'),
            cm.fontWeight('black'),
            cm.letterSpacing('tight'),
            cm.lineHeight('none'),
            cm.textTruncate,
            textSize,
            invert ? cm.textColor('on-primary') : cm.textColor('tertiary'),
          )}
        >
          {APP_NAME}
        </span>
        {withTagline ? (
          <span
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('block'),
              cm.textSize({ px: 10 }),
              cm.letterSpacing('widest'),
              cm.textTransform('uppercase'),
              cm.whiteSpace('nowrap'),
              cm.sp('mt', 1),
              invert ? cm.textColor('on-primary', 80) : cm.textColor('on-surface-variant'),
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
