import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the logo tile + wordmark render.
 *
 * Every surface (landing nav, landing footer, authed sidebar, mobile top
 * bar, drawer header) consumes this component so the brand is
 * byte-identical across the app: the filled `graphic_eq` glyph on the
 * primary tile and the italic headline-serif wordmark in primary (the
 * design's header treatment), both driven by `branding.ts` and the brand
 * tokens. Nothing else may render `APP_NAME` as a brand (grep-enforced by
 * scripts/verify-brand-consistency.mjs).
 *
 * `as` renders the wrapping element: a router Link to `/` by default;
 * pass `as="span"` inside chrome that already provides its own link (the
 * shell's `/discover` brand Links and the drawer header). `footer` carries
 * brand-wordmark-footer so the per-page "exactly one brand-wordmark" e2e
 * contract stays header-scoped. `invert` is for dark chrome (light ink);
 * every current surface is light, so it stays unused.
 */
export function BrandWordmark({
  as = 'link',
  size = 'md',
  invert = false,
  footer = false,
}: {
  as?: 'link' | 'span'
  size?: 'sm' | 'md' | 'lg'
  /** for dark chrome: light wordmark ink */
  invert?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const tileSize =
    size === 'sm'
      ? cm.cn(cm.h(6), cm.w(6))
      : size === 'lg'
        ? cm.cn(cm.h(9), cm.w(9))
        : cm.cn(cm.h(7), cm.w(7))
  const iconSize =
    size === 'sm' ? cm.textSize('base') : size === 'lg' ? cm.textSize('2xl') : cm.textSize('xl')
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
          cm.cornerRadius('lg'),
          cm.flexShrink(0),
          invert
            ? cm.cn(cm.bgColor('surface'), cm.textColor('primary'))
            : cm.cn(cm.bgColor('primary-container'), cm.textColor('primary')),
        )}
      >
        <span
          className={cm.cn('material-symbols-outlined', iconSize)}
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          graphic_eq
        </span>
      </span>
      <span
        className={cm.cn(
          cm.fontWeight('black'),
          cm.letterSpacing('tighter'),
          cm.italic,
          cm.whiteSpace('nowrap'),
          textSize,
          invert ? cm.textColor('surface') : cm.textColor('primary'),
        )}
        style={{ fontFamily: 'var(--font-headline)' }}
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
