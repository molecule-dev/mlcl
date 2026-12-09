import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type Severity, SeverityPill } from './SeverityPill.js'
import { type IncidentStatus, StatusPill } from './StatusPill.js'

/**
 * Editorial incident row — dark ops-console surface with a coloured
 * `border-l-3` severity accent, status + severity pills, mono service chip,
 * escalation layer badge, assignee avatar, and relative age columns in the
 * dev-tools KPI rhythm. Shaped after error-tracker's IssueRow (left-accent
 * + KPI mini columns + chevron) re-keyed to paging semantics.
 */

export interface IncidentRowData {
  id: string
  title: string
  description?: string
  severity: Severity
  status: IncidentStatus
  service: string
  assignee?: string | null
  escalation_policy_name?: string | null
  escalation_level?: number
  triggered_at: string
  acked_at?: string | null
  resolved_at?: string | null
}

interface IncidentRowProps {
  incident: IncidentRowData
  /** When false, renders a non-interactive demo row (used on Landing). */
  linked?: boolean
}

const ACCENT: Record<Severity, string> = {
  critical: 'var(--color-severity-critical)',
  fatal: 'var(--color-severity-critical)',
  error: 'var(--color-severity-error)',
  warning: 'var(--color-severity-warning)',
  info: 'var(--color-severity-info)',
  debug: 'var(--color-severity-muted)',
  resolved: 'var(--color-severity-resolved)',
  unresolved: 'var(--color-severity-critical)',
  ignored: 'var(--color-severity-muted)',
  new: 'var(--color-severity-new)',
}

function fmtRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  if (Number.isNaN(ms)) return '—'
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d`
  const months = Math.floor(days / 30)
  return `${months}mo`
}

function authorInitial(name?: string | null): string {
  if (!name) return '?'
  const trimmed = name.trim()
  if (!trimmed) return '?'
  return trimmed[0]!.toUpperCase()
}

export function IncidentRow({ incident, linked = true }: IncidentRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const accent = ACCENT[incident.severity] ?? ACCENT.warning
  const level = Number(incident.escalation_level ?? 0)

  const body = (
    <div
      className={cm.cn(
        'group',
        cm.display('flex'),
        cm.alignItems('center'),
        cm.gap(4),
        cm.cornerRadius('xl'),
        cm.sp('px', 5),
        cm.sp('py', 3.5),
        cm.transition('all'),
        cm.accentCard({ tone: 'custom' }),
        linked &&
          cm.cn(
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.cursor('pointer'),
          ),
      )}
      style={{
        backgroundColor: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
        ['--mol-accent' as string]: accent,
      }}
      data-mol-id={`incident-row-${incident.id}`}
    >
      <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
        <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
          <SeverityPill severity={incident.severity} />
          <StatusPill status={incident.status} />
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface'),
              cm.textTruncate,
            )}
            style={{ color: 'var(--color-text)' }}
          >
            {incident.title}
          </p>
        </div>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.textTruncate,
          )}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          <span className={cm.cn(cm.opacity(80))}>{incident.service}</span>
          {incident.escalation_policy_name ? (
            <>
              <span className={cm.cn(cm.sp('mx', 1.5), cm.opacity(40))}>·</span>
              <span>{incident.escalation_policy_name}</span>
            </>
          ) : null}
          {level > 0 ? (
            <>
              <span className={cm.cn(cm.sp('mx', 1.5), cm.opacity(40))}>·</span>
              <span
                style={{ color: 'var(--color-severity-warning)' }}
                className={cm.cn(cm.fontWeight('semibold'))}
              >
                L{level}
              </span>
            </>
          ) : null}
        </p>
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
          style={{ color: 'var(--color-severity-muted)' }}
        >
          {t('incidentRow.triggered', {}, { defaultValue: 'Triggered' })}
        </span>
        <span
          className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'), cm.tabularNumbers)}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {fmtRelative(incident.triggered_at)}
        </span>
      </div>

      {incident.acked_at ? (
        <div
          className={cm.cn(
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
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
            style={{ color: 'var(--color-severity-muted)' }}
          >
            {t('incidentRow.acked', {}, { defaultValue: 'Acked' })}
          </span>
          <span
            className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'), cm.tabularNumbers)}
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {fmtRelative(incident.acked_at)}
          </span>
        </div>
      ) : null}

      {incident.assignee ? (
        <div
          className={cm.cn(
            cm.flexShrink(0),
            cm.display('hidden'),
            cm.when({ from: 'sm' }).display('flex'),
            cm.h(8),
            cm.w(8),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.cornerRadius('full'),
            cm.fontWeight('bold'),
            cm.textSize('xs'),
          )}
          style={{
            backgroundColor: 'var(--color-severity-info-light)',
            color: 'var(--color-severity-info)',
            border: '2px solid var(--color-border)',
          }}
          title={incident.assignee}
          aria-hidden="true"
        >
          {authorInitial(incident.assignee)}
        </div>
      ) : null}

      {linked ? (
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.when({ group: 'hover' }).translateX(0.5),
            cm.transition('all'),
            cm.textSize('base'),
            cm.flexShrink(0),
          )}
          style={{ color: 'var(--color-severity-muted)' }}
          aria-hidden="true"
        >
          arrow_forward
        </span>
      ) : null}
    </div>
  )

  if (!linked) {
    return body
  }

  return <Link to={`/incidents/${incident.id}`}>{body}</Link>
}
