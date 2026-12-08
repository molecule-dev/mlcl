/**
 * Gradient hero card — total runs in 6xl-extrabold, frosted-glass change pill,
 * decorative blurred orbs, inline SVG sparkline of run volume.
 *
 * Translated from personal-finance's NetWorthCard.tsx, retuned to Dendrite's
 * violet→cyan gradient with run-volume sparkline.
 */
import type { ReactNode } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface WorkflowHeroCardProps {
  /** Headline value (e.g. "12.4k runs today") — pre-formatted. */
  value: ReactNode
  label: string
  /** Frosted-glass change pill (e.g. "+18% vs yesterday"). */
  change?: { value: string; direction: 'up' | 'down' }
  /** Sparkline series of recent run-volume samples (0–N). */
  sparkline?: number[]
  /** Footer KPI quartet under the value. */
  kpis?: Array<{ label: string; value: string }>
}

export function WorkflowHeroCard({ value, label, change, sparkline, kpis }: WorkflowHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  // Build SVG sparkline path
  const points = sparkline ?? []
  const max = Math.max(1, ...points)
  const sparkPath = points.length
    ? points
        .map((v, i) => {
          const x = (i / Math.max(1, points.length - 1)) * 320
          const y = 60 - (v / max) * 50
          return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
        })
        .join(' ')
    : ''
  const fillPath = sparkPath ? `${sparkPath} L320,60 L0,60 Z` : ''

  return (
    <div
      className={cm.cn(
        cm.cornerRadius({ rem: 2 }),
        cm.sp('p', 8),
        cm.when({ from: 'md' }).sp('p', 10),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.textColor('white'),
        cm.shadow('xl'),
      )}
      style={{
        background:
          'linear-gradient(135deg, var(--color-node-trigger) 0%, var(--color-accent-violet) 50%, var(--color-node-condition) 100%)',
        boxShadow: '0 20px 50px color-mix(in srgb, var(--color-accent-violet) 35%, transparent)',
      }}
    >
      {/* Decorative orbs */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('bottom', -24),
          cm.w(80),
          cm.h(80),
          cm.cornerRadius('full'),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        style={{ background: 'color-mix(in srgb, var(--color-node-condition) 35%, transparent)' }}
        aria-hidden
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -20),
          cm.offset('top', -20),
          cm.w(72),
          cm.h(72),
          cm.cornerRadius('full'),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        style={{ background: 'color-mix(in srgb, white 18%, transparent)' }}
        aria-hidden
      />

      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.sp('mb', 3),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
          style={{ color: 'color-mix(in srgb, var(--color-sidebar-text) 90%, transparent)' }}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            bolt
          </span>
          {label}
        </div>

        <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'md' }), cm.flexWrap('wrap'))}>
          <div
            className={cm.cn(
              cm.textSize('5xl'),
              cm.when({ from: 'md' }).textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
              cm.lineHeight('none'),
            )}
          >
            {value}
          </div>
          {change && (
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.cornerRadius('full'),
                cm.backdropBlur('md'),
              )}
              style={{ background: 'color-mix(in srgb, white 20%, transparent)' }}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                {change.direction === 'up' ? 'trending_up' : 'trending_down'}
              </span>
              {change.value}
            </span>
          )}
        </div>

        {/* Sparkline */}
        {sparkPath && (
          <div
            className={cm.cn(cm.position('relative'), cm.h(16), cm.sp('mt', 6), cm.sp('mx', -2))}
          >
            <svg
              viewBox="0 0 320 60"
              className={cm.cn(cm.w('full'), cm.h('full'))}
              preserveAspectRatio="none"
            >
              <path d={fillPath} fill="color-mix(in srgb, white 20%, transparent)" />
              <path
                d={sparkPath}
                fill="none"
                stroke="white"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
            </svg>
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', 0),
                cm.offset('top', -4),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('bold'),
              )}
              style={{ color: 'color-mix(in srgb, var(--color-sidebar-text) 80%, transparent)' }}
            >
              {t('workflowHeroCard.last24h', {}, { defaultValue: 'Last 24 h' })}
            </div>
          </div>
        )}

        {/* KPI quartet */}
        {kpis && kpis.length > 0 && (
          <div
            className={cm.cn(cm.display('grid'), cm.gap(4), cm.sp('mt', 6))}
            style={{ gridTemplateColumns: `repeat(${kpis.length}, minmax(0, 1fr))` }}
          >
            {kpis.map((kpi) => (
              <div
                key={kpi.label}
                className={cm.cn(cm.sp('p', 3), cm.cornerRadius('xl'), cm.backdropBlur('md'))}
                style={{ background: 'color-mix(in srgb, white 12%, transparent)' }}
              >
                <div
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                  style={{
                    color: 'color-mix(in srgb, var(--color-sidebar-text) 85%, transparent)',
                  }}
                >
                  {kpi.label}
                </div>
                <div
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.sp('mt', 1),
                  )}
                >
                  {kpi.value}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
