import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the logo tile + wordmark render.
 *
 * Every surface (landing nav, authed shell sidebar/top bar, auth pages,
 * 404 header, footer) consumes this component so the brand is byte-identical
 * across the app: the rounded tile carrying the cloud_sync glyph plus the
 * heavy tight-tracked wordmark with the colored accent dot, both driven by
 * `branding.ts` and the brand tokens. Nothing else may render `APP_NAME` as
 * a brand (grep-enforced by scripts/verify-brand-consistency.mjs and
 * asserted per page by e2e/brand.spec.ts via
 * [data-mol-id={footer ? "brand-wordmark-footer" : "brand-wordmark"}]).
 *
 * `as` renders the wrapping element: a router Link to `/` by default;
 * pass `as="span"` inside chrome that already provides its own link
 * (the shell sidebar/top-bar brand slots, the footer lockup).
 *
 * `size="lg"` is the auth hero scale — display-weight text-only lockup,
 * no tile, matching the auth panel's oversized brand.
 * `invert` renders the light-on-dark variant for dark chrome.
 */
export function BrandWordmark({
  as = 'link',
  size = 'md',
  invert = false,
  footer = false,
}: {
  as?: 'link' | 'span'
  size?: 'sm' | 'md' | 'lg'
  /** for dark chrome: tile + text on the dark surface (light ink) */
  invert?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const mark = (
    <span
      data-mol-id={footer ? 'brand-wordmark-footer' : 'brand-wordmark'}
      className={cm.cn(
        cm.display('inline-flex'),
        cm.alignItems('center'),
        cm.minW(0),
        size === 'lg' ? cm.alignItems('baseline') : cm.gap(2),
      )}
    >
      {size !== 'lg' ? (
        <span
          aria-hidden="true"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.flexShrink(0),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.cornerRadius('lg'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            size === 'sm' ? cm.cn(cm.h(7), cm.w(7)) : cm.cn(cm.h(8), cm.w(8)),
          )}
        >
          <span
            className={cm.cn(
              'material-symbols-outlined',
              size === 'sm' ? cm.textSize('base') : cm.textSize({ px: 20 }),
            )}
          >
            cloud_sync
          </span>
        </span>
      ) : null}
      <span
        className={cm.cn(
          cm.textTruncate,
          cm.lineHeight('none'),
          size === 'lg'
            ? cm.cn(cm.textSize('4xl'), cm.fontWeight('black'), cm.letterSpacing('tighter'))
            : size === 'sm'
              ? cm.cn(cm.textSize('lg'), cm.fontWeight('extrabold'), cm.letterSpacing('tight'))
              : cm.cn(cm.textSize('xl'), cm.fontWeight('extrabold'), cm.letterSpacing('tight')),
          invert ? cm.textColor('white') : cm.textColor('on-surface'),
        )}
      >
        {APP_NAME}
        <span className={cm.textColor('primary')}>.</span>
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
