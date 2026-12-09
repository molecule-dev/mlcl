import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * Glint's brand mark — the ONLY place the tile + wordmark render.
 *
 * Every surface (sidebar, mobile top bar, auth pages, public player,
 * footer) consumes this component so the brand is byte-identical across
 * the app: the graphic_eq glyph in the brand-gradient tile and the bold
 * tracking-tight wordmark, both driven by `branding.ts` and the brand
 * gradient tokens. Nothing else may render `APP_NAME` as a brand
 * (grep-enforced by scripts/verify-brand-consistency.mjs and asserted per
 * page by e2e/brand.spec.ts via
 * [data-mol-id={footer ? "brand-wordmark-footer" : "brand-wordmark"}]).
 *
 * `as` renders the wrapping element: a router Link to `/` by default;
 * pass `as="span"` inside chrome that already provides its own link.
 * `tagline` renders the small-caps line under the wordmark — pass the
 * ALREADY-TRANSLATED string from the surface's own t() call.
 * `invert` is for dark chrome (the public player): white ink.
 */
export function BrandWordmark({
  as = 'link',
  size = 'md',
  tagline,
  invert = false,
  footer = false,
}: {
  as?: 'link' | 'span'
  size?: 'sm' | 'md' | 'lg'
  /** small-caps line under the wordmark (already-translated string) */
  tagline?: string
  /** dark chrome (public player): white ink instead of on-surface */
  invert?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const tileSize =
    size === 'sm'
      ? cm.cn(cm.h(7), cm.w(7), cm.cornerRadius('lg'))
      : size === 'lg'
        ? cm.cn(
            cm.h(10),
            cm.w(10),
            cm.cornerRadius('xl'),
            cm.shadow('lg'),
            cm.shadowColor({ var: '--color-brand-gradient-from' }, 30),
          )
        : cm.cn(
            cm.h(8),
            cm.w(8),
            cm.cornerRadius('lg'),
            cm.shadow('md'),
            cm.shadowColor({ var: '--color-brand-gradient-from' }, 30),
          )
  const glyphSize =
    size === 'sm' ? cm.textSize('lg') : size === 'lg' ? cm.textSize('2xl') : cm.textSize('xl')
  const textSize = size === 'sm' ? cm.textSize('lg') : cm.textSize('xl')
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
          cm.gradientFrom({ var: '--color-brand-gradient-from' }),
          cm.gradientTo({ var: '--color-brand-gradient-to' }),
          tileSize,
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textColor('white'), glyphSize)}>
          graphic_eq
        </span>
      </span>
      <span className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.minW(0))}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.lineHeight('none'),
            cm.textTruncate,
            textSize,
            invert ? cm.textColor('white') : cm.textColor('on-surface'),
          )}
        >
          {APP_NAME}
        </span>
        {tagline ? (
          <span
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.2 }),
              cm.whiteSpace('nowrap'),
              cm.sp('mt', 1),
              cm.fontWeight('semibold'),
              invert ? cm.textColor('white', 60) : cm.textColor('on-surface-variant'),
            )}
          >
            {tagline}
          </span>
        ) : null}
      </span>
    </span>
  )
  if (as === 'span') return mark
  return (
    <Link to="/" className={cm.cn('group', cm.flexShrink(0))}>
      {mark}
    </Link>
  )
}
