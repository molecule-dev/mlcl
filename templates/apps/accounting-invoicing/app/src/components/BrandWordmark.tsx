import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the logo tile + wordmark render.
 *
 * Every surface (landing nav, authed shell sidebar/top bar, auth pages'
 * mobile lockup, the dark auth brand panel, footer) consumes this
 * component so the brand is byte-identical across the app: the
 * `account_balance` glyph in the primary tile and the navy wordmark,
 * both driven by `branding.ts` and the brand tokens. Nothing else may
 * render `APP_NAME` as a brand (grep-enforced by
 * scripts/verify-brand-consistency.mjs via
 * [data-mol-id={footer ? "brand-wordmark-footer" : "brand-wordmark"}]).
 *
 * `as` renders the wrapping element: a router Link to `/` by default;
 * pass `as="span"` inside chrome that already provides its own link
 * (the shell's safe-target links, the footer column).
 */
export function BrandWordmark({
  as = 'link',
  size = 'md',
  invert = false,
  footer = false,
}: {
  as?: 'link' | 'span'
  size?: 'sm' | 'md' | 'lg'
  /** for dark chrome (the auth brand panel): translucent tile, light ink */
  invert?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const tileSize =
    size === 'sm'
      ? cm.cn(cm.h(7), cm.w(7))
      : size === 'lg'
        ? cm.cn(cm.h(10), cm.w(10))
        : cm.cn(cm.h(8), cm.w(8))
  const tileRadius = size === 'lg' ? cm.cornerRadius('xl') : cm.cornerRadius('lg')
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
          tileSize,
          tileRadius,
          cm.flexShrink(0),
          invert
            ? cm.cn(cm.bgColor('surface', 10), cm.backdropBlur('md'), cm.textColor('surface'))
            : cm.cn(cm.bgColor('primary'), cm.textColor('surface')),
        )}
      >
        <span className={cm.cn('material-symbols-outlined', glyphSize)}>account_balance</span>
      </span>
      <span
        className={cm.cn(
          cm.fontWeight('black'),
          cm.letterSpacing('tight'),
          cm.lineHeight('none'),
          cm.textTruncate,
          textSize,
          invert ? cm.textColor('surface') : cm.textColor('primary'),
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
