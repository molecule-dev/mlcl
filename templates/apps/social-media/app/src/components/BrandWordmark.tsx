import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'

/**
 * Vivid's brand mark — the ONLY place the tile + wordmark render.
 *
 * Every surface (landing nav, authed shell, footer) consumes this component
 * so the brand is byte-identical across the app: the filled bolt glyph in
 * the pink→vivid gradient tile and the extrabold tracking-tight wordmark,
 * both driven by `branding.ts` and the landing gradient tokens. Nothing
 * else may render `APP_NAME` as a brand (grep-enforced by
 * scripts/verify-brand-consistency.mjs and asserted per page by
 * e2e/brand.spec.ts via [data-mol-id={footer ? "brand-wordmark-footer" : "brand-wordmark"}]).
 *
 * `as` renders the wrapping element: a router Link to `/` by default;
 * pass `as="span"` inside chrome that already provides its own link.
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
  withTagline?: boolean
  /** dark chrome: light wordmark */
  invert?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tileSize =
    size === 'sm'
      ? cm.cn(cm.w(7), cm.h(7))
      : size === 'lg'
        ? cm.cn(cm.w(9), cm.h(9))
        : cm.cn(cm.w(8), cm.h(8))
  const glyphSize =
    size === 'sm'
      ? cm.textSize('base')
      : size === 'lg'
        ? cm.textSize('xl')
        : cm.textSize({ px: 18 })
  const textSize =
    size === 'sm' ? cm.textSize('base') : size === 'lg' ? cm.textSize('2xl') : cm.textSize('xl')
  const mark = (
    <span
      data-mol-id={footer ? 'brand-wordmark-footer' : 'brand-wordmark'}
      className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0))}
    >
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.display('inline-flex'),
          cm.cornerRadius('full'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.flexShrink(0),
          tileSize,
          'landing-vivid-gradient',
          cm.textColor('white'),
          cm.shadow(),
        )}
      >
        {/* Tile owns the sizing/centering — never the glyph span. */}
        <span
          className={cm.cn('material-symbols-outlined', glyphSize)}
          style={{ fontVariationSettings: "'FILL' 1" }}
        >
          bolt
        </span>
      </span>
      <span className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.minW(0))}>
        <span
          className={cm.cn(
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.lineHeight('none'),
            cm.textTruncate,
            textSize,
            invert ? cm.textColor('surface') : cm.textColor('primary'),
          )}
        >
          {APP_NAME}
        </span>
        {withTagline ? (
          <span
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('block'),
              cm.textSize({ px: 10 }),
              cm.letterSpacing('widest'),
              cm.textTransform('uppercase'),
              cm.whiteSpace('nowrap'),
              cm.sp('mt', 1),
              invert ? cm.textColor('surface', 80) : cm.textColor('on-surface-variant'),
            )}
          >
            {t('brand.tagline', {}, { defaultValue: APP_TAGLINE })}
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
