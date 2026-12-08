/**
 * Editorial AI insight card — type-colored left border (trend / anomaly /
 * correlation / summary), uppercase 10px tag pill, dataset chip footer,
 * relative timestamp, and "View →" hover-arrow CTA.
 *
 * Translated from crm/ActivityFeed.tsx + personal-finance/ActivityRow.tsx —
 * single-row activity vocabulary scaled up to a card with a stronger
 * left-accent treatment + AI badge per Clarion's DESIGN.md.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type InsightType = 'trend' | 'anomaly' | 'correlation' | 'summary'

export interface InsightCardData {
  id: string
  type: InsightType
  headline: string
  body: string
  dataset_name: string
  href: string
  detected_at: string
}

/** The accent bar's color per insight type (`--mol-accent`). */
const TYPE_ACCENT: Record<InsightType, string> = {
  trend: 'var(--color-success)',
  anomaly: 'var(--color-tertiary-container)',
  correlation: 'var(--color-primary)',
  summary: 'var(--color-secondary)',
}

const TYPE_PILL: Record<InsightType, string> = {
  get trend() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 10),
      getClassMap().textColor('success'),
    )
  },
  get anomaly() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary-container', 15),
      getClassMap().textColor('tertiary-container'),
    )
  },
  get correlation() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 10),
      getClassMap().textColor('primary'),
    )
  },
  get summary() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary', 10),
      getClassMap().textColor('secondary'),
    )
  },
}

const TYPE_ICON: Record<InsightType, string> = {
  trend: 'trending_up',
  anomaly: 'priority_high',
  correlation: 'scatter_plot',
  summary: 'auto_awesome',
}

function fmtRelative(iso: string): string {
  const d = new Date(iso)
  const diffH = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60))
  if (diffH < 1) return 'just now'
  if (diffH < 24) return `${diffH}h ago`
  return `${Math.floor(diffH / 24)}d ago`
}

export interface InsightFeedCardProps {
  insight: InsightCardData
}

export function InsightFeedCard({ insight }: InsightFeedCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const type: InsightType = (TYPE_ACCENT[insight.type] ? insight.type : 'summary') as InsightType

  return (
    <article
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 3 }),
        cm.sp('p', 5),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('all'),
        cm.duration(200),
        cm.accentCard({ tone: 'custom' }),
      )}
      style={{ ['--mol-accent' as string]: TYPE_ACCENT[type] }}
    >
      <header className={cm.flex({ align: 'center', justify: 'between' })}>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', gap: 1 }),
            cm.sp('px', 2),
            cm.sp('py', 1),
            cm.roundedFull,
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontWeight('black'),
            TYPE_PILL[type],
          )}
        >
          <span
            className={cm.cn('material-symbols-outlined', cm.textSize('xs'))}
            aria-hidden="true"
          >
            {TYPE_ICON[type]}
          </span>
          {t(`insightFeedCard.type.${type}`, {}, { defaultValue: type })}
        </span>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
            cm.tabularNumbers,
          )}
        >
          {fmtRelative(insight.detected_at)}
        </span>
      </header>

      <div className={cm.flex({ direction: 'col', gap: 1 })}>
        <h3
          className={cm.cn(
            cm.textSize('base'),
            cm.fontWeight('semibold'),
            cm.lineHeight('snug'),
            cm.textColor('on-surface'),
          )}
        >
          {insight.headline}
        </h3>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.lineHeight('relaxed'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {insight.body}
        </p>
      </div>

      <footer
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('pt', 2),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <span
          className={cm.cn(
            cm.flex({ align: 'center', gap: 1 }),
            cm.sp('px', 2),
            cm.sp('py', 1),
            cm.roundedFull,
            cm.textSize('xs'),
            cm.fontWeight('medium'),
            // min-w-0 lets the chip shrink inside a narrow grid track; the
            // name truncates instead of poking the card past its column
            // (mono dataset ids like qk_revenue_by_segment are unbreakable).
            cm.minW(0),
            cm.bgColor('surface-container'),
            cm.fontFamily('mono'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span
            className={cm.cn('material-symbols-outlined', cm.textSize('xs'))}
            aria-hidden="true"
          >
            database
          </span>
          <span className={cm.cn(cm.minW(0), cm.textTruncate)}>{insight.dataset_name}</span>
        </span>
        <Link
          to={insight.href}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 1 }),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textColor('primary-container'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.transition('colors'),
            'group',
          )}
        >
          {t('insightFeedCard.viewCta', {}, { defaultValue: 'View' })}
          <span
            className={cm.cn(
              'material-symbols-outlined',
              cm.textSize('sm'),
              cm.when({ group: 'hover' }).translateX(0.5),
              cm.transition('transform'),
            )}
            aria-hidden="true"
          >
            arrow_forward
          </span>
        </Link>
      </footer>
    </article>
  )
}

export default InsightFeedCard
