import { getClassMap } from '@molecule/app-ui'

import { type Severity, SeverityPill } from './SeverityPill.js'

/**
 * Terminal log line — 28px-tight monospace row with a coloured 3px left
 * border keyed to severity, fixed-width timestamp + service columns, and
 * a flex-1 message that truncates to a single line. Hover reveals a soft
 * cyan tint per DESIGN.md "Log Row Hover".
 *
 * Translated from ci-cd-dashboard's PipelineRow editorial-row treatment
 * (border-l accent + uppercase 10px column labels + hover translate)
 * compressed to log-viewer's 28px row spec from DESIGN.md "Log Line Row".
 */

const ACCENT: Record<Severity, string> = {
  fatal: 'var(--color-severity-fatal)',
  error: 'var(--color-severity-error)',
  warn: 'var(--color-severity-warn)',
  info: 'var(--color-severity-info)',
  debug: 'var(--color-severity-debug)',
  trace: 'var(--color-severity-trace)',
}

export interface LogLine {
  id: string
  timestamp: string
  service: string
  severity: Severity
  message: string
  trace_id?: string | null
}

interface LogLineRowProps {
  line: LogLine
  /** Highlight as the actively selected row. */
  selected?: boolean
  onClick?: () => void
}

function fmtTimestamp(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const hh = d.getHours().toString().padStart(2, '0')
  const mm = d.getMinutes().toString().padStart(2, '0')
  const ss = d.getSeconds().toString().padStart(2, '0')
  const ms = d.getMilliseconds().toString().padStart(3, '0')
  return `${hh}:${mm}:${ss}.${ms}`
}

export function LogLineRow({ line, selected = false, onClick }: LogLineRowProps) {
  const cm = getClassMap()
  const accent = ACCENT[line.severity]
  const interactive = !!onClick

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!interactive}
      className={cm.cn(
        'group',
        cm.w('full'),
        cm.textAlign('left'),
        cm.display('flex'),
        cm.alignItems('center'),
        cm.gap(3),
        cm.sp('px', 3),
        cm.fontFamily('mono'),
        cm.textSize({ px: 13 }),
        cm.lineHeight({ px: 28 }),
        cm.transition('colors'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('border'),
        interactive
          ? cm.cn(
              cm.cursor('pointer'),
              'hover:bg-[color-mix(in srgb, var(--color-primary) 6%, transparent)]',
            )
          : cm.cursor('default'),
        selected && 'bg-[color-mix(in srgb, var(--color-primary) 12%, transparent)]',
      )}
      style={{
        borderLeft: `3px solid ${accent}`,
      }}
      data-mol-id={`log-line-${line.id}`}
      data-severity={line.severity}
    >
      <span
        className={cm.cn(
          cm.display('hidden'),
          cm.flexShrink(0),
          cm.textSize({ px: 12 }),
          cm.when({ from: 'md' }).display('inline'),
        )}
        style={{
          color: 'var(--color-severity-debug)',
          width: 180,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {fmtTimestamp(line.timestamp)}
      </span>
      <span className={cm.cn(cm.flexShrink(0), cm.w({ px: 52 }))}>
        <SeverityPill severity={line.severity} />
      </span>
      <span
        className={cm.cn(
          cm.display('hidden'),
          cm.flexShrink(0),
          cm.textTruncate,
          cm.textSize({ px: 12 }),
          cm.fontWeight('medium'),
          cm.when({ from: 'sm' }).display('inline'),
        )}
        style={{ color: 'var(--color-accent)', width: 140 }}
        title={line.service}
      >
        {line.service}
      </span>
      {/* Mobile: fixed columns collapse away, so let the message wrap to two
          lines instead of truncating to a sliver. Desktop keeps one line. */}
      <span
        className={cm.cn(
          cm.minW(0),
          cm.flexFactor(1),
          cm.textColor('on-surface'),
          cm.lineClamp(2),
          cm.wordBreak('words'),
          cm.when({ from: 'md' }).lineClamp(1),
          cm.when({ from: 'md' }).textTruncate,
        )}
        title={line.message}
      >
        {line.message}
      </span>
      {line.trace_id ? (
        <span
          className={cm.cn(
            cm.flexShrink(0),
            cm.textSize({ px: 11 }),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1),
            cm.fontFamily('mono'),
            cm.opacity(70),
            cm.when({ group: 'hover' }).opacity(100),
            cm.transition('opacity'),
          )}
          style={{ color: 'var(--color-severity-debug)' }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden="true">
            timeline
          </span>
          {line.trace_id.slice(0, 8)}
        </span>
      ) : null}
    </button>
  )
}
