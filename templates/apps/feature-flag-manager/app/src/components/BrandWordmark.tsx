import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * The app's brand mark — the ONLY place the logo tile + wordmark render.
 *
 * Every surface (landing nav, authed sidebar + mobile top bar, auth
 * cards) consumes this component so the brand is byte-identical across
 * the app: the triangular pennant glyph on its pole, the extrabold
 * wordmark, both driven by `branding.ts` and the brand tokens. Nothing
 * else may render `APP_NAME` as a brand (grep-enforced by
 * scripts/verify-brand-consistency.mjs and asserted per page by e2e via
 * [data-mol-id={footer ? "brand-wordmark-footer" : "brand-wordmark"}]).
 *
 * `as` renders the wrapping element: a router Link to `/` by default;
 * pass `as="span"` inside chrome that already provides its own link
 * (the sidebar/mobile Links and the auth-card headers keep their own
 * chrome and classes).
 */
export function BrandWordmark({
  as = 'link',
  size = 'md',
  pulse = false,
  invert = false,
  footer = false,
}: {
  as?: 'link' | 'span'
  size?: 'sm' | 'md' | 'lg'
  /** "live" pulse dot after the wordmark (sidebar header). */
  pulse?: boolean
  /** for light chrome: ink on the light surface */
  invert?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}) {
  const cm = getClassMap()
  const textClass =
    size === 'sm' ? cm.textSize('base') : size === 'lg' ? cm.textSize('3xl') : cm.textSize('xl')
  const flagPx = size === 'sm' ? 14 : size === 'lg' ? 26 : 18
  const mark = (
    <span
      data-mol-id={footer ? 'brand-wordmark-footer' : 'brand-wordmark'}
      className={cm.cn(
        cm.display('inline-flex'),
        cm.alignItems('center'),
        cm.gap(2),
        cm.fontWeight('extrabold'),
        cm.letterSpacing('tight'),
        textClass,
      )}
      style={{ color: invert ? 'var(--color-surface)' : 'var(--color-text)' }}
      aria-label={APP_NAME}
    >
      <svg
        viewBox="0 0 24 24"
        width={flagPx}
        height={flagPx}
        aria-hidden="true"
        className={cm.cn(cm.flexShrink(0))}
      >
        <path
          d="M5 3 L5 21"
          stroke="var(--color-primary)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <path
          d="M5 4 L20 8 L5 12 Z"
          fill="var(--color-primary)"
          stroke="var(--color-primary)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
      <span>{APP_NAME}</span>
      {pulse ? (
        <span
          className={cm.cn(
            cm.sp('ml', 1),
            cm.display('inline-block'),
            cm.h(2),
            cm.w(2),
            cm.cornerRadius('full'),
            cm.animation('pulse'),
          )}
          style={{
            backgroundColor: 'var(--color-primary)',
            boxShadow: `0 0 0 3px color-mix(in srgb, var(--color-primary) 25%, transparent)`,
          }}
          aria-hidden="true"
        />
      ) : null}
    </span>
  )
  if (as === 'span') return mark
  return (
    <Link to="/" className={cm.cn('group', cm.flexShrink(0))} aria-label={APP_NAME}>
      {mark}
    </Link>
  )
}
