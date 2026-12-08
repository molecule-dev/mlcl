import type { TranslateFunction } from '@molecule/app-i18n'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { RingStatus } from './ProgressRing.js'

export interface KeyResultRowData {
  id: string
  title: string
  metricType: 'percentage' | 'number' | 'currency' | 'boolean'
  startValue: number
  currentValue: number
  targetValue: number
  status: RingStatus
  ownerName?: string
}

interface KeyResultRowProps {
  kr: KeyResultRowData
  className?: string
  /** Optional inline confidence pill on the right. */
  confidence?: 'on-track' | 'at-risk' | 'behind'
}

const STATUS_DOT: Record<RingStatus, string> = {
  get 'on-track'() {
    return getClassMap().bgColor('emerald-500')
  },
  get 'at-risk'() {
    return getClassMap().bgColor('amber-500')
  },
  get behind() {
    return getClassMap().bgColor('red-500')
  },
  get 'not-started'() {
    return getClassMap().bgColor('slate-400')
  },
  get completed() {
    return getClassMap().bgColor('violet-500')
  },
}

const STATUS_BAR: Record<RingStatus, string> = {
  get 'on-track'() {
    return getClassMap().bgColor('emerald-500')
  },
  get 'at-risk'() {
    return getClassMap().bgColor('amber-500')
  },
  get behind() {
    return getClassMap().bgColor('red-500')
  },
  get 'not-started'() {
    return getClassMap().bgColor('slate-400')
  },
  get completed() {
    return getClassMap().bgColor('violet-500')
  },
}

function formatMetric(
  value: number,
  type: KeyResultRowData['metricType'],
  t: TranslateFunction,
): string {
  if (type === 'percentage') return `${value.toFixed(0)}%`
  if (type === 'currency') return `$${value.toLocaleString()}`
  if (type === 'boolean')
    return value > 0
      ? t('common.yes', {}, { defaultValue: 'Yes' })
      : t('common.no', {}, { defaultValue: 'No' })
  return value.toLocaleString()
}

/**
 * Inline KR row — status dot, title, metric value, inline progress bar.
 * Translated from personal-finance/AccountRecentTransactions row treatment
 * (left-icon + label + right-aligned metric) into an OKR-shaped row with
 * progress bar instead of trend arrow.
 */
export function KeyResultRow({ kr, className, confidence }: KeyResultRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const total = kr.targetValue - kr.startValue
  const done = kr.currentValue - kr.startValue
  const pct = total > 0 ? Math.max(0, Math.min(100, (done / total) * 100)) : 0

  return (
    <div
      className={cm.cn(
        cm.sp('p', 4),
        cm.flex({ align: 'center', gap: 'md' }),
        cm.cornerRadius('lg'),
        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
        cm.transition('colors'),
        className,
      )}
    >
      <span
        aria-hidden
        className={cm.cn(
          cm.w(2),
          cm.h(2),
          cm.cornerRadius('full'),
          cm.flexShrink(0),
          STATUS_DOT[kr.status],
        )}
      />
      <div className={cm.cn(cm.flex1, cm.stack(2), cm.minW(0))}>
        <div className={cm.cn(cm.flex({ justify: 'between', align: 'center', gap: 'sm' }))}>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
              cm.textTruncate,
            )}
          >
            {kr.title}
          </p>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.tabularNumbers,
              cm.textColor('on-surface'),
              cm.flexShrink(0),
            )}
          >
            {formatMetric(kr.currentValue, kr.metricType, t)}
            <span className={cm.cn(cm.textColor('on-surface-variant'), cm.fontWeight('medium'))}>
              {' '}
              / {formatMetric(kr.targetValue, kr.metricType, t)}
            </span>
          </span>
        </div>
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.w('full'),
            cm.h(1.5),
            cm.bgColor('surface-container-high'),
            cm.cornerRadius('full'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0, 'y'),
              cm.offset('left', 0),
              cm.cornerRadius('full'),
              STATUS_BAR[kr.status],
            )}
            style={{ width: `${pct}%`, transition: 'width 600ms ease' }}
          />
        </div>
      </div>
      {confidence && (
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('px', 2.5),
            cm.sp('py', 1),
            cm.cornerRadius('full'),
            cm.flexShrink(0),
            confidence === 'on-track' &&
              cm.cn(cm.bgColor('success-light'), cm.textColor('success-text')),
            confidence === 'at-risk' && cm.cn(cm.bgColor('warning-light'), cm.textColor('warning')),
            confidence === 'behind' && cm.cn(cm.bgColor('error-light'), cm.textColor('error')),
          )}
        >
          {t(
            `keyResultRow.confidence.${confidence}` as 'keyResultRow.confidence.onTrack',
            {},
            {
              defaultValue:
                confidence === 'on-track'
                  ? 'On track'
                  : confidence === 'at-risk'
                    ? 'At risk'
                    : 'Behind',
            },
          )}
        </span>
      )}
    </div>
  )
}

export default KeyResultRow
