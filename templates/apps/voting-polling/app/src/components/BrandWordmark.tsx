import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the wordmark renders.
 *
 * Every surface (landing nav, authed shell, mobile drawer, auth pages,
 * presenter screen, footer) consumes this component so the brand is
 * byte-identical across the app: the design's black-weight, tight-tracked
 * wordmark (design-voting-polling-landing.html), driven by `branding.ts`.
 * Nothing else may render `APP_NAME` as a brand (grep-enforced by
 * scripts/verify-brand-consistency.mjs and asserted per page by
 * e2e/brand.spec.ts via [data-mol-id={footer ? "brand-wordmark-footer" : "brand-wordmark"}]).
 *
 * `as` renders the wrapping element: a router Link to `/` by default;
 * pass `as="span"` inside chrome that already provides its own link
 * (drawer, presenter screen, footer lockup).
 *
 * `invert` renders the light-on-dark variant for dark chrome (the footer's
 * `--quorum-footer-fg` ink instead of the surface ink).
 */
export function BrandWordmark({
  as = 'link',
  size = 'md',
  invert = false,
  footer = false,
}: {
  as?: 'link' | 'span'
  size?: 'sm' | 'md' | 'lg'
  /** for dark chrome (footer): the footer's light ink */
  invert?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const textSize =
    size === 'sm' ? cm.textSize('lg') : size === 'lg' ? cm.textSize('2xl') : cm.textSize('xl')
  const mark = (
    <span
      data-mol-id={footer ? 'brand-wordmark-footer' : 'brand-wordmark'}
      className={cm.cn(
        cm.display('inline-flex'),
        cm.alignItems('baseline'),
        cm.fontWeight('black'),
        cm.letterSpacing('tight'),
        cm.lineHeight('none'),
        cm.textTruncate,
        textSize,
        invert ? cm.textColor({ var: '--quorum-footer-fg' }) : cm.textColor('on-surface'),
      )}
    >
      {APP_NAME}
    </span>
  )
  if (as === 'span') return mark
  return (
    <Link
      to="/"
      className={cm.cn(
        'group',
        cm.flexShrink(0),
        cm.when({ on: 'active' }).opacity(80),
        cm.transition('opacity'),
      )}
      aria-label={APP_NAME}
    >
      {mark}
    </Link>
  )
}
