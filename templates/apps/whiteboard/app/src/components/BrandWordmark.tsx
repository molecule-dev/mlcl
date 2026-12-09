import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the logo tile + wordmark render.
 *
 * Every surface (landing nav, authed shell sidebar/top bar/drawer, auth
 * pages, footer) consumes this component so the brand is byte-identical
 * across the app: the gradient tile carrying the dashboard_customize glyph
 * plus the heavy tight-tracked wordmark, both driven by `branding.ts` and
 * the brand tokens. Nothing else may render `APP_NAME` as a brand
 * (grep-enforced by scripts/verify-brand-consistency.mjs and asserted per
 * page by e2e/brand.spec.ts via
 * [data-mol-id={footer ? "brand-wordmark-footer" : "brand-wordmark"}]).
 *
 * `as` renders the wrapping element: a router Link to `/` by default;
 * pass `as="span"` inside chrome that already provides its own link
 * (the shell sidebar/top-bar brand slots, the footer lockup).
 *
 * `withTagline` stacks the branding.ts tagline under the wordmark where a
 * surface carries it (the sidebar's full brand row).
 * `invert` renders the light-on-dark variant for dark chrome.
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
  /** stack the branding.ts tagline under the wordmark (sidebar brand row) */
  withTagline?: boolean
  /** for dark chrome: tile + text on the dark surface (light ink) */
  invert?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const tileSize =
    size === 'sm'
      ? cm.cn(cm.h(8), cm.w(8), cm.cornerRadius('lg'), cm.shadow())
      : size === 'lg'
        ? cm.cn(cm.h(10), cm.w(10), cm.cornerRadius('xl'), cm.shadow('lg'))
        : cm.cn(cm.h(9), cm.w(9), cm.cornerRadius('xl'), cm.shadow('md'))
  const iconSize =
    size === 'sm' ? cm.textSize({ px: 18 }) : size === 'lg' ? cm.textSize('xl') : cm.textSize('lg')
  const textSize =
    size === 'sm' ? cm.textSize('lg') : size === 'lg' ? cm.textSize('xl') : cm.textSize('lg')
  const mark = (
    <span
      data-mol-id={footer ? 'brand-wordmark-footer' : 'brand-wordmark'}
      className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0))}
    >
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.flexShrink(0),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-hover'),
          cm.textColor('white'),
          tileSize,
        )}
      >
        <span
          className={cm.cn(iconSize, 'material-symbols-outlined')}
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          dashboard_customize
        </span>
      </span>
      <span className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.minW(0))}>
        <span
          className={cm.cn(
            cm.textTruncate,
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.lineHeight('none'),
            textSize,
            invert ? cm.textColor('white') : cm.textColor('on-surface'),
          )}
        >
          {APP_NAME}
        </span>
        {withTagline ? (
          <span
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mt', 0.5),
              invert ? cm.textColor('white', 60) : cm.textColor('on-surface-variant'),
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
    <Link to="/" className={cm.cn('group', cm.flexShrink(0))} aria-label={APP_NAME}>
      {mark}
    </Link>
  )
}
