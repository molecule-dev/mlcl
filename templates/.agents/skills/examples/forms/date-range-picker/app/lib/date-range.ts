import type { DateRange } from '@molecule/app-date-range-picker'

/**
 * Calendar-day helpers for a date-range filter. Every function works in the
 * USER'S LOCAL time zone — a "day" is the day on the user's wall clock, which
 * is what "Last 7 days" means to them.
 */

/** Ids of the quick-select presets the filter offers. */
export type PresetId = 'last7' | 'last30' | 'last90' | 'monthToDate'

/** Preset order in the UI. */
export const PRESET_IDS: readonly PresetId[] = ['last7', 'last30', 'last90', 'monthToDate']

/**
 * Local midnight at the start of `date`'s calendar day.
 *
 * @param date - Any instant.
 * @returns A new `Date` at 00:00:00.000 local time on the same day.
 */
export function startOfDay(date: Date): Date {
  const day = new Date(date)
  day.setHours(0, 0, 0, 0)
  return day
}

/**
 * Moves a date by whole calendar days. `setDate` keeps the wall-clock time
 * across daylight-saving changes, which adding `n * 86_400_000` ms does not.
 *
 * @param date - The starting date.
 * @param days - Days to add (negative to go back).
 * @returns A new `Date`.
 */
export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

/**
 * Whether two dates fall on the same local calendar day.
 *
 * @param a - First date.
 * @param b - Second date.
 * @returns `true` when year, month and day all match.
 */
export function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

/**
 * The range a preset selects, computed from `today` at the moment it is
 * picked (so a tab left open past midnight still gets the right days).
 * "Last N days" INCLUDES today: Last 7 days = today-6 … today.
 *
 * @param id - The preset.
 * @param today - The reference day. Defaults to now.
 * @returns The preset's inclusive range.
 */
export function presetRange(id: PresetId, today: Date = new Date()): DateRange {
  const end = startOfDay(today)
  switch (id) {
    case 'last7':
      return { startDate: addDays(end, -6), endDate: end }
    case 'last30':
      return { startDate: addDays(end, -29), endDate: end }
    case 'last90':
      return { startDate: addDays(end, -89), endDate: end }
    case 'monthToDate':
      return { startDate: new Date(end.getFullYear(), end.getMonth(), 1), endDate: end }
  }
}

/**
 * The preset whose range equals `range`, if any — used to highlight the
 * active preset button.
 *
 * @param range - The selected range.
 * @returns The matching preset id, or `null` for a custom range.
 */
export function matchPreset(range: DateRange | null): PresetId | null {
  if (!range) return null
  for (const id of PRESET_IDS) {
    const preset = presetRange(id)
    if (sameDay(preset.startDate, range.startDate) && sameDay(preset.endDate, range.endDate)) {
      return id
    }
  }
  return null
}

/**
 * Returns the range with `startDate <= endDate`. The default provider stores
 * an inverted range as-is, so the UI swaps it before calling `setValue`.
 *
 * @param range - A range in either order.
 * @returns The same two days, earliest first.
 */
export function ordered(range: DateRange): DateRange {
  return range.startDate.getTime() <= range.endDate.getTime()
    ? range
    : { startDate: range.endDate, endDate: range.startDate }
}

/**
 * Inclusive number of calendar days in a range.
 *
 * Counts calendar days through UTC dates built from the local Y/M/D, so a
 * daylight-saving day (23 or 25 hours long) still counts as one day.
 *
 * @param range - A range in either order.
 * @returns 1 for a single-day range.
 */
export function dayCount(range: DateRange): number {
  const { startDate, endDate } = ordered(range)
  const utcDay = (date: Date): number =>
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  return Math.round((utcDay(endDate) - utcDay(startDate)) / 86_400_000) + 1
}

/**
 * Formats a date as `YYYY-MM-DD` in LOCAL time — the value format of
 * `<input type="date">`. `toISOString().slice(0, 10)` is the UTC day, which is
 * a different day for part of every day in most time zones.
 *
 * @param date - The date.
 * @returns e.g. `'2025-01-31'`.
 */
export function toInputValue(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/**
 * Parses an `<input type="date">` value as LOCAL midnight.
 * `new Date('2025-01-31')` parses as UTC midnight, which is Jan 30 anywhere
 * west of Greenwich — the classic off-by-one-day bug.
 *
 * @param value - `YYYY-MM-DD`, or `''` when the input was cleared.
 * @returns The local date, or `null` for an empty or invalid value.
 */
export function fromInputValue(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(year, month - 1, day)
  // Reject impossible days ("2025-02-31" would roll over into March).
  return date.getMonth() === month - 1 && date.getDate() === day ? date : null
}

/**
 * The instants the API filters on: from the START of the first day to the
 * start of the day AFTER the last day (end-exclusive), as ISO strings. Sending
 * instants instead of bare `YYYY-MM-DD` dates means the server never has to
 * guess the user's time zone, and the whole last day is included.
 *
 * @param range - The selected inclusive range.
 * @returns `{ from, to }` for `?from=…&to=…`, with `from < to`.
 */
export function toQueryRange(range: DateRange): { from: string; to: string } {
  const { startDate, endDate } = ordered(range)
  return {
    from: startOfDay(startDate).toISOString(),
    to: addDays(startOfDay(endDate), 1).toISOString(),
  }
}
