import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * KPI summary card — uppercase 10px label, large extrabold tabular value,
 * left status accent stripe, sparkline placeholder.
 *
 * Translated from crm/KpiCard.tsx — adapted to use Recoup's status palette
 * (approved/pending/rejected/reimbursed) for the left border accent so a
 * row of KPIs visually communicates the workflow state at a glance.
 */
export type StatusTone = 'approved' | 'pending' | 'rejected' | 'reimbursed' | 'neutral'

export interface StatusKpiCardProps {
  label: string
  value: string
  delta?: string
  deltaPositive?: boolean
  tone?: StatusTone
  icon?: string
}

/** The tone's accent color: the inset bar and the label (DESIGN.md → "Accent bars"). */
const TONE_ACCENT: Record<StatusTone, string> = {
  approved: 'var(--color-status-approved)',
  pending: 'var(--color-status-pending)',
  rejected: 'var(--color-status-rejected)',
  reimbursed: 'var(--color-status-reimbursed)',
  neutral: 'var(--color-primary)',
}

const TONE_ICON_BG: Record<StatusTone, string> = {
  get approved() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-status-approved-bg' }),
      getClassMap().textColor({ var: '--color-status-approved' }),
    )
  },
  get pending() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-status-pending-bg' }),
      getClassMap().textColor({ var: '--color-status-pending' }),
    )
  },
  get rejected() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-status-rejected-bg' }),
      getClassMap().textColor({ var: '--color-status-rejected' }),
    )
  },
  get reimbursed() {
    return getClassMap().cn(
      getClassMap().bgColor({ var: '--color-secondary-light' }),
      getClassMap().textColor({ var: '--color-status-reimbursed' }),
    )
  },
  get neutral() {
    return getClassMap().cn(
      getClassMap().bgColor('primary-container'),
      getClassMap().textColor('on-primary-container'),
    )
  },
}

export function StatusKpiCard({
  label,
  value,
  delta,
  deltaPositive = true,
  tone = 'neutral',
  icon,
}: StatusKpiCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <article
      data-mol-id={`kpi-${tone}`}
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.sp('p', 5),
        cm.accentCard({ tone: 'custom' }),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
      )}
      style={{ ['--mol-accent' as string]: TONE_ACCENT[tone] }}
    >
      <div className={cm.flex({ align: 'center', justify: 'between' })}>
        <span className={cm.accentCardLabel({ tone: 'custom' })}>{label}</span>
        {icon ? (
          <span
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.h(8),
              cm.w(8),
              cm.cornerRadius('lg'),
              TONE_ICON_BG[tone],
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              {icon}
            </span>
          </span>
        ) : null}
      </div>
      <div className={cm.cn(cm.sp('mt', 3), cm.flex({ align: 'baseline', gap: 'sm' }))}>
        <span
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.tabularNumbers,
            cm.textColor('on-surface'),
          )}
        >
          {value}
        </span>
        {delta ? (
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.sp('px', 2),
              cm.sp('py', 0),
              cm.cornerRadius('full'),
              deltaPositive
                ? cm.cn(
                    cm.bgColor({ var: '--color-status-approved-bg' }),
                    cm.textColor({ var: '--color-status-approved' }),
                  )
                : cm.cn(
                    cm.bgColor({ var: '--color-status-rejected-bg' }),
                    cm.textColor({ var: '--color-status-rejected' }),
                  ),
            )}
          >
            {delta}
          </span>
        ) : null}
      </div>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.sp('mt', 2),
          cm.fontWeight('medium'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('statusKpiCard.footnote', {}, { defaultValue: 'Tracked against current period' })}
      </p>
    </article>
  )
}

export default StatusKpiCard
