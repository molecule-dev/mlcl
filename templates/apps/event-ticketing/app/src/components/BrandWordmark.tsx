import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the Turnstile lockup renders.
 *
 * Every surface (landing nav + footer, discovery nav, authed layout brand,
 * auth shells' panel + mobile header) consumes this component so the brand
 * is identical everywhere: the filled `confirmation_number` glyph in the
 * primary→secondary gradient tile beside the `font-extrabold
 * tracking-tighter` wordmark. Nothing else may render `APP_NAME` as a brand
 * (grep-enforced by scripts/verify-brand-consistency.mjs via
 * [data-mol-id={footer ? "brand-wordmark-footer" : "brand-wordmark"}]).
 *
 * `as` renders the wrapping element: a router Link by default (`to` is
 * configurable); pass `as="span"` inside chrome that already provides its
 * own link. `invert` is for dark chrome — the auth panel's frosted-glass
 * tile with the 3xl white wordmark.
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
  size?: 'sm' | 'md' | 'lg'
  /** for dark chrome: frosted-glass tile + light ink */
  invert?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const tileCls =
    size === 'sm'
      ? cm.cn(cm.w(8), cm.h(8), cm.cornerRadius('lg'))
      : size === 'lg'
        ? cm.cn(cm.w(10), cm.h(10), cm.cornerRadius('xl'))
        : cm.cn(cm.w(9), cm.h(9), cm.cornerRadius('xl'))
  const glyphCls =
    size === 'sm' ? cm.textSize('base') : size === 'lg' ? cm.textSize('2xl') : cm.textSize('lg')
  const textSize =
    size === 'sm' ? cm.textSize('lg') : size === 'lg' ? cm.textSize('3xl') : cm.textSize('2xl')
  const mark = (
    <span
      data-mol-id={footer ? 'brand-wordmark-footer' : 'brand-wordmark'}
      className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0))}
    >
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.shrink0,
          tileCls,
          invert
            ? cm.cn(cm.bgColor('surface', 15), cm.backdropBlur('md'))
            : cm.cn(cm.textColor('white'), cm.shadow('md'), cm.shadowColor('primary', 30)),
        )}
        style={
          invert
            ? undefined
            : {
                background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
              }
        }
      >
        <span
          className={cm.cn(
            glyphCls,
            'material-symbols-outlined',
            invert ? cm.textColor('white') : undefined,
          )}
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          confirmation_number
        </span>
      </span>
      <span
        className={cm.cn(
          textSize,
          cm.fontWeight('extrabold'),
          cm.letterSpacing('tighter'),
          cm.lineHeight('none'),
          cm.textTruncate,
          invert ? cm.textColor('white') : '',
        )}
        style={invert ? undefined : { color: 'var(--color-primary)' }}
      >
        {APP_NAME}
      </span>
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
