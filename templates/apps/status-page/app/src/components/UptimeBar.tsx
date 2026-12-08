/**
 * 90-day uptime bar — segmented green ladder, one square per day,
 * incident days dim/amber/red per their worst impact for the day,
 * with axis labels in mono. Hover emits a tooltip via the `title`
 * attribute (no JS).
 *
 * Translated from personal-finance's NetWorthCard sparkline shape
 * (status-page-specific: discrete day buckets instead of an area
 * trend, brand-emerald + status-amber/red for incident days).
 */

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type UptimeDayStatus =
  'operational' | 'degraded' | 'partial' | 'major' | 'maintenance' | 'unknown' | 'empty'

export interface UptimeDay {
  date: string
  status: UptimeDayStatus
  uptimePct?: number
  incidentCount?: number
}

// Segment fill per day status — theme tokens (mode-aware; identical to
// the previous hardcoded hexes on the dark-first baseline).
const SEGMENT_COLOR: Record<UptimeDayStatus, string> = {
  operational: 'var(--color-status-operational)',
  degraded: 'var(--color-status-degraded)',
  partial: 'var(--color-status-partial)',
  major: 'var(--color-status-major)',
  maintenance: 'var(--color-status-maintenance)',
  unknown: 'var(--color-status-unknown)',
  empty: 'var(--color-surface-container)',
}

interface UptimeBarProps {
  days: UptimeDay[]
  /** `compact` (3px segments, 90-day) vs `detailed` (6px segments, 30-day). */
  density?: 'compact' | 'detailed'
  /** Average uptime label e.g. "99.97 % uptime — 90 days". */
  uptimeLabel?: string
  /** Date range eyebrow e.g. "Apr 27 – Jul 26". */
  rangeLabel?: string
  /** Total incident count e.g. "3 incidents". */
  incidentLabel?: string
}

export function UptimeBar({
  days,
  density = 'compact',
  uptimeLabel,
  rangeLabel,
  incidentLabel,
}: UptimeBarProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const segWidth = density === 'compact' ? 3 : 6
  const segGap = 2
  const segHeight = 34

  // One label for the whole ladder. Each segment used to carry its own
  // `aria-label`, which axe flags as `aria-prohibited-attr` (serious): a bare
  // `span` has no role, and aria-label is only permitted on elements that do.
  // It was also unusable — a 90-day bar announced 90 separate labels per
  // service, 2340 nodes on the landing page. The bar is one graphic, so it
  // gets one `role="img"` + summary here and the segments go decorative.
  const summary =
    [uptimeLabel, rangeLabel, incidentLabel].filter(Boolean).join(' · ') ||
    t('uptimeBar.label', { days: days.length }, { defaultValue: `${days.length}-day uptime` })

  return (
    <div data-mol-id="uptime-bar" className={cm.cn(cm.w('full'))}>
      {uptimeLabel || incidentLabel ? (
        <div className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}>
          {incidentLabel ? (
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {incidentLabel}
            </span>
          ) : (
            <span />
          )}
          {uptimeLabel ? (
            <span
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('sm'),
                cm.fontWeight('extrabold'),
                cm.textColor('on-surface'),
              )}
            >
              {uptimeLabel}
            </span>
          ) : null}
        </div>
      ) : null}

      <div
        className={cm.cn(
          cm.sp('mt', 2),
          cm.display('flex'),
          cm.alignItems('end'),
          cm.overflow('hidden'),
        )}
        style={{ height: segHeight, gap: segGap }}
        role="img"
        aria-label={summary}
      >
        {days.map((d, i) => {
          const color = SEGMENT_COLOR[d.status]
          const title = `${d.date} · ${d.uptimePct != null ? d.uptimePct.toFixed(2) + '% uptime' : d.status}${d.incidentCount ? ` · ${d.incidentCount} incident${d.incidentCount === 1 ? '' : 's'}` : ''}`
          return (
            <span
              key={`${d.date}-${i}`}
              className={cm.cn(
                cm.display('block'),
                cm.cornerRadius('sm'),
                cm.transition('transform'),
                cm.when({ on: 'hover' }).translateY(-0.5),
              )}
              style={{
                width: segWidth,
                height: segHeight,
                backgroundColor: color,
                opacity: d.status === 'empty' ? 0.5 : 1,
              }}
              title={title}
              aria-hidden="true"
            />
          )
        })}
      </div>

      {rangeLabel ? (
        <p
          className={cm.cn(
            cm.sp('mt', 1.5),
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {rangeLabel}
        </p>
      ) : null}
    </div>
  )
}
