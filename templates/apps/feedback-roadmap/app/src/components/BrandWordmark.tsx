import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the logo tile + wordmark render.
 *
 * Every surface (landing nav, auth shell header, 404 sign-off) consumes this
 * component so the brand is byte-identical across the app: the
 * `all_inclusive` glyph on the primary tile and the semibold tracking-tight
 * wordmark, both driven by `branding.ts` and the design tokens. Nothing else
 * may render `APP_NAME` as a brand (grep-enforced by
 * scripts/verify-brand-consistency.mjs).
 *
 * `as` renders the wrapping element: a router Link to `/` by default; pass
 * `as="span"` inside chrome that already provides its own link. `footer`
 * carries brand-wordmark-footer so the per-page "exactly one brand-wordmark"
 * e2e contract stays header-scoped.
 */
export function BrandWordmark({
  as = 'link',
  size = 'md',
  withTagline = false,
  footer = false,
}: {
  as?: 'link' | 'span'
  size?: 'sm' | 'md' | 'lg'
  withTagline?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tileSize =
    size === 'sm'
      ? cm.cn(cm.w(6), cm.h(6), cm.cornerRadius('md'), cm.shadow('xs'))
      : cm.cn(cm.w(7), cm.h(7), cm.cornerRadius('lg'), cm.shadow('sm'))
  const iconSize = size === 'sm' ? cm.textSize({ px: 16 }) : cm.textSize({ px: 18 })
  const textSize = size === 'sm' ? cm.textSize('base') : cm.textSize('lg')
  const mark = (
    <span
      data-mol-id={footer ? 'brand-wordmark-footer' : 'brand-wordmark'}
      className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.minW(0))}
    >
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.bgColor('primary'),
          cm.textColor('on-primary'),
          cm.flexShrink(0),
          tileSize,
        )}
      >
        <span className={cm.cn('material-symbols-outlined', iconSize)}>all_inclusive</span>
      </span>
      <span className={cm.cn(cm.flex({ direction: 'col' }), cm.whiteSpace('nowrap'))}>
        <span
          className={cm.cn(
            textSize,
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
            cm.letterSpacing('tight'),
            cm.lineHeight('none'),
          )}
        >
          {APP_NAME}
        </span>
        {withTagline ? (
          <span
            className={cm.cn(
              cm.fontWeight('medium'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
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
    <Link to="/" className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexShrink(0))}>
      {mark}
    </Link>
  )
}
