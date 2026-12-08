import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the logo glyph + wordmark render.
 *
 * Every surface (marketing nav, footer, shell top bar + drawer) consumes
 * this component so the brand is byte-identical across the app: the globe
 * glyph beside the bold tracking-tighter wordmark (the login design's
 * treatment), both driven by `branding.ts` and the brand tokens. Nothing
 * else may render `APP_NAME` as a brand (grep-enforced by
 * scripts/verify-brand-consistency.mjs).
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
  /** for dark chrome: glyph + text on the dark surface (light ink) */
  invert?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const glyphSize = size === 'sm' ? 18 : size === 'lg' ? 28 : 22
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
          cm.iconGlyphFont,
          cm.flexShrink(0),
          invert ? cm.textColor('surface') : cm.textColor('primary'),
        )}
        style={{ fontSize: glyphSize }}
      >
        globe
      </span>
      <span className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.minW(0))}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.letterSpacing('tighter'),
            cm.lineHeight('none'),
            cm.textTruncate,
            textSize,
            invert ? cm.textColor('surface') : cm.textColor('on-surface'),
          )}
        >
          {APP_NAME}
        </span>
        {withTagline ? (
          <span
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.letterSpacing('widest'),
              cm.textTransform('uppercase'),
              cm.whiteSpace('nowrap'),
              cm.sp('mt', 1),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('brand.tagline', {}, { defaultValue: 'Meaning without borders' })}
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
