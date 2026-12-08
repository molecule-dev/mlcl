import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the logo tile + wordmark render.
 *
 * Every surface (landing nav, authed shell sidebar/top bar, auth pages,
 * footer) consumes this component so the brand is byte-identical across
 * the app: the gradient circle carrying the partly_cloudy_day glyph plus
 * the black-weight, tight-tracked wordmark, both driven by `branding.ts`
 * and the brand tokens. Nothing else may render `APP_NAME` as a brand
 * (grep-enforced by scripts/verify-brand-consistency.mjs and asserted per
 * page by e2e/brand.spec.ts via
 * [data-mol-id={footer ? "brand-wordmark-footer" : "brand-wordmark"}]).
 *
 * `as` renders the wrapping element: a router Link to `/` by default;
 * pass `as="span"` inside chrome that already provides its own link
 * (the shell sidebar/top-bar brand slots, the footer lockup).
 *
 * `invert` renders the light-on-dark variant for dark chrome.
 */
export function BrandWordmark({
  as = 'link',
  size = 'md',
  invert = false,
  footer = false,
}: {
  as?: 'link' | 'span'
  size?: 'sm' | 'md' | 'lg'
  /** for dark chrome: tile + text on the dark surface (light glyph/ink) */
  invert?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const tileSize =
    size === 'sm'
      ? cm.cn(cm.w(6), cm.h(6))
      : size === 'lg'
        ? cm.cn(cm.w(9), cm.h(9))
        : cm.cn(cm.w(8), cm.h(8))
  const iconSize = size === 'sm' ? cm.textSize('base') : cm.textSize('xl')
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
          cm.roundedFull,
          cm.flex({ align: 'center', justify: 'center' }),
          cm.flexShrink(0),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('tertiary-container'),
          cm.shadow('md'),
          cm.shadowColor('primary', 30),
          cm.textColor('on-primary'),
          tileSize,
        )}
      >
        <span
          className={cm.cn('material-symbols-outlined', iconSize)}
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          partly_cloudy_day
        </span>
      </span>
      <span
        className={cm.cn(
          cm.textTruncate,
          cm.fontWeight('black'),
          cm.letterSpacing('tighter'),
          cm.lineHeight('none'),
          textSize,
          invert ? cm.textColor('white') : cm.textColor('on-surface'),
        )}
      >
        {APP_NAME}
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
