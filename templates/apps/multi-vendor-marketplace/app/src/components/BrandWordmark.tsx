import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the logo tile + wordmark render.
 *
 * Every surface (landing nav + footer, auth shell panel + mobile lockup,
 * vendor-onboarding header) consumes this component so the brand is
 * byte-identical across the app: the `storefront` glyph in the primary
 * tile and the headline-font black wordmark, both driven by
 * `branding.ts` tokens. Nothing else may render `APP_NAME` as a brand
 * (grep-enforced by scripts/verify-brand-consistency.mjs via
 * [data-mol-id={footer ? "brand-wordmark-footer" : "brand-wordmark"}]).
 *
 * `as` renders the wrapping element: a router Link to `/` by default;
 * pass `as="span"` inside chrome that already provides its own link.
 */
export function BrandWordmark({
  as = 'link',
  size = 'md',
  footer = false,
}: {
  as?: 'link' | 'span'
  size?: 'sm' | 'md' | 'lg'
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const tile = size === 'sm' ? cm.cn(cm.h(8), cm.w(8)) : cm.cn(cm.h(9), cm.w(9))
  const glyph = size === 'sm' ? cm.textSize('base') : cm.textSize('lg')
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
          tile,
          cm.cornerRadius('xl'),
          cm.bgColor('primary'),
          cm.textColor('on-primary'),
          cm.flexShrink(0),
        )}
      >
        <span
          className={cm.cn('material-symbols-outlined', glyph)}
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          storefront
        </span>
      </span>
      <span
        className={cm.cn(
          '[font-family:var(--font-headline)]',
          cm.fontWeight('black'),
          cm.letterSpacing('tight'),
          cm.textColor('primary'),
          cm.lineHeight('none'),
          cm.textTruncate,
          textSize,
        )}
      >
        {APP_NAME}
      </span>
    </span>
  )
  if (as === 'span') return mark
  return (
    <Link to="/" className={cm.cn('group', cm.flexShrink(0), cm.minW(0))} aria-label={APP_NAME}>
      {mark}
    </Link>
  )
}
