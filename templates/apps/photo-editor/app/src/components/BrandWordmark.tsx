/**
 * Lustra's brand mark — the ONLY place the aperture-disc glyph + italic
 * gradient wordmark render. Every surface (landing nav, public footer,
 * sidebar header, editor top bar, auth-page header) consumes this component
 * so the brand is identical across the app. Driven by `branding.ts`.
 * Nothing else may render `APP_NAME` as a brand (grep-enforced by
 * scripts/verify-brand-consistency.mjs via
 * [data-mol-id={footer ? "brand-wordmark-footer" : "brand-wordmark"}]).
 *
 * Translated from animation-tool's VivaceWordmark.tsx; recoloured for
 * the violet/magenta palette in DESIGN.md and given a small "aperture"
 * mark to anchor the name as a photo-editor brand.
 *
 * `to` wraps the wordmark in a router Link to that path (omit inside
 * chrome that already provides its own link). `footer` renders the footer
 * lockup and carries brand-wordmark-footer so the per-page "exactly one
 * brand-wordmark" e2e contract stays header-scoped.
 */
import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

interface BrandWordmarkProps {
  size?: 'sm' | 'md' | 'lg' | 'xl'
  /** Wrap the wordmark in a router Link to this path. */
  to?: string
  /** Show the small aperture-disc glyph next to the wordmark. */
  showMark?: boolean
  /** footer lockup: carries brand-wordmark-footer so the per-page
      "exactly one brand-wordmark" e2e contract stays header-scoped */
  footer?: boolean
}

const SIZE_CLASS: Record<NonNullable<BrandWordmarkProps['size']>, string> = {
  get sm() {
    return getClassMap().textSize('lg')
  },
  get md() {
    return getClassMap().textSize('2xl')
  },
  get lg() {
    return getClassMap().textSize('3xl')
  },
  get xl() {
    return getClassMap().textSize('5xl')
  },
}

const MARK_SIZE: Record<NonNullable<BrandWordmarkProps['size']>, string> = {
  get sm() {
    return getClassMap().cn(
      getClassMap().w(6),
      getClassMap().h(6),
      getClassMap().textSize({ px: 16 }),
    )
  },
  get md() {
    return getClassMap().cn(
      getClassMap().w(8),
      getClassMap().h(8),
      getClassMap().textSize({ px: 20 }),
    )
  },
  get lg() {
    return getClassMap().cn(
      getClassMap().w(10),
      getClassMap().h(10),
      getClassMap().textSize({ px: 24 }),
    )
  },
  get xl() {
    return getClassMap().cn(
      getClassMap().w(14),
      getClassMap().h(14),
      getClassMap().textSize({ px: 32 }),
    )
  },
}

export function BrandWordmark({
  size = 'md',
  to,
  showMark = true,
  footer = false,
}: BrandWordmarkProps) {
  const cm = getClassMap()

  const inner = (
    <span
      data-mol-id={footer ? 'brand-wordmark-footer' : 'brand-wordmark'}
      className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0))}
    >
      {showMark && (
        <span
          aria-hidden="true"
          className={cm.cn(
            MARK_SIZE[size],
            cm.flex({ align: 'center', justify: 'center' }),
            cm.cornerRadius('full'),
            cm.gradientDirection('br'),
            cm.gradientFrom({ var: '--photo-accent' }),
            cm.gradientVia({ var: '--photo-panel-text-highlight' }),
            cm.gradientTo({ var: '--photo-danger' }),
            cm.textColor('white'),
            cm.shadow('md'),
            cm.overflow('hidden'),
            cm.flexShrink(0),
          )}
        >
          <span
            className={cm.cn('material-symbols-outlined')}
            aria-hidden="true"
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            image
          </span>
        </span>
      )}
      <span
        className={cm.cn(
          SIZE_CLASS[size],
          cm.fontWeight('black'),
          cm.italic,
          cm.letterSpacing('tighter'),
          cm.textColor('transparent'),
          cm.bgClip('text'),
          cm.gradientDirection('r'),
          cm.gradientFrom({ var: '--photo-panel-text-highlight' }),
          cm.gradientVia({ var: '--photo-accent' }),
          cm.gradientTo({ var: '--photo-danger' }),
        )}
      >
        {APP_NAME}
      </span>
    </span>
  )

  if (to) {
    return (
      <Link to={to} aria-label={`${APP_NAME} home`}>
        {inner}
      </Link>
    )
  }

  return inner
}

export default BrandWordmark
