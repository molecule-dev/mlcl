import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { FrequencySparkline } from './FrequencySparkline.js'
import { type Severity, SeverityPill } from './SeverityPill.js'

/**
 * Editorial issue row — terminal-aesthetic dark surface with a coloured
 * inset severity accent bar (sacred per DESIGN.md "Error Group Row"),
 * mono title fragment, mono fingerprint badge, frequency sparkline at the
 * far right, and uppercase 10px metadata columns (events, users, last
 * seen) in the dev-tools KPI rhythm.
 *
 * Translated from ci-cd-dashboard's PipelineRow (left-accent + KPI mini
 * columns + chevron) recoloured to severity-keyed accents and swapped the
 * branch chip for an environment chip so the affordance maps to error
 * triage instead of pipeline status.
 */

export interface IssueRowData {
  id: string
  title: string
  culprit?: string
  level: Severity
  status: 'unresolved' | 'resolved' | 'ignored' | 'new'
  event_count: number
  user_count: number
  first_seen: string
  last_seen: string
  fingerprint: string
  environment: string
  release?: string
  assignee?: string | null
  frequency?: number[]
  is_regression?: boolean
}

interface IssueRowProps {
  issue: IssueRowData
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

function fmtCount(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 10_000) return `${Math.round(value / 1_000)}K`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}K`
  return String(value)
}

function authorInitial(name?: string | null): string {
  if (!name) return '?'
  const trimmed = name.trim()
  if (!trimmed) return '?'
  return trimmed[0]!.toUpperCase()
}

export function IssueRow({ issue, linked = true }: IssueRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const severity =
    issue.status === 'resolved' ? 'resolved' : issue.status === 'ignored' ? 'ignored' : issue.level
  const accent = ACCENT[severity]
  const fingerprint = (issue.fingerprint ?? '').slice(0, 8)
  const frequency = issue.frequency ?? []

  const body = (
    <div
      className={cm.cn(
        'group',
        cm.position('relative'),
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
      data-mol-id={`issue-row-${issue.id}`}
    >
      <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
        <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
          <SeverityPill severity={severity} />
          {issue.is_regression ? (
            <span
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.sp('px', 2),
                cm.sp('py', 0.5),
                cm.cornerRadius('full'),
                cm.fontFamily('mono'),
                cm.textSize({ px: 9 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              style={{
                backgroundColor: 'var(--color-severity-new-light)',
                color: 'var(--color-severity-new)',
              }}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden="true">
                trending_up
              </span>
              {t('issueRow.regression', {}, { defaultValue: 'Regression' })}
            </span>
          ) : null}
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
            {issue.title}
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
          <span className={cm.cn(cm.opacity(80))}>{issue.culprit}</span>
          <span className={cm.cn(cm.sp('mx', 1.5), cm.opacity(40))}>·</span>
          <span style={{ color: accent }} className={cm.cn(cm.fontWeight('semibold'))}>
            #{fingerprint}
          </span>
          {issue.release ? (
            <>
              <span className={cm.cn(cm.sp('mx', 1.5), cm.opacity(40))}>·</span>
              <span>{issue.release}</span>
            </>
          ) : null}
        </p>
      </div>

      <div
        className={cm.cn(
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('block'),
          cm.flexShrink(0),
        )}
      >
        <span
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1.5),
            cm.sp('px', 2.5),
            cm.sp('py', 1),
            cm.cornerRadius('md'),
            cm.fontFamily('mono'),
            cm.textSize({ px: 11 }),
            cm.fontWeight('medium'),
          )}
          style={{
            backgroundColor: 'var(--color-surface-overlay)',
            color: 'var(--color-text-secondary)',
          }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden="true">
            cloud
          </span>
          {issue.environment}
        </span>
      </div>

      <div
        className={cm.cn(
          cm.display('hidden'),
          cm.when({ from: 'sm' }).display('flex'),
          cm.flexShrink(0),
          cm.flexDirection('col'),
          cm.alignItems('end'),
          cm.w(14),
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
          {t('issueRow.events', {}, { defaultValue: 'Events' })}
        </span>
        <span
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('extrabold'),
            cm.tabularNumbers,
          )}
          style={{ color: 'var(--color-text)' }}
        >
          {fmtCount(issue.event_count)}
        </span>
      </div>

      <div
        className={cm.cn(
          cm.display('hidden'),
          cm.when({ from: 'lg' }).display('flex'),
          cm.flexShrink(0),
          cm.flexDirection('col'),
          cm.alignItems('end'),
          cm.w(14),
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
          {t('issueRow.users', {}, { defaultValue: 'Users' })}
        </span>
        <span
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('extrabold'),
            cm.tabularNumbers,
          )}
          style={{ color: 'var(--color-text)' }}
        >
          {fmtCount(issue.user_count)}
        </span>
      </div>

      <div
        className={cm.cn(
          cm.display('hidden'),
          cm.when({ from: 'xl' }).display('flex'),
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
          {t('issueRow.lastSeen', {}, { defaultValue: 'Last seen' })}
        </span>
        <span
          className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'), cm.tabularNumbers)}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {fmtRelative(issue.last_seen)}
        </span>
      </div>

      <div
        className={cm.cn(
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('block'),
          cm.flexShrink(0),
        )}
      >
        <FrequencySparkline
          values={frequency}
          width={88}
          height={28}
          color={accent}
          spikeColor={
            severity === 'critical' || severity === 'unresolved'
              ? 'var(--color-severity-critical)'
              : accent
          }
          ariaLabel={`${issue.title} frequency`}
        />
      </div>

      {issue.assignee ? (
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
          title={issue.assignee}
          aria-hidden="true"
        >
          {authorInitial(issue.assignee)}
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

  return <Link to={`/issues/${issue.id}`}>{body}</Link>
}
