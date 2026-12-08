/**
 * Studio stat tile — KPI-style card with mono-uppercase label, large numeric
 * value, optional delta pill and inline sparkline. Used on Dashboard and
 * Settings (storage usage).
 *
 * Pattern source: animation-tool/MotionStatTile.tsx adapted to the Rushes
 * cinematic palette (violet primary, pink accent).
 */
import type { ReactNode } from 'react'

import { getClassMap } from '@molecule/app-ui'

interface StudioStatTileProps {
  label: string
  value: string
  /** Optional unit suffix (px, GB, fps). */
  unit?: string
  /** Optional delta pill ("+12%", "-2"). */
  delta?: string
  /** "up" colors with violet, "down" with pink, "neutral" stays muted. */
  deltaTone?: 'up' | 'down' | 'neutral'
  /** Optional inline icon glyph. */
  icon?: string
  /** Optional sparkline data; values 0–100. */
  spark?: number[]
  /** Optional accent bar color. */
  accent?: 'violet' | 'pink' | 'cyan' | 'amber'
  children?: ReactNode
}

/** The accent bar's color (read by `cm.accentCard({ tone: 'custom' })` via `--mol-accent`). */
const ACCENT: Record<NonNullable<StudioStatTileProps['accent']>, string> = {
  violet: 'var(--video-cta-from)',
  pink: 'var(--video-cta-to)',
  cyan: 'var(--mol-color-info)',
  amber: 'var(--mol-color-warning)',
}

const DELTA_TONE: Record<NonNullable<StudioStatTileProps['deltaTone']>, string> = {
  get up() {
    return getClassMap().textColor({ var: '--video-link' })
  },
  get down() {
    return getClassMap().textColor({ var: '--video-link-hover' })
  },
  get neutral() {
    return getClassMap().textColor({ var: '--video-text-muted-alt' })
  },
}

export function StudioStatTile({
  label,
  value,
  unit,
  delta,
  deltaTone = 'neutral',
  icon,
  spark,
  accent = 'violet',
  children,
}: StudioStatTileProps) {
  const cm = getClassMap()

  return (
    <article
      className={cm.cn(
        cm.sp('p', 5),
        cm.accentCard({ tone: 'custom' }),
        cm.cornerRadius('xl'),
        cm.bgColor({ var: '--video-panel-bg' }),
        cm.borderWidth(),
        cm.borderColor({ var: '--video-border-subtle' }),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
      )}
      style={{ ['--mol-accent' as string]: ACCENT[accent] }}
    >
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
        <span className={cm.cn(cm.accentCardLabel({ tone: 'custom' }), cm.fontFamily('mono'))}>
          {label}
        </span>
        {icon && (
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 18 }),
              cm.textColor({ var: '--video-link' }),
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <div className={cm.cn(cm.flex({ align: 'baseline', gap: 2 }), cm.sp('mt', 2))}>
        <span
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('bold'),
            cm.fontFamily('mono'),
            cm.tabularNumbers,
            cm.textColor({ var: '--video-text-primary' }),
          )}
        >
          {value}
        </span>
        {unit && (
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontFamily('mono'),
              cm.textColor({ var: '--video-text-dim' }),
            )}
          >
            {unit}
          </span>
        )}
        {delta && (
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontFamily('mono'),
              cm.sp('ml', 'auto'),
              DELTA_TONE[deltaTone],
            )}
          >
            {delta}
          </span>
        )}
      </div>
      {spark && spark.length > 1 && (
        <svg
          viewBox="0 0 100 24"
          className={cm.cn(cm.sp('mt', 3), cm.w('full'), cm.h(6))}
          preserveAspectRatio="none"
          role="img"
          aria-hidden
        >
          <defs>
            <linearGradient
              id={`stat-spark-${label.replace(/\s+/g, '-')}`}
              x1="0"
              x2="0"
              y1="0"
              y2="1"
            >
              <stop offset="0%" stopColor="var(--video-cta-from)" stopOpacity="0.4" />
              <stop offset="100%" stopColor="var(--video-cta-from)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <polyline
            fill="none"
            stroke="var(--video-cta-from)"
            strokeWidth="1.5"
            points={spark
              .map(
                (v, i) =>
                  `${(i / (spark.length - 1)) * 100},${24 - (Math.max(0, Math.min(100, v)) / 100) * 22}`,
              )
              .join(' ')}
          />
          <polygon
            fill={`url(#stat-spark-${label.replace(/\s+/g, '-')})`}
            points={`0,24 ${spark
              .map(
                (v, i) =>
                  `${(i / (spark.length - 1)) * 100},${24 - (Math.max(0, Math.min(100, v)) / 100) * 22}`,
              )
              .join(' ')} 100,24`}
          />
        </svg>
      )}
      {children}
    </article>
  )
}

export default StudioStatTile
