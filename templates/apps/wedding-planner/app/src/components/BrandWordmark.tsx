import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the logo tile + wordmark render.
 *
 * Every surface (landing nav, authed shell top bar/drawer, auth panel hero,
 * public RSVP nav) consumes this component so the brand is byte-identical
 * across the app: the design's italic headline-serif wordmark with its
 * primary-container dot, driven by `branding.ts` and the brand tokens.
 * Nothing else may render `APP_NAME` as a brand (grep-enforced by
 * scripts/verify-brand-consistency.mjs).
 *
 * `as` renders the wrapping element: a router Link to `/` by default; pass
 * `as="span"` inside chrome that already provides its own link. `invert`
 * drops the default ink color for dark chrome (the auth panel hero), where
 * the surrounding surface already paints the wordmark light.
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
  /** for dark chrome: inherit the panel's light ink instead of text-on-surface */
  invert?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const textSize =
    size === 'sm' ? cm.textSize('xl') : size === 'lg' ? cm.textSize('3xl') : cm.textSize('2xl')
  const mark = (
    <span
      data-mol-id={footer ? 'brand-wordmark-footer' : 'brand-wordmark'}
      className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexShrink(0), cm.minW(0))}
    >
      <span className={cm.cn(cm.flex({ direction: 'col' }), cm.minW(0))}>
        <span
          className={cm.cn(
            cm.fontFamily('headline'),
            cm.italic,
            cm.letterSpacing('tight'),
            cm.lineHeight('none'),
            cm.whiteSpace('nowrap'),
            textSize,
            invert ? '' : cm.textColor('on-surface'),
          )}
        >
          {APP_NAME}
          <span
            className={cm.cn(
              cm.w(1.5),
              cm.h(1.5),
              cm.cornerRadius('full'),
              cm.bgColor('primary-container'),
              cm.display('inline-block'),
              cm.sp('ml', 1.5),
              cm.sp('mb', 1),
            )}
            aria-hidden="true"
          />
        </span>
        {withTagline ? (
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.letterSpacing('widest'),
              cm.textTransform('uppercase'),
              cm.whiteSpace('nowrap'),
              cm.sp('mt', 1),
              invert ? cm.textColor('white', 70) : cm.textColor('on-surface-variant'),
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
    <Link
      to="/"
      className={cm.cn(cm.flex({ align: 'center' }), cm.flexShrink(0))}
      aria-label={APP_NAME}
    >
      {mark}
    </Link>
  )
}
