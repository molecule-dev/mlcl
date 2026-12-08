import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the logo tile + wordmark render.
 *
 * Every surface (landing nav, landing footer, authed TopBar, mobile Drawer)
 * consumes this component so the brand is byte-identical across the app: the
 * filled `park` glyph on the forest tile, the headline-font wordmark, both
 * driven by `branding.ts` and the design tokens. Nothing else may render
 * `APP_NAME` as a brand (grep-enforced by scripts/verify-brand-consistency.mjs).
 *
 * `as` renders the wrapping element: a router Link to `/` by default; pass
 * `as="span"` inside chrome that already provides its own link (the authed
 * TopBar links to `/tree`). `footer` carries brand-wordmark-footer so the
 * per-page "exactly one brand-wordmark" e2e contract stays header-scoped.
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
      ? cm.cn(cm.w(6), cm.h(6))
      : size === 'lg'
        ? cm.cn(cm.w(9), cm.h(9))
        : cm.cn(cm.w(8), cm.h(8))
  const iconSize = size === 'sm' ? cm.textSize('sm') : cm.textSize('base')
  const textSize =
    size === 'sm' ? cm.textSize('base') : size === 'lg' ? cm.textSize('lg') : cm.textSize('xl')
  const filled = { fontVariationSettings: "'FILL' 1" } as const
  const mark = (
    <span
      data-mol-id={footer ? 'brand-wordmark-footer' : 'brand-wordmark'}
      className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexShrink(0))}
    >
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          tileSize,
          cm.cornerRadius('md'),
          cm.shadow('sm'),
          cm.flexShrink(0),
          cm.textColor('white'),
        )}
        style={{ backgroundColor: 'var(--color-forest)' }}
      >
        <span className={cm.cn('material-symbols-outlined', iconSize)} style={filled}>
          park
        </span>
      </span>
      <span className={cm.cn(cm.flex({ direction: 'col' }), cm.whiteSpace('nowrap'))}>
        <span
          className={cm.cn(
            textSize,
            cm.fontWeight('semibold'),
            cm.lineHeight('none'),
            cm.letterSpacing('tight'),
          )}
          style={{ fontFamily: 'var(--font-headline)' }}
        >
          {APP_NAME}
        </span>
        {withTagline ? (
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.letterSpacing('widest'),
              cm.textTransform('uppercase'),
              cm.sp('mt', 0.5),
            )}
            style={{ color: 'var(--color-forest-hover)' }}
          >
            {t('landing.footer.tagline', {}, { defaultValue: 'Your family, connected' })}
          </span>
        ) : null}
      </span>
    </span>
  )
  if (as === 'span') return mark
  return (
    <Link to="/" className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexShrink(0))}>
      {mark}
    </Link>
  )
}
