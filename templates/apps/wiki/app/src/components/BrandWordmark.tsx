import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the brand lockup renders.
 *
 * Every surface (landing nav, auth pages, sidebar tree, footer) consumes
 * this component so the brand is byte-identical across the app: the filled
 * landscape glyph in the primary ink plus the bold tight-tracked wordmark,
 * per the design's nav lockup, driven by `branding.ts` and the brand
 * tokens. Nothing else may render `APP_NAME` as a brand (grep-enforced by
 * scripts/verify-brand-consistency.mjs and asserted per page by
 * e2e/brand.spec.ts via [data-mol-id={footer ? "brand-wordmark-footer" : "brand-wordmark"}]).
 *
 * `as` renders the wrapping element: a router Link to `/` by default;
 * pass `as="span"` inside chrome that already provides its own link
 * (the sidebar tree's home link, the footer lockup).
 *
 * `subtitle` stacks a secondary line (the workspace name in the sidebar)
 * under the wordmark — pass it through `t()` from the caller.
 * `invert` renders the light-on-dark variant for dark chrome.
 */
export function BrandWordmark({
  as = 'link',
  size = 'md',
  invert = false,
  footer = false,
  subtitle,
}: {
  as?: 'link' | 'span'
  size?: 'sm' | 'md' | 'lg'
  /** for dark chrome: glyph + text on the dark surface (light ink) */
  invert?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
  /** optional secondary line under the wordmark (already-translated copy) */
  subtitle?: string
}) {
  const cm = getClassMap()
  const iconSize =
    size === 'sm' ? cm.textSize('lg') : size === 'lg' ? cm.textSize('2xl') : cm.textSize('xl')
  const textSize =
    size === 'sm' ? cm.textSize('lg') : size === 'lg' ? cm.textSize('2xl') : cm.textSize('xl')
  const mark = (
    <span
      data-mol-id={footer ? 'brand-wordmark-footer' : 'brand-wordmark'}
      className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0))}
    >
      <span
        aria-hidden="true"
        className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.flexShrink(0), iconSize)}
        style={{ fontVariationSettings: "'FILL' 1" }}
      >
        landscape
      </span>
      <span className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.minW(0))}>
        <span
          className={cm.cn(
            cm.textTruncate,
            cm.fontWeight('bold'),
            cm.letterSpacing('tighter'),
            cm.lineHeight('none'),
            textSize,
            invert ? cm.textColor('white') : cm.textColor('on-surface'),
          )}
        >
          {APP_NAME}
        </span>
        {subtitle ? (
          <span
            className={cm.cn(
              cm.textTruncate,
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.sp('mt', 0.5),
            )}
          >
            {subtitle}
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
