import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Audit log entry — single-line event row with avatar bubble, actor
 * name, action verb (colour-keyed), target (mono key), and a mono `xs`
 * relative timestamp. An optional diff preview renders below the row.
 *
 * Translated from crm's ActivityFeed timeline + the DESIGN.md
 * "Audit Log Entry" spec (border-bottom, 12/16 padding, mono xs
 * timestamp, action-verb colour mapping). Diff preview uses
 * code-block background per DESIGN.md.
 */

export type AuditAction =
  | 'created'
  | 'updated'
  | 'toggled_on'
  | 'toggled_off'
  | 'deleted'
  | 'targeting_changed'
  | 'rollout_changed'
  | 'killed'

const VERB: Record<AuditAction, { label: string; color: string }> = {
  created: { label: 'created', color: 'var(--color-flag-on)' },
  updated: { label: 'updated', color: 'var(--color-warning)' },
  toggled_on: { label: 'turned on', color: 'var(--color-flag-on)' },
  toggled_off: { label: 'turned off', color: 'var(--color-flag-off)' },
  deleted: { label: 'deleted', color: 'var(--color-error)' },
  targeting_changed: { label: 'changed targeting', color: 'var(--color-accent)' },
  rollout_changed: { label: 'changed rollout', color: 'var(--color-warning)' },
  killed: { label: 'killed', color: 'var(--color-flag-killed)' },
}

export interface AuditEntryData {
  id: string
  actor: string
  actor_email?: string
  action: AuditAction
  /** Mono target — flag key, segment key, env name, etc. */
  target: string
  created_at: string
  /** Optional inline summary in human voice. */
  message?: string
  /** Diff lines (`+`, `-`, ` `) shown in a code block. */
  diff?: string[]
}

interface AuditEntryProps {
  entry: AuditEntryData
  /** Hide the bottom border (e.g. last item in a card). */
  noBorder?: boolean
}

function fmtRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  if (Number.isNaN(ms)) return iso
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`
  const months = Math.floor(days / 30)
  return `${months}mo ago`
}

function actorInitial(actor: string): string {
  const trimmed = actor.trim()
  if (!trimmed) return '?'
  return trimmed[0]!.toUpperCase()
}

function diffLineColor(line: string): string {
  if (line.startsWith('+')) return 'var(--color-emerald-chip-text)'
  if (line.startsWith('-')) return 'var(--color-error-chip-text)'
  return 'var(--color-on-surface-variant, var(--color-text-secondary))'
}

function diffLineBg(line: string): string {
  if (line.startsWith('+')) return 'color-mix(in srgb, var(--color-flag-on) 8%, transparent)'
  if (line.startsWith('-')) return 'color-mix(in srgb, var(--color-flag-killed) 8%, transparent)'
  return 'transparent'
}

export function AuditEntry({ entry, noBorder = false }: AuditEntryProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const verb = VERB[entry.action]

  return (
    <li
      className={cm.cn(
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.gap(2),
        cm.sp('px', 4),
        cm.sp('py', 3),
        !noBorder && cm.borderWidth(undefined, 'bottom'),
      )}
      style={{ borderColor: 'rgba(30, 41, 59, 0.7)' }}
      data-mol-id={`audit-entry-${entry.id}`}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0))}>
        <span
          className={cm.cn(
            cm.display('inline-flex'),
            cm.h(6),
            cm.w(6),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.cornerRadius('full'),
            cm.fontWeight('bold'),
            cm.textSize({ px: 11 }),
            cm.flexShrink(0),
          )}
          style={{
            backgroundColor: 'var(--color-accent-chip-bg)',
            color: 'var(--color-accent-chip-text)',
          }}
          aria-hidden="true"
        >
          {actorInitial(entry.actor)}
        </span>
        {/* min-w-0 lets the truncating spans shrink inside the flex row —
            without it a long actor email / UUID target forces the row (and
            the whole page) wider than a 390px viewport. */}
        <span
          className={cm.cn(
            cm.minW(0),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
            cm.textTruncate,
          )}
        >
          {entry.actor}
        </span>
        <span
          className={cm.cn(cm.flexShrink(0), cm.textSize('sm'), cm.textColor('on-surface-variant'))}
        >
          {t(`auditEntry.verb.${entry.action}`, {}, { defaultValue: verb.label })}
        </span>
        <span
          className={cm.cn(
            cm.minW(0),
            cm.fontFamily('mono'),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textTruncate,
          )}
          style={{ color: verb.color }}
        >
          {entry.target}
        </span>
        <span
          className={cm.cn(
            cm.sp('ml', 'auto'),
            cm.fontFamily('mono'),
            cm.textSize({ px: 11 }),
            cm.textColor('on-surface-variant'),
            cm.whiteSpace('nowrap'),
            cm.flexShrink(0),
          )}
          title={entry.created_at}
        >
          {fmtRelative(entry.created_at)}
        </span>
      </div>
      {entry.message ? (
        <p className={cm.cn(cm.sp('ml', 8), cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {entry.message}
        </p>
      ) : null}
      {entry.diff && entry.diff.length > 0 ? (
        <pre
          className={cm.cn(
            cm.sp('ml', 8),
            cm.sp('mt', 1),
            cm.cornerRadius('md'),
            cm.sp('p', 2.5),
            cm.fontFamily('mono'),
            cm.textSize({ px: 11 }),
            cm.lineHeight('tight'),
            cm.overflow('auto', 'x'),
          )}
          style={{
            backgroundColor: 'var(--color-code-block)',
            border: '1px solid rgba(30, 41, 59, 0.7)',
          }}
        >
          {entry.diff.map((line, i) => (
            <span
              key={`diff-${i}`}
              className={cm.cn(cm.display('block'), cm.sp('px', 1))}
              style={{ color: diffLineColor(line), backgroundColor: diffLineBg(line) }}
            >
              {line}
            </span>
          ))}
        </pre>
      ) : null}
    </li>
  )
}
