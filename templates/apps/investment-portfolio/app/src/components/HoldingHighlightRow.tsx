/**
 * Editorial list row — circular asset-class avatar, ticker + name,
 * tabular-nums value column, frosted change pill in success/error tone.
 *
 * Translated from personal-finance's AccountRecentTransactions row +
 * ActivityRow gestures (avatar circle, hover-lift, color-coded delta).
 */

import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const ASSET_CLASS_ICON: Record<string, string> = {
  'US Equity': 'show_chart',
  'Intl Equity': 'public',
  'Fixed Income': 'account_balance',
  'Real Estate': 'apartment',
  Commodities: 'diamond',
  Cash: 'payments',
}

const ASSET_CLASS_TINT: Record<string, string> = {
  get 'US Equity'() {
    return getClassMap().cn(getClassMap().bgColor('teal-100'), getClassMap().textColor('teal-700'))
  },
  get 'Intl Equity'() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
  get 'Fixed Income'() {
    return getClassMap().cn(
      getClassMap().bgColor('indigo-100'),
      getClassMap().textColor('indigo-700'),
    )
  },
  get 'Real Estate'() {
    return getClassMap().cn(getClassMap().bgColor('sky-100'), getClassMap().textColor('sky-700'))
  },
  get Commodities() {
    return getClassMap().cn(
      getClassMap().bgColor('purple-100'),
      getClassMap().textColor('purple-700'),
    )
  },
  get Cash() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-secondary'),
      getClassMap().textColor('foreground'),
    )
  },
}

interface HoldingHighlightRowProps {
  symbol: string
  name: string
  assetClass: string
  marketValueCents: number
  dayChangePct: number
  pnlPct: number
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
  const dollars = num(cents) / 100
  return `$${dollars.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function fmtPct(v: unknown): string {
  const n = num(v)
  const sign = n >= 0 ? '+' : ''
  return `${sign}${n.toFixed(2)}%`
}

export function HoldingHighlightRow({
  symbol,
  name,
  assetClass,
  marketValueCents,
  dayChangePct,
  pnlPct,
}: HoldingHighlightRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const icon = ASSET_CLASS_ICON[assetClass] ?? 'donut_small'
  const tint =
    ASSET_CLASS_TINT[assetClass] ??
    cm.cn(cm.bgColor('surface-secondary'), cm.textColor('foreground'))
  const dayUp = num(dayChangePct) >= 0
  const pnlUp = num(pnlPct) >= 0

  return (
    <Link
      to={`/assets/${symbol}`}
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between', gap: 'lg' }),
        cm.sp('px', 5),
        cm.sp('py', 4),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('transparent'),
        cm.when({ on: 'hover' }).borderColor('outline-variant', undefined, 40),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
        cm.duration(200),
        'group',
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.minW(0))}>
        <div
          className={cm.cn(
            cm.w(12),
            cm.h(12),
            cm.roundedFull,
            cm.flex({ align: 'center', justify: 'center' }),
            tint,
            cm.flexShrink(0),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))} aria-hidden="true">
            {icon}
          </span>
        </div>
        <div className={cm.cn(cm.minW(0))}>
          <p
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.fontFamily('mono'),
              cm.textColor('on-surface'),
            )}
          >
            {symbol}
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.sp('ml', 2),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {assetClass}
            </span>
          </p>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.textTruncate,
            )}
          >
            {name}
          </p>
        </div>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
        <div className={cm.cn(cm.textAlign('right'))}>
          <p
            className={cm.cn(cm.fontWeight('bold'), cm.tabularNumbers, cm.textColor('on-surface'))}
          >
            {fmtUsd(marketValueCents)}
          </p>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.tabularNumbers,
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('holdingHighlightRow.todayLabel', {}, { defaultValue: 'today' })}{' '}
            <span className={dayUp ? cm.textColor('success') : cm.textColor('error')}>
              {fmtPct(dayChangePct)}
            </span>
          </p>
        </div>
        <span
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.roundedFull,
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.tabularNumbers,
            cm.whiteSpace('nowrap'),
            pnlUp
              ? cm.cn(cm.bgColor('success', 15), cm.textColor('success'))
              : cm.cn(cm.bgColor('error', 15), cm.textColor('error')),
          )}
        >
          {fmtPct(pnlPct)}
        </span>
      </div>
    </Link>
  )
}
