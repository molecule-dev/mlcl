/**
 * KPI-style drift summary card — uppercase eyebrow label,
 * extrabold percentage, current vs target progress bar with target tick,
 * the shared inset accent bar in the action color (success/error/muted).
 *
 * Translated from personal-finance's DashboardAccountOverview triad
 * + the budget progress bar treatment from BudgetProgressPanel.
 */

import { useTranslation } from '@molecule/app-react'
import { type AccentTone, getClassMap } from '@molecule/app-ui'

interface RebalanceDriftCardProps {
  category: string
  currentPct: number
  targetPct: number
  driftPct: number
  tolerancePct: number
  tradeAction: 'buy' | 'sell' | 'hold'
  tradeAmountCents: number
}

const ACTION_LABEL: Record<RebalanceDriftCardProps['tradeAction'], string> = {
  buy: 'Buy',
  sell: 'Sell',
  hold: 'Hold',
}

const ACTION_ACCENT: Record<
  RebalanceDriftCardProps['tradeAction'],
  { tone: AccentTone; pill: string; icon: string }
> = {
  buy: {
    tone: 'success',
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('success', 15),
        getClassMap().textColor('success'),
      )
    },
    icon: 'arrow_upward',
  },
  sell: {
    tone: 'error',
    get pill() {
      return getClassMap().cn(getClassMap().bgColor('error', 15), getClassMap().textColor('error'))
    },
    icon: 'arrow_downward',
  },
  hold: {
    tone: 'default',
    get pill() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-container'),
        getClassMap().textColor('on-surface-variant'),
      )
    },
    icon: 'pause',
  },
}

function num(v: unknown, fallback = 0): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v)
    if (Number.isFinite(n)) return n
  }
  return fallback
}

function fmtUsd(cents: unknown): string {
  const dollars = Math.abs(num(cents)) / 100
  return `$${dollars.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

export function RebalanceDriftCard({
  category,
  currentPct,
  targetPct,
  driftPct,
  tolerancePct,
  tradeAction,
  tradeAmountCents,
}: RebalanceDriftCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const accent = ACTION_ACCENT[tradeAction] ?? ACTION_ACCENT.hold
  const safeCurrent = num(currentPct)
  const safeTarget = num(targetPct)
  const safeDrift = num(driftPct)
  const safeTolerance = num(tolerancePct)
  const outOfBand = Math.abs(safeDrift) > safeTolerance
  const scale = Math.max(safeCurrent, safeTarget, 1)
  const currentWidth = (safeCurrent / scale) * 100
  const targetMarker = (safeTarget / scale) * 100

  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
        cm.accentCard({ tone: accent.tone }),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'start', justify: 'between' }), cm.sp('mb', 5))}>
        <div>
          <p className={cm.accentCardLabel({ tone: accent.tone })}>{category}</p>
          <p
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.tabularNumbers,
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
              cm.sp('mt', 1),
            )}
          >
            {safeCurrent.toFixed(1)}%
          </p>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.tabularNumbers,
            )}
          >
            {t(
              'rebalanceDriftCard.targetLabel',
              { pct: safeTarget.toFixed(0) },
              { defaultValue: 'target {{pct}}%' },
            )}
          </p>
        </div>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.roundedFull,
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.whiteSpace('nowrap'),
            accent.pill,
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
            {accent.icon}
          </span>
          {t(
            `rebalanceDriftCard.action.${tradeAction}`,
            {},
            { defaultValue: ACTION_LABEL[tradeAction] },
          )}
        </span>
      </div>

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.h(2),
          cm.cornerRadius('full'),
          cm.bgColor('surface-container'),
          cm.overflow('visible'),
        )}
      >
        <div
          className={cm.cn(
            cm.h('full'),
            cm.cornerRadius('full'),
            tradeAction === 'sell'
              ? cm.bgColor('error', 70)
              : tradeAction === 'buy'
                ? cm.bgColor('success', 70)
                : cm.bgColor('outline', 40),
          )}
          style={{ width: `${currentWidth}%` }}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', -1),
            cm.h(4),
            cm.w(0.5),
            cm.bgColor('on-surface'),
          )}
          style={{ left: `${targetMarker}%` }}
          aria-hidden="true"
        />
      </div>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('mt', 4),
          cm.textSize('xs'),
        )}
      >
        <span
          className={cm.cn(
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            outOfBand
              ? cm.cn(cm.textColor('warning'), cm.fontWeight('semibold'))
              : cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'rebalanceDriftCard.drift',
            {
              sign: safeDrift >= 0 ? '+' : '',
              pct: safeDrift.toFixed(1),
              tolerance: safeTolerance.toFixed(0),
            },
            { defaultValue: 'drift {{sign}}{{pct}}% · band ±{{tolerance}}%' },
          )}
        </span>
        {num(tradeAmountCents) !== 0 ? (
          <span
            className={cm.cn(cm.fontWeight('bold'), cm.tabularNumbers, cm.textColor('on-surface'))}
          >
            {fmtUsd(tradeAmountCents)}
          </span>
        ) : null}
      </div>
    </div>
  )
}
