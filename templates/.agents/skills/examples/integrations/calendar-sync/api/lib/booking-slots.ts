/**
 * Turns free GAPS into bookable SLOTS.
 *
 * `findFreeSlots()` returns each free stretch whole (`09:00–12:30` is ONE entry)
 * as long as it is at least `durationMinutes` long. A booking UI wants buttons of
 * exactly that length on a tidy grid, so this splits every gap into back-to-back
 * slots starting on the next `gridMinutes` boundary (09:00, 09:30, … — never
 * 09:07).
 */
import type { FreeSlot } from '@molecule/api-calendar'

export function splitIntoSlots(
  gaps: FreeSlot[],
  durationMinutes: number,
  gridMinutes = 15,
  limit = 200,
): FreeSlot[] {
  const durationMs = durationMinutes * 60_000
  const gridMs = gridMinutes * 60_000
  const slots: FreeSlot[] = []
  for (const gap of gaps) {
    const gapStart = Date.parse(gap.start)
    const gapEnd = Date.parse(gap.end)
    if (!Number.isFinite(gapStart) || !Number.isFinite(gapEnd)) continue
    let start = Math.ceil(gapStart / gridMs) * gridMs
    while (start + durationMs <= gapEnd && slots.length < limit) {
      slots.push({
        start: new Date(start).toISOString(),
        end: new Date(start + durationMs).toISOString(),
      })
      start += durationMs
    }
  }
  return slots
}

/** Whether `[start, end)` lies entirely inside one free gap. */
export function isInsideFreeGap(gaps: FreeSlot[], start: string, end: string): boolean {
  const s = Date.parse(start)
  const e = Date.parse(end)
  return gaps.some((gap) => Date.parse(gap.start) <= s && e <= Date.parse(gap.end))
}
