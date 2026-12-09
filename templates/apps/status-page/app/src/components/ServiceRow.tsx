import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type ComponentStatus, StatusPill } from './StatusPill.js'
import { UptimeBar, type UptimeDay } from './UptimeBar.js'

/**
 * Service / component editorial row — name + monospaced description on
 * the left, status pill + 90-day uptime bar on the right, coloured
 * `border-l-4` accent per status, hover lift.
 *
 * Translated from ci-cd-dashboard's PipelineRow editorial treatment
 * with the trend column swapped for an `UptimeBar` (signature
 * status-page visual). The mono description echoes "monospace for
 * data" from DESIGN.md.
 */

export interface ServiceRowData {
  id: string
  name: string
  description?: string | null
  group?: string | null
  status: ComponentStatus
  uptime90Days?: UptimeDay[]
  uptimePct90?: number | null
  monitor_url?: string | null
}

// Status accent per row — theme tokens (mode-aware; identical to the
// previous hardcoded hexes on the dark-first baseline).
const ACCENT: Record<ComponentStatus, string> = {
  operational: 'var(--color-status-operational)',
  degraded_performance: 'var(--color-status-degraded)',
  partial_outage: 'var(--color-status-partial)',
  major_outage: 'var(--color-status-major)',
  under_maintenance: 'var(--color-status-maintenance)',
  unknown: 'var(--color-status-unknown)',
}

interface ServiceRowProps {
  service: ServiceRowData
  /** When false, renders a non-interactive demo row (used on Landing / public). */
  linked?: boolean
  /** Hide the inline UptimeBar (e.g. for compact admin rows). */
  hideUptime?: boolean
}

export function ServiceRow({ service, linked = true, hideUptime = false }: ServiceRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const accent = ACCENT[service.status]
  const days = service.uptime90Days ?? []
  const uptimePct = service.uptimePct90

  const body = (
    <div
      className={cm.cn(
        'group',
        cm.position('relative'),
        cm.display('grid'),
        cm.gap(4),
        cm.cornerRadius('xl'),
        cm.sp('px', 5),
        cm.sp('py', 4),
        cm.transition('all'),
        cm.gridColumns(1),
        cm.when({ from: 'md' }).gridTemplate([
          { min: 0, max: { fr: 1 } },
          { min: 0, max: { fr: 1.2 } },
        ]),
        cm.accentCard({ tone: 'custom' }),
        linked &&
          cm.cn(
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.cursor('pointer'),
          ),
      )}
      style={{
        backgroundColor: 'var(--color-surface-raised)',
        border: '1px solid var(--color-border-card)',
        ['--mol-accent' as string]: accent,
      }}
      data-mol-id={`service-row-${service.id}`}
    >
      <div className={cm.cn(cm.minW(0))}>
        <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
          <p
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('base'),
              cm.textColor('on-surface'),
              cm.textTruncate,
            )}
          >
            {service.name}
          </p>
          <StatusPill status={service.status} />
        </div>
        {service.description ? (
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.textTruncate,
            )}
          >
            {service.description}
          </p>
        ) : null}
      </div>

      {!hideUptime && days.length > 0 ? (
        <div className={cm.cn(cm.minW(0))}>
          <UptimeBar
            days={days}
            density="compact"
            uptimeLabel={
              uptimePct != null
                ? t(
                    'serviceRow.uptimeLabel',
                    { pct: uptimePct.toFixed(2) },
                    { defaultValue: '{{pct}}% — 90d' },
                  )
                : undefined
            }
          />
        </div>
      ) : null}

      {linked ? (
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textColor('on-surface-variant'),
            cm.when({ group: 'hover' }).textColor('primary'),
            cm.when({ group: 'hover' }).translateX(0.5),
            cm.transition('all'),
            cm.textSize('base'),
            cm.flexShrink(0),
            cm.position('absolute'),
            cm.offset('right', 4),
            cm.offset('top', 4),
            cm.display('hidden'),
            cm.when({ from: 'lg' }).display('block'),
          )}
          aria-hidden="true"
        >
          arrow_forward
        </span>
      ) : null}
    </div>
  )

  if (!linked) return body
  return <Link to={`/components/${service.id}`}>{body}</Link>
}
