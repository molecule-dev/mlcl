import { getClassMap } from '@molecule/app-ui'

import { fmtDurationMs, fmtRelative } from '../lib/format.js'
import { type HttpMethod, MethodBadge } from './MethodBadge.js'
import { statusFromCode, StatusPill } from './StatusPill.js'

/**
 * Editorial request-history row — terminal-aesthetic dark surface with a
 * coloured inset accent bar (`cm.accentCard`) keyed to the response family (2xx green / 4xx
 * amber / 5xx red), mono URL column, status pill, latency, size, and a
 * relative timestamp. Hover lifts -translate-y-0.5 + chevron arrow.
 *
 * Translated from ci-cd-dashboard's PipelineRow (status accent stripe +
 * mono columns + hover lift) and recoloured to Pylon's
 * response-code semantics.
 */

export interface RequestRowData {
  id: string
  method: HttpMethod
  url: string
  status_code: number
  status_text?: string
  duration_ms: number
  size_bytes?: number
  collection?: string
  ran_at: string
}

interface RequestRowProps {
  request: RequestRowData
  /** When false, renders without hover/cursor styling — for landing-page demos. */
  interactive?: boolean
}

const ACCENT: Record<string, string> = {
  success: 'var(--color-status-2xx)',
  redirect: 'var(--color-status-3xx)',
  clientError: 'var(--color-status-4xx)',
  serverError: 'var(--color-status-5xx)',
  pending: 'var(--color-info)',
}

function timingTone(ms: number): { color: string; label: string } {
  if (ms < 200) return { color: 'var(--color-success)', label: 'fast' }
  if (ms < 500) return { color: 'var(--color-warning)', label: 'normal' }
  return { color: 'var(--color-error)', label: 'slow' }
}

export function RequestRow({ request, interactive = true }: RequestRowProps) {
  const cm = getClassMap()
  const family = statusFromCode(request.status_code)
  const accent = ACCENT[family] ?? 'var(--color-text-muted)'
  const timing = timingTone(request.duration_ms)

  return (
    <div
      className={cm.cn(
        'group',
        cm.display('flex'),
        cm.alignItems('center'),
        cm.gap(4),
        cm.cornerRadius('xl'),
        cm.sp('pr', 4),
        cm.sp('py', 3),
        cm.transition('all'),
        cm.accentCard({ tone: 'custom' }),
        interactive &&
          cm.cn(
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.cursor('pointer'),
          ),
      )}
      style={{
        backgroundColor: 'color-mix(in srgb, var(--color-surface-elevated) 60%, transparent)',
        border: '1px solid var(--color-border)',
        ['--mol-accent' as string]: accent,
      }}
      data-mol-id={`request-row-${request.id}`}
    >
      <MethodBadge method={request.method} />

      <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 13 }),
            cm.fontWeight('semibold'),
            cm.textTruncate,
          )}
          style={{ color: 'var(--color-text-primary)' }}
        >
          {request.url}
        </p>
        {request.collection ? (
          <p
            className={cm.cn(
              cm.sp('mt', 0.5),
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textTruncate,
            )}
            style={{ color: 'var(--color-text-muted)' }}
          >
            {request.collection}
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
          label={`${request.status_code}${request.status_text ? ' ' + request.status_text : ''}`}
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
          style={{ color: 'var(--color-text-muted)' }}
        >
          time
        </span>
        <span
          className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'), cm.fontWeight('extrabold'))}
          style={{ color: timing.color }}
        >
          {fmtDurationMs(request.duration_ms)}
        </span>
      </div>

      {request.size_bytes != null ? (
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
            style={{ color: 'var(--color-text-muted)' }}
          >
            size
          </span>
          <span
            className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}
            style={{ color: 'var(--color-text)' }}
          >
            {request.size_bytes < 1024
              ? `${request.size_bytes} B`
              : `${(request.size_bytes / 1024).toFixed(1)} KB`}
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
          style={{ color: 'var(--color-text-muted)' }}
        >
          when
        </span>
        <span
          className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {fmtRelative(request.ran_at)}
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
          style={{ color: 'var(--color-text-secondary)' }}
          aria-hidden="true"
        >
          arrow_forward
        </span>
      ) : null}
    </div>
  )
}
