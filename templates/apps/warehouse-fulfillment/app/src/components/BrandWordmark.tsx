import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the logo tile + wordmark render.
 *
 * Every surface (landing nav, authed shell sidebar/top bar, auth pages,
 * footer) consumes this component so the brand is byte-identical across
 * the app: the gradient tile carrying the local_shipping glyph plus the
 * heavy tight-tracked wordmark, both driven by `branding.ts` and the brand
 * tokens. Nothing else may render `APP_NAME` as a brand (grep-enforced by
 * scripts/verify-brand-consistency.mjs and asserted per page by
 * e2e/brand.spec.ts via [data-mol-id={footer ? "brand-wordmark-footer" : "brand-wordmark"}]).
 *
 * `as` renders the wrapping element: a router Link to `/` by default;
 * pass `as="span"` inside chrome that already provides its own link
 * (the shell sidebar/top-bar brand slots, the footer lockup).
 *
 * `invert` renders the light wordmark ink for dark chrome (the auth
 * panel and the navy sidebar); the tile's gradient works on both.
 * `subtitle` stacks the "Fulfillment Console" kicker under the wordmark
 * where a surface carries it (shell sidebar, mobile top bar, auth panel) —
 * pass it through `t()` from the caller.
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
  /** for dark chrome: light wordmark ink (tile gradient unchanged) */
  invert?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
  /** optional kicker stacked under the wordmark (already-translated copy) */
  subtitle?: string
}) {
  const cm = getClassMap()
  const tileSize =
    size === 'sm'
      ? cm.cn(cm.h(8), cm.w(8), cm.cornerRadius('lg'))
      : size === 'lg'
        ? cm.cn(
            cm.h(11),
            cm.w(11),
            cm.cornerRadius('xl'),
            cm.shadow('lg'),
            cm.shadowColor('primary', 40),
          )
        : cm.cn(
            cm.h(10),
            cm.w(10),
            cm.cornerRadius('xl'),
            cm.shadow(),
            cm.shadowColor('primary', 30),
          )
  const textSize =
    size === 'sm' ? cm.textSize('base') : size === 'lg' ? cm.textSize('xl') : cm.textSize('lg')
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
          cm.gradientTo('secondary'),
          cm.textColor('on-primary'),
          tileSize,
        )}
      >
        <span className="material-symbols-outlined" data-icon="local_shipping">
          local_shipping
        </span>
      </span>
      <span className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.minW(0))}>
        <span
          className={cm.cn(
            cm.textTruncate,
            cm.fontWeight('black'),
            cm.letterSpacing('tighter'),
            cm.lineHeight('none'),
            textSize,
            footer
              ? cm.textColor({ var: '--wf-footer-fg' })
              : invert
                ? cm.textColor('white')
                : cm.textColor('primary'),
          )}
        >
          {APP_NAME}
        </span>
        {subtitle ? (
          <span
            className={cm.cn(
              cm.sp('mt', 1),
              cm.textTruncate,
              cm.textSize({ px: 10 }),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.18 }),
              invert ? cm.textColor('white', 50) : cm.textColor('on-surface-variant'),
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
