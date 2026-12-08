import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the logo tile + wordmark render.
 *
 * Every surface (landing nav, landing footer, authed mobile top bar +
 * drawer) consumes this component so the brand is byte-identical across
 * the app: the primary→secondary gradient camera tile and the editorial
 * italic-serif wordmark (the design's Newsreader headline treatment),
 * both driven by `branding.ts` and the brand tokens. Nothing else may
 * render `APP_NAME` as a brand (grep-enforced by
 * scripts/verify-brand-consistency.mjs).
 *
 * `as` renders the wrapping element: a router Link to `/` by default;
 * pass `as="span"` inside chrome that already provides its own link (the
 * shell's `layout-brand` Link). `footer` carries brand-wordmark-footer so
 * the per-page "exactly one brand-wordmark" e2e contract stays
 * header-scoped. `invert` is for dark chrome (light ink) — every current
 * surface is light, so it stays unused.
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
        ? cm.cn(cm.h(8), cm.w(8))
        : cm.cn(cm.h(7), cm.w(7))
  const iconSize = size === 'sm' ? cm.textSize('sm') : cm.textSize('base')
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
          cm.shadow('md'),
          cm.flexShrink(0),
          cm.textColor('white'),
        )}
        style={{
          background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
        }}
      >
        <span className={cm.cn('material-symbols-outlined', iconSize)}>camera</span>
      </span>
      <span
        className={cm.cn(
          cm.italic,
          cm.fontWeight('light'),
          cm.letterSpacing('tight'),
          cm.whiteSpace('nowrap'),
          textSize,
          invert ? cm.textColor('surface') : cm.textColor('on-surface'),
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
