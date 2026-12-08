import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatTemperature, getUnitPreferences } from '../lib/units.js'

export interface HourlyForecastEntry {
  /** ISO timestamp for the hour. */
  time: string
  /** Temperature for the hour. */
  temperature: number
  /** Probability of precipitation 0..1 (or 0..100 — auto-detected). */
  precipitation_chance?: number | null
  /** Material symbol icon name for the hour's condition. */
  icon?: string | null
  /** Active hour flag — drives the highlighted backdrop. */
  active?: boolean
}

interface HourlyForecastStripProps {
  hours: ReadonlyArray<HourlyForecastEntry>
  unit?: string
  /** Reduce padding/font when embedded in a sidebar. */
  density?: 'comfortable' | 'compact'
}

function fmtHour(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const hour = d.getHours()
  if (hour === 0) return '12a'
  if (hour === 12) return '12p'
  return hour < 12 ? `${hour}a` : `${hour - 12}p`
}

function precipPercent(value: number | null | undefined): number {
  if (value == null) return 0
  if (value <= 1) return Math.round(value * 100)
  return Math.round(value)
}

/**
 * Horizontal hourly forecast strip — scroll-snap row of glass-tile
 * cells. Each cell stacks an hour label, a Material Symbols glyph, the
 * thin-Inter temperature, and a rain-tinted precipitation percentage
 * when probability ≥ 30%.
 *
 * Translated from smart-home-dashboard's RoomTriad pattern (caps label
 * + icon + value + footnote) but rendered as a snapping horizontal
 * scroller to match DESIGN.md's "Hourly Forecast Strip" recipe.
 */
export function HourlyForecastStrip({
  hours,
  unit = '°',
  density = 'comfortable',
}: HourlyForecastStripProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  // The bare `°` suffix is unit-agnostic by design; only the numeric value is
  // converted to the user's chosen temperature unit.
  const tempPref = getUnitPreferences().temperature
  const cellSize = density === 'compact' ? cm.minW({ px: 68 }) : cm.minW({ px: 88 })
  const padding = density === 'compact' ? cm.sp('p', 3) : cm.sp('p', 4)

  if (hours.length === 0) {
    return (
      <p
        className={cm.cn(
          cm.sp('p', 6),
          cm.textCenter,
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('hourlyForecastStrip.empty', {}, { defaultValue: 'No hourly forecast available yet.' })}
      </p>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.sp('p', 4),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.overflow('auto', 'x'),
      )}
      style={{ scrollSnapType: 'x mandatory' }}
    >
      <ol className={cm.cn(cm.flex({ align: 'stretch', gap: 'sm' }), cm.minW('full'))}>
        {hours.map((hour, idx) => {
          const precip = precipPercent(hour.precipitation_chance)
          return (
            <li
              key={`${hour.time}-${idx}`}
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'center', justify: 'between', gap: 'xs' }),
                padding,
                cm.cornerRadius('xl'),
                cellSize,
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                hour.active
                  ? cm.cn(
                      cm.bgColor('primary', 15),
                      cm.borderColor('primary', undefined, 40),
                      cm.shadow('md'),
                      cm.shadowColor('primary', 10),
                    )
                  : cm.cn(
                      cm.bgColor('surface-container', 40),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                    ),
                cm.transition('colors'),
              )}
              style={{ scrollSnapAlign: 'start' }}
            >
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {fmtHour(hour.time)}
              </span>
              <span
                className={cm.cn(
                  hour.active ? cm.textColor('primary') : cm.textColor('on-surface-variant'),
                )}
                aria-hidden="true"
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  {hour.icon || 'partly_cloudy_day'}
                </span>
              </span>
              <span
                className={cm.cn(cm.fontWeight('semibold'), cm.textSize('lg'), cm.tabularNumbers)}
              >
                {t(
                  'hourlyForecastStrip.temp',
                  { degrees: formatTemperature(hour.temperature, tempPref).value, unit },
                  { defaultValue: '{{degrees}}{{unit}}' },
                )}
              </span>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.tabularNumbers,
                  precip >= 30 ? cm.textColor('info') : cm.textColor('on-surface-variant', 60),
                )}
              >
                {t('hourlyForecastStrip.precip', { pct: precip }, { defaultValue: '{{pct}}%' })}
              </span>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
