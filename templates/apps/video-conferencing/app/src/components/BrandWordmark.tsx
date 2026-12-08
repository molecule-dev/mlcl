import type { ReactNode } from 'react'
import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the logo tile + wordmark render.
 *
 * Every surface (landing nav, sidebar, mobile top bar, auth brand panel,
 * lobby, footer) consumes this component so the brand is identical
 * everywhere: the filled `videocam` glyph in the gradient primary→secondary
 * tile + the headline-font extra-bold wordmark, driven by `branding.ts`.
 * Nothing else may render `APP_NAME` as a brand (grep-enforced by
 * scripts/verify-brand-consistency.mjs).
 *
 * `as` renders the wrapping element: a router Link to `/` by default;
 * pass `as="span"` inside chrome that already provides its own link
 * (the sidebar brand links to /dashboard, the mobile shell likewise).
 * `invert` is for the forced-dark chrome (auth brand panel, pre-join
 * lobby): frosted tile, light ink. `heading` renders the wordmark as the
 * page's h1 (pre-join lobby) so the document outline keeps its level.
 * `subline` renders a small caption under the wordmark (the workspace
 * name in the desktop sidebar).
 */
export function BrandWordmark({
  as = 'link',
  size = 'md',
  invert = false,
  heading = false,
  subline,
  footer = false,
}: {
  as?: 'link' | 'span'
  size?: 'sm' | 'md' | 'lg'
  /** for forced-dark chrome: frosted tile + light glyph/ink */
  invert?: boolean
  /** render the wordmark as the page's h1 (keeps the outline's level) */
  heading?: boolean
  /** small caption under the wordmark (sidebar: workspace name) */
  subline?: ReactNode
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const tile =
    size === 'sm'
      ? cm.cn(
          cm.w(8),
          cm.h(8),
          cm.cornerRadius('lg'),
          cm.shadow('md'),
          cm.shadowColor('primary', 30),
        )
      : size === 'lg'
        ? cm.cn(
            cm.w(12),
            cm.h(12),
            cm.cornerRadius('2xl'),
            cm.shadow('lg'),
            cm.shadowColor('primary', 30),
          )
        : cm.cn(
            cm.w(10),
            cm.h(10),
            cm.cornerRadius('xl'),
            cm.shadow('lg'),
            cm.shadowColor('primary', 30),
          )
  const glyphSize =
    size === 'sm' ? cm.textSize('lg') : size === 'lg' ? cm.textSize('2xl') : cm.textSize('xl')
  const textSize =
    size === 'sm' ? cm.textSize('base') : size === 'lg' ? cm.textSize('2xl') : cm.textSize('xl')
  const Wordmark = heading ? 'h1' : 'span'
  const mark = (
    <span
      data-mol-id={footer ? 'brand-wordmark-footer' : 'brand-wordmark'}
      className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.minW(0))}
    >
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          tile,
          cm.flexShrink(0),
          invert
            ? cm.cn(cm.bgColor('surface', 20), cm.backdropBlur('md'))
            : cm.cn(
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
              ),
        )}
      >
        <span className={cm.cn(glyphSize, cm.iconGlyphFont, cm.textColor('on-primary'))}>
          videocam
        </span>
      </span>
      <span className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.minW(0))}>
        <Wordmark
          className={cm.cn(
            cm.fontFamily('headline'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.lineHeight('none'),
            cm.textTruncate,
            cm.minW(0),
            textSize,
            invert ? cm.textColor('white') : cm.textColor('on-surface'),
          )}
        >
          {APP_NAME}
        </Wordmark>
        {subline ? (
          <span
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.sp('mt', 1),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.textTruncate,
            )}
          >
            {subline}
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
