import type { ReactNode } from 'react'

import { getClassMap } from '@molecule/app-ui'

interface StatCardProps {
  label: string
  value: ReactNode
  /** Material symbol icon name shown in a tinted square. */
  icon: string
  /** Tint color for the icon square. Defaults to teal primary. */
  tone?: 'primary' | 'secondary' | 'success' | 'info' | 'warning'
  /** Suffix shown next to the value (e.g. "days", "hrs", "%"). */
  suffix?: string
  /** Optional trend indicator. */
  trend?: { positive: boolean; label: string } | { direction: 'up' | 'down'; value: string }
}

const TONE_CLASSES: Record<NonNullable<StatCardProps['tone']>, { bg: string; fg: string }> = {
  primary: {
    get bg() {
      return getClassMap().bgColor('primary-container', 20)
    },
    get fg() {
      return getClassMap().textColor('primary')
    },
  },
  secondary: {
    get bg() {
      return getClassMap().bgColor('secondary-fixed-dim', 30)
    },
    get fg() {
      return getClassMap().textColor('secondary')
    },
  },
  success: {
    get bg() {
      return getClassMap().bgColor('success-light', 60)
    },
    get fg() {
      return getClassMap().textColor('success')
    },
  },
  info: {
    get bg() {
      return getClassMap().bgColor('tertiary-fixed', 30)
    },
    get fg() {
      return getClassMap().textColor('tertiary')
    },
  },
  warning: {
    get bg() {
      return getClassMap().bgColor('warning-light', 60)
    },
    get fg() {
      return getClassMap().textColor('warning')
    },
  },
}

/**
 * KPI card for the dashboard stat grid — tinted icon chip in the top-left,
 * uppercase label, large extrabold value with optional suffix, decorative
 * blurred orb top-right. Hover lift via translate-y.
 */
export function StatCard({ label, value, icon, tone = 'primary', suffix, trend }: StatCardProps) {
  const cm = getClassMap()
  const t = TONE_CLASSES[tone]
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        'group',
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 1.5 }),
        cm.bgColor('surface-container-lowest'),
        'shadow-ambient',
        cm.transition('transform'),
        cm.duration(300),
        cm.when({ on: 'hover' }).translateY(-1),
      )}
      data-mol-id={`stat-card-${label.toLowerCase().replace(/\s+/g, '-')}`}
    >
      {/* Decorative orb */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -4),
          cm.offset('top', -4),
          cm.w(24),
          cm.h(24),
          cm.cornerRadius('full'),
          cm.blur('2xl'),
          cm.transition('colors'),
          cm.when({ group: 'hover' }).opacity(90),
          t.bg,
        )}
        aria-hidden="true"
      />

      <div className={cm.cn(cm.flex({ align: 'start', justify: 'between' }), cm.sp('mb', 4))}>
        <div
          className={cm.cn(
            cm.w(10),
            cm.h(10),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.position('relative'),
            cm.zIndex(10),
            cm.cornerRadius('xl'),
            t.bg,
          )}
        >
          <span
            className={cm.cn('material-symbols-outlined', t.fg)}
            style={{ fontVariationSettings: "'FILL' 1" }}
            aria-hidden="true"
          >
            {icon}
          </span>
        </div>
        {trend
          ? (() => {
              const positive = 'positive' in trend ? trend.positive : trend.direction === 'up'
              const label = 'label' in trend ? trend.label : trend.value
              return (
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.roundedFull,
                    cm.tabularNumbers,
                    positive
                      ? cm.cn(cm.bgColor('success-light', 60), cm.textColor('success'))
                      : cm.cn(cm.bgColor('error-container'), cm.textColor('on-error-container')),
                  )}
                >
                  {label}
                </span>
              )
            })()
          : null}
      </div>

      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('medium'),
          cm.sp('mb', 1),
          // tracking-wider, NOT widest: a 9-char label ("INCORRECT") in the
          // 3-up mobile KPI grid clips past overflow-hidden at widest.
          cm.position('relative'),
          cm.zIndex(10),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wider'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </p>
      <h3
        className={cm.cn(
          cm.textSize('3xl'),
          cm.position('relative'),
          cm.zIndex(10),
          cm.fontWeight('extrabold'),
          cm.tabularNumbers,
          cm.textColor('on-surface'),
        )}
      >
        {value}
        {suffix ? (
          <span
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('medium'),
              cm.sp('ml', 1),
              cm.textColor('on-surface-variant'),
            )}
          >
            {suffix}
          </span>
        ) : null}
      </h3>
    </div>
  )
}
