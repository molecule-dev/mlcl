import { useEffect, useId, useRef, useState } from 'react'

import {
  type DateRange,
  type DateRangeInstance,
  requireProvider,
} from '@molecule/app-date-range-picker'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import {
  dayCount,
  fromInputValue,
  matchPreset,
  ordered,
  PRESET_IDS,
  type PresetId,
  presetRange,
  startOfDay,
  toInputValue,
} from '../lib/date-range.js'

const cm = getClassMap()

export interface DateRangeFilterProps {
  /** Range selected on mount. Read ONCE — remount with a `key` to reset it. */
  defaultValue?: DateRange
  /** Earliest selectable day (e.g. the account's creation date). Read once on mount. */
  minDate?: Date
  /** Called with the stored (clamped, ordered) range, or `null` after Clear. */
  onChange: (range: DateRange | null) => void
  /** Extra classes for the root element. */
  className?: string
}

/**
 * A date-range filter for reports and dashboards: quick presets (Last 7 /
 * 30 / 90 days, Month to date) plus a Custom range with two native date inputs.
 *
 * `@molecule/app-date-range-picker` is HEADLESS — the bonded provider
 * (`@molecule/app-date-range-picker-default`) is a value store that clamps
 * every range into `[minDate, maxDate]`, but renders nothing. This component:
 *
 * - renders the presets and inputs and feeds each pick into `setValue()`;
 * - swaps an inverted pick (end before start) first — the default provider
 *   stores inverted ranges as-is;
 * - reads `getValue()` back after `setValue()` so `onChange` receives the
 *   CLAMPED range the store kept, not the raw pick;
 * - calls `onChange(null)` itself after `clear()`, which does NOT notify;
 * - caps `maxDate` at today: a report of the future is always empty.
 */
export function DateRangeFilter({
  defaultValue,
  minDate,
  onChange,
  className,
}: DateRangeFilterProps) {
  const { t, formatDate } = useTranslation()
  const [picker, setPicker] = useState<DateRangeInstance | null>(null)
  const [range, setRange] = useState<DateRange | null>(defaultValue ?? null)
  const [customOpen, setCustomOpen] = useState(false)
  const fromId = useId()
  const toId = useId()
  // Mount-time options, read inside the effect so a parent passing a fresh
  // `new Date()` each render does not rebuild the picker.
  const initial = useRef({ defaultValue, minDate })

  useEffect(() => {
    const { defaultValue: start, minDate: min } = initial.current
    const instance = requireProvider().createPicker({
      startDate: start?.startDate,
      endDate: start?.endDate,
      minDate: min ? startOfDay(min) : undefined,
      maxDate: startOfDay(new Date()),
    })
    setPicker(instance)
    setRange(instance.getValue())
    return () => instance.destroy()
  }, [])

  const apply = (next: DateRange): void => {
    if (!picker) return
    picker.setValue(ordered(next))
    const stored = picker.getValue()
    setRange(stored)
    onChange(stored)
  }

  const clear = (): void => {
    if (!picker) return
    picker.clear() // resets the value WITHOUT notifying — so notify here
    setRange(null)
    setCustomOpen(false)
    onChange(null)
  }

  const activePreset = matchPreset(range)
  const showCustom = customOpen || (range !== null && activePreset === null)
  const today = toInputValue(new Date())
  const min = minDate ? toInputValue(minDate) : undefined

  const presetLabel = (id: PresetId): string => {
    switch (id) {
      case 'last7':
        return t('dateRange.presets.last7', undefined, { defaultValue: 'Last 7 days' })
      case 'last30':
        return t('dateRange.presets.last30', undefined, { defaultValue: 'Last 30 days' })
      case 'last90':
        return t('dateRange.presets.last90', undefined, { defaultValue: 'Last 90 days' })
      case 'monthToDate':
        return t('dateRange.presets.monthToDate', undefined, { defaultValue: 'Month to date' })
    }
  }

  return (
    <div
      role="group"
      aria-label={t('dateRange.label', undefined, { defaultValue: 'Date range' })}
      className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), className)}
      data-mol-id="date-range-filter"
    >
      <div className={cm.flex({ wrap: 'wrap', gap: 'xs' })}>
        {PRESET_IDS.map((id) => {
          const pressed = !showCustom && activePreset === id
          return (
            <button
              key={id}
              type="button"
              aria-pressed={pressed}
              onClick={() => {
                setCustomOpen(false)
                apply(presetRange(id))
              }}
              className={cm.button({ variant: pressed ? 'solid' : 'outline', size: 'sm' })}
              data-mol-id={`date-range-preset-${id}`}
            >
              {presetLabel(id)}
            </button>
          )
        })}
        <button
          type="button"
          aria-pressed={showCustom}
          aria-expanded={showCustom}
          onClick={() => setCustomOpen(true)}
          className={cm.button({ variant: showCustom ? 'solid' : 'outline', size: 'sm' })}
          data-mol-id="date-range-preset-custom"
        >
          {t('dateRange.presets.custom', undefined, { defaultValue: 'Custom' })}
        </button>
      </div>

      {showCustom ? (
        <div className={cm.flex({ wrap: 'wrap', align: 'end', gap: 'sm' })}>
          <div className={cm.formField}>
            <label htmlFor={fromId} className={cm.label({})}>
              {t('dateRange.from', undefined, { defaultValue: 'From' })}
            </label>
            <input
              id={fromId}
              type="date"
              min={min}
              max={today}
              value={range ? toInputValue(range.startDate) : ''}
              onChange={(event) => {
                const day = fromInputValue(event.target.value)
                if (day) apply({ startDate: day, endDate: range?.endDate ?? day })
              }}
              className={cm.input({ size: 'sm' })}
              data-mol-id="date-range-from"
            />
          </div>
          <div className={cm.formField}>
            <label htmlFor={toId} className={cm.label({})}>
              {t('dateRange.to', undefined, { defaultValue: 'To' })}
            </label>
            <input
              id={toId}
              type="date"
              min={min}
              max={today}
              value={range ? toInputValue(range.endDate) : ''}
              onChange={(event) => {
                const day = fromInputValue(event.target.value)
                if (day) apply({ startDate: range?.startDate ?? day, endDate: day })
              }}
              className={cm.input({ size: 'sm' })}
              data-mol-id="date-range-to"
            />
          </div>
        </div>
      ) : null}

      <div className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}>
        <p
          className={cm.cn(cm.textSize('sm'), cm.textMuted)}
          aria-live="polite"
          data-mol-id="date-range-summary"
        >
          {range
            ? t(
                'dateRange.summary',
                {
                  start: formatDate(range.startDate, { dateStyle: 'medium' }),
                  end: formatDate(range.endDate, { dateStyle: 'medium' }),
                  days: t(
                    'dateRange.dayCount',
                    { count: dayCount(range) },
                    {
                      count: dayCount(range),
                      defaultValue: '{{count}} days',
                      defaultValue_one: '{{count}} day',
                    },
                  ),
                },
                { defaultValue: '{{start}} – {{end}} ({{days}})' },
              )
            : t('dateRange.allTime', undefined, { defaultValue: 'All time' })}
        </p>
        {range ? (
          <button
            type="button"
            onClick={clear}
            className={cm.button({ variant: 'ghost', size: 'sm' })}
            data-mol-id="date-range-clear"
          >
            {t('dateRange.clear', undefined, { defaultValue: 'Clear' })}
          </button>
        ) : null}
      </div>
    </div>
  )
}

export default DateRangeFilter
