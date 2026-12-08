import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

import { fmtDurationMs, fmtRelative } from '../lib/format.js'
import { type HttpMethod, MethodBadge } from './MethodBadge.js'
import { statusFromCode, StatusPill } from './StatusPill.js'

/**
 * Editorial delivery-log row — terminal-aesthetic dark surface with a
 * coloured inset accent bar (`cm.accentCard`) keyed to the response family (2xx green / 4xx
 * amber / 5xx red), mono URL column, status pill, latency, retry
 * count, and a relative timestamp. Hover lifts -translate-y-0.5 +
 * chevron arrow.
 *
 * Translated from api-testing-tool's RequestRow — restyled with
 * webhook-specific columns (event_type, retry_count) and recoloured
 * to Pylon's response-code semantics from DESIGN.md.
 */

export interface DeliveryRowData {
  id: string
  method: HttpMethod
  url: string
  status_code: number
  status_text?: string
  duration_ms: number
  event_type?: string
  retry_count?: number
  delivered_at: string
}

interface DeliveryRowProps {
  delivery: DeliveryRowData
  /** Optional href — when provided, the row becomes a real Link. */
  to?: string
  /** When false, renders without hover/cursor styling — for landing demos. */
  interactive?: boolean
}

const ACCENT: Record<string, string> = {
  success: 'var(--mol-color-success)',
  redirect: 'var(--mol-color-info)',
  clientError: 'var(--mol-color-warning)',
  serverError: 'var(--mol-color-error)',
  pending: 'var(--mol-color-secondary)',
}

function timingTone(ms: number): string {
  if (ms < 200) return 'var(--mol-color-success)'
  if (ms < 800) return 'var(--mol-color-warning)'
  return 'var(--mol-color-error)'
}

export function DeliveryRow({ delivery, to, interactive = true }: DeliveryRowProps) {
  const cm = getClassMap()
  const family = statusFromCode(delivery.status_code)
  const accent = ACCENT[family] ?? 'var(--mol-color-text-tertiary)'
  const timing = timingTone(delivery.duration_ms)

  const inner = (
    <>
      <MethodBadge method={delivery.method} />

      <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 13 }),
            cm.fontWeight('semibold'),
            cm.textTruncate,
          )}
          style={{ color: 'var(--mol-color-text)' }}
        >
          {delivery.url}
        </p>
        {delivery.event_type ? (
          <p
            className={cm.cn(
              cm.sp('mt', 0.5),
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textTruncate,
            )}
            style={{ color: 'var(--mol-color-text-tertiary)' }}
          >
            {delivery.event_type}
          </p>
        ) : null}
      </div>

      <div
        className={cm.cn(
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('block'),
          cm.flexShrink(0),
        )}
      >
        <StatusPill
          status={family}
          label={`${delivery.status_code}${delivery.status_text ? ' ' + delivery.status_text : ''}`}
        />
      </div>

      <div
        className={cm.cn(
          cm.display('hidden'),
          cm.when({ from: 'sm' }).display('flex'),
          cm.flexShrink(0),
          cm.flexDirection('col'),
          cm.alignItems('end'),
          cm.w(20),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize({ px: 9 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
          style={{ color: 'var(--mol-color-text-tertiary)' }}
        >
          time
        </span>
        <span
          className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'), cm.fontWeight('extrabold'))}
          style={{ color: timing }}
        >
          {fmtDurationMs(delivery.duration_ms)}
        </span>
      </div>

      {delivery.retry_count != null && delivery.retry_count > 0 ? (
        <div
          className={cm.cn(
            cm.display('hidden'),
            cm.when({ from: 'lg' }).display('flex'),
            cm.flexShrink(0),
            cm.flexDirection('col'),
            cm.alignItems('end'),
            cm.w(16),
          )}
        >
          <span
            className={cm.cn(
              cm.textSize({ px: 9 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            style={{ color: 'var(--mol-color-text-tertiary)' }}
          >
            retry
          </span>
          <span
            className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'), cm.fontWeight('extrabold'))}
            style={{ color: 'var(--mol-color-warning)' }}
          >
            ×{delivery.retry_count}
          </span>
        </div>
      ) : null}

      <div
        className={cm.cn(
          cm.display('hidden'),
          cm.when({ from: 'xl' }).display('flex'),
          cm.flexShrink(0),
          cm.flexDirection('col'),
          cm.alignItems('end'),
          cm.w(20),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize({ px: 9 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
          style={{ color: 'var(--mol-color-text-tertiary)' }}
        >
          when
        </span>
        <span
          className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}
          style={{ color: 'var(--mol-color-text-secondary)' }}
        >
          {fmtRelative(delivery.delivered_at)}
        </span>
      </div>

      {interactive ? (
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize('base'),
            cm.flexShrink(0),
            cm.transition('all'),
            cm.opacity(50),
            cm.when({ group: 'hover' }).opacity(100),
            cm.when({ group: 'hover' }).translateX(0.5),
          )}
          style={{ color: 'var(--mol-color-text-secondary)' }}
          aria-hidden="true"
        >
          arrow_forward
        </span>
      ) : null}
    </>
  )

  const className = cm.cn(
    cm.accentCard({ tone: 'custom' }),
    'group',
    cm.display('flex'),
    cm.alignItems('center'),
    cm.gap(4),
    cm.cornerRadius('xl'),
    cm.sp('px', 4),
    cm.sp('py', 3),
    cm.transition('all'),
    interactive &&
      cm.cn(
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('lg'),
        cm.cursor('pointer'),
      ),
  )
  const style = {
    backgroundColor: 'var(--mol-color-surface)',
    border: '1px solid var(--mol-color-border)',
    ['--mol-accent' as string]: accent,
  } as const

  if (to) {
    return (
      <Link to={to} className={className} style={style} data-mol-id={`delivery-row-${delivery.id}`}>
        {inner}
      </Link>
    )
  }

  return (
    <div className={className} style={style} data-mol-id={`delivery-row-${delivery.id}`}>
      {inner}
    </div>
  )
}
