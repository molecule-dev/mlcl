import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatTemperature, getUnitPreferences } from '../lib/units.js'

export interface DailyForecastEntry {
  /** ISO date for the day. */
  date: string
  /** Material Symbols icon name for the day's condition. */
  icon?: string | null
  /** Free-text condition (Partly cloudy, …). */
  condition?: string | null
  /** Day high temperature. */
  temperature_high: number
  /** Day low temperature. */
  temperature_low: number
  /** Probability of precipitation 0..1 or 0..100. */
  precipitation_chance?: number | null
}

interface DailyForecastRowProps {
  day: DailyForecastEntry
  /** Min low across the visible week — used to position the bar gradient. */
  minLow: number
  /** Max high across the visible week — used to position the bar gradient. */
  maxHigh: number
  unit?: string
}

function fmtDay(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString(undefined, { weekday: 'short' })
}

function precipPercent(value: number | null | undefined): number {
  if (value == null) return 0
  if (value <= 1) return Math.round(value * 100)
  return Math.round(value)
}

/**
 * Editorial daily forecast row — fixed day-of-week label, condition icon
 * + secondary text, and a hot-to-cold gradient temperature bar with
 * monospaced low/high values flanking it. Hover lifts the surface to
 * mirror the polished pattern catalogue's editorial-row treatment.
 *
 * Translated from personal-finance's AccountRecentTransactions row +
 * crm's ActivityFeed editorial row, but rendered as the DESIGN.md
 * "Daily Forecast Row" recipe (gradient bar + flanking mono labels).
 */
export function DailyForecastRow({ day, minLow, maxHigh, unit = '°' }: DailyForecastRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  // The `°` suffix is unit-agnostic; only the shown low/high values convert.
  // The bar ratio uses raw °F — the F→C affine transform preserves
  // (temp - minLow) / (maxHigh - minLow), so positions are identical either way.
  const tempPref = getUnitPreferences().temperature
  const range = Math.max(1, maxHigh - minLow)
  const lowRatio = (day.temperature_low - minLow) / range
  const highRatio = (day.temperature_high - minLow) / range
  const left = `${Math.max(0, Math.min(1, lowRatio)) * 100}%`
  const right = `${Math.max(0, Math.min(1, 1 - highRatio)) * 100}%`
  const precip = precipPercent(day.precipitation_chance)

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'md' }),
        cm.sp('px', 4),
        cm.sp('py', 3),
        cm.cornerRadius('xl'),
        cm.when({ on: 'hover' }).bgColor('surface-container', 60),
        cm.transition('colors'),
      )}
    >
      <span
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.w(12),
          cm.textSize('sm'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface'),
        )}
      >
        {fmtDay(day.date)}
      </span>
      {/* Condition block: icon-only under sm (390px has no room for the
          text column), icon + truncated text from sm up. */}
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.when({ from: 'sm' }).w(32),
          cm.flexShrink(0),
        )}
      >
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(8),
            cm.h(8),
            cm.roundedFull,
            cm.bgColor('surface-container-low'),
            cm.textColor('primary'),
          )}
          aria-hidden="true"
        >
          <span
            className={cm.cn('material-symbols-outlined', cm.textSize('xl'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            {day.icon || 'partly_cloudy_day'}
          </span>
        </span>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.textColor('on-surface-variant'),
            cm.textTruncate,
            cm.display('hidden'),
            cm.when({ from: 'sm' }).display('inline'),
            cm.minW(0),
          )}
        >
          {day.condition || '—'}
        </span>
      </div>

      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexFactor(1))}>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.fontFamily('mono'),
            cm.tabularNumbers,
            cm.w(10),
            cm.textAlign('right'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'dailyForecastRow.low',
            { degrees: formatTemperature(day.temperature_low, tempPref).value, unit },
            { defaultValue: '{{degrees}}{{unit}}' },
          )}
        </span>
        <div
          className={cm.cn(
            cm.flexFactor(1),
            cm.h(1.5),
            cm.cornerRadius('full'),
            cm.bgColor('surface-container'),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
          aria-hidden="true"
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 0),
              cm.offset('bottom', 0),
              cm.cornerRadius('full'),
              cm.gradientDirection('r'),
              cm.gradientFrom('primary'),
              cm.gradientVia('warning'),
              cm.gradientTo('error'),
            )}
            style={{ left, right }}
          />
        </div>
        <span
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.fontFamily('mono'),
            cm.tabularNumbers,
            cm.w(10),
            cm.textColor('on-surface'),
          )}
        >
          {t(
            'dailyForecastRow.high',
            { degrees: formatTemperature(day.temperature_high, tempPref).value, unit },
            { defaultValue: '{{degrees}}{{unit}}' },
          )}
        </span>
      </div>

      {/* Precip % hides under sm — the hourly strip already carries it. */}
      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.tabularNumbers,
          cm.w(12),
          cm.textAlign('right'),
          cm.display('hidden'),
          cm.when({ from: 'sm' }).display('block'),
          precip >= 30 ? cm.textColor('info') : cm.textColor('on-surface-variant', 60),
        )}
      >
        {t('dailyForecastRow.precip', { pct: precip }, { defaultValue: '{{pct}}%' })}
      </span>
    </div>
  )
}
