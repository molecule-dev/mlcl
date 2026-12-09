import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the Forja wordmark renders.
 *
 * Every surface (landing nav, authed shell sidebar / top bar / drawer,
 * auth pages, 404) consumes this component so the brand is identical
 * everywhere: the app name in the heading font at black weight,
 * tracking-tighter — the design's text-based logo (DESIGN.md "Brand
 * Identity": text logo, no alternatives, no variations). Nothing else may
 * render `APP_NAME` as a brand (grep-enforced by
 * scripts/verify-brand-consistency.mjs via
 * [data-mol-id={footer ? "brand-wordmark-footer" : "brand-wordmark"}]).
 *
 * Ink follows the design system: brand-ink (`text-on-surface`) on light
 * chrome, forge-orange `text-primary` on dark chrome (`invert` — the
 * sidebar/404 treatment from the dashboard design).
 *
 * `as` renders the wrapping element: a router Link by default (`to` is
 * configurable — the authed shell points it at `/dashboard`); pass
 * `as="span"` inside chrome that already provides its own link.
 */
export function BrandWordmark({
  as = 'link',
  to = '/',
  size = 'md',
  invert = false,
  footer = false,
}: {
  as?: 'link' | 'span'
  to?: string
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'display'
  /** for dark chrome: forge-orange ink on the dark surface */
  invert?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const textSize =
    size === 'sm'
      ? cm.textSize('xl')
      : size === 'lg'
        ? cm.textSize('3xl')
        : size === 'xl'
          ? cm.textSize('5xl')
          : size === 'display'
            ? cm.textSize({ px: 80 })
            : cm.textSize('2xl')
  const mark = (
    <span
      data-mol-id={footer ? 'brand-wordmark-footer' : 'brand-wordmark'}
      className={cm.cn(
        cm.fontWeight('black'),
        cm.letterSpacing('tighter'),
        cm.lineHeight('none'),
        cm.userSelect('none'),
        textSize,
        invert ? cm.textColor('primary') : cm.textColor('on-surface'),
      )}
    >
      {APP_NAME}
    </span>
  )
  if (as === 'span') return mark
  return (
    <Link
      to={to}
      aria-label={APP_NAME}
      className={cm.cn(cm.displayInlineBlock, cm.flexShrink(0), cm.lineHeight('none'))}
    >
      {mark}
    </Link>
  )
}
