import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'

/**
 * Shiftly's brand mark — the ONLY place the tile + wordmark render.
 *
 * Every surface (landing nav, authed shell, auth brand panel, footer)
 * consumes this component so the brand is byte-identical across the app:
 * the schedule glyph in the primary tile and the display-face bold
 * wordmark, both driven by `branding.ts`. Nothing else may render
 * `APP_NAME` as a brand (grep-enforced by
 * scripts/verify-brand-consistency.mjs and asserted per page by
 * e2e/brand.spec.ts via [data-mol-id={footer ? "brand-wordmark-footer" : "brand-wordmark"}]).
 *
 * `as` renders the wrapping element: a router Link to `/` by default;
 * pass `as="span"` inside chrome that already provides its own link.
 * `invert` is for the auth panel's primary gradient: on-primary ink with
 * a frosted tile instead of the solid primary tile.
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
  /** on the gradient auth panel: frosted tile + on-primary ink */
  invert?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tileSize =
    size === 'sm'
      ? cm.cn(cm.h(7), cm.w(7), cm.cornerRadius('lg'))
      : size === 'lg'
        ? cm.cn(cm.h(9), cm.w(9), cm.cornerRadius('xl'))
        : cm.cn(cm.h(8), cm.w(8), cm.cornerRadius('xl'))
  const glyphSize =
    size === 'sm'
      ? cm.textSize('base')
      : size === 'lg'
        ? cm.textSize({ px: 20 })
        : cm.textSize({ px: 18 })
  const textSize =
    size === 'lg' ? cm.textSize('2xl') : size === 'sm' ? cm.textSize('base') : cm.textSize('lg')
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
          cm.flexShrink(0),
          invert
            ? cm.bgColor('on-primary', 15)
            : cm.cn(
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.shadow('sm'),
                cm.shadowColor('primary', 25),
              ),
        )}
      >
        <span className={cm.cn('material-symbols-outlined', glyphSize)}>schedule</span>
      </span>
      <span className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.minW(0))}>
        <span
          className={cm.cn(
            cm.fontFamily('display'),
            cm.letterSpacing('tight'),
            cm.lineHeight('none'),
            cm.textTruncate,
            textSize,
            invert
              ? cm.cn(
                  cm.fontWeight('black'),
                  cm.letterSpacing('tighter'),
                  cm.textColor('on-primary'),
                )
              : cm.cn(cm.fontWeight('bold'), cm.textColor('primary')),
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
              invert ? cm.textColor('on-primary', 80) : cm.textColor('on-surface-variant'),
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
