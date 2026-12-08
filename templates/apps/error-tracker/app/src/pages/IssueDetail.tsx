import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_COLOR } from '../branding.js'
import { FrequencySparkline } from '../components/FrequencySparkline.js'
import { type Severity, SeverityPill } from '../components/SeverityPill.js'
import { type StackFrame, StackTraceBlock } from '../components/StackTraceBlock.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface TeamMember {
  id: string
  name: string
  email: string
}

interface IssueEvent {
  id: string
  environment: string
  release: string
  timestamp: string
  user: { id: string; email: string }
  user_agent: string
}

interface IssueDetailData {
  id: string
  title: string
  culprit: string
  level: Severity
  status: 'unresolved' | 'resolved' | 'ignored' | 'new'
  event_count: number
  user_count: number
  first_seen: string
  last_seen: string
  fingerprint: string
  environment: string
  release: string
  assignee: string | null
  is_regression: boolean
  frequency: number[]
  exception_type: string
  exception_value: string
  recent_events: IssueEvent[]
  frames: StackFrame[]
}

function fmtRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export function IssueDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const [issue, setIssue] = useState<IssueDetailData | null>(null)
  const [selectedEventId, setSelectedEventId] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionPending, setActionPending] = useState<'resolve' | 'ignore' | 'unresolve' | null>(
    null,
  )
  const [actionError, setActionError] = useState<string | null>(null)
  const [team, setTeam] = useState<TeamMember[]>([])
  const [teamReady, setTeamReady] = useState(false)

  const [showAssign, setShowAssign] = useState(false)

  const reloadIssue = useCallback(async () => {
    if (!id) return
    const res = await http.get(`/api/issues/${id}`)
    const single = unwrapSingle<IssueDetailData>(res)
    if (single) {
      setIssue(single)
      setSelectedEventId((prev) => prev || single.recent_events[0]?.id || '')
    }
  }, [http, id])

  // Bumped by the error state's Retry button to re-run the load effect.
  const [retryToken, setRetryToken] = useState(0)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get(`/api/issues/${id}`)
      .then((res) => {
        if (cancelled) return
        const single = unwrapSingle<IssueDetailData>(res)
        if (single) {
          setIssue(single)
          setSelectedEventId(single.recent_events[0]?.id ?? '')
        }
      })
      .catch(() => {
        if (!cancelled)
          setError(t('issueDetail.loadError', {}, { defaultValue: "Couldn't load this issue." }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t, retryToken])

  useEffect(() => {
    setTeamReady(false)

    let cancelled = false
    http
      .get<{ members?: TeamMember[] } | TeamMember[]>('/api/team')
      .then((res) => {
        if (cancelled) return
        const data = res.data
        const members = Array.isArray(data) ? data : (data?.members ?? [])
        setTeam(
          members.map((m) => ({
            id: String(m.id ?? ''),
            name: String(m.name ?? m.email ?? 'Member'),
            email: String(m.email ?? ''),
          })),
        )
        setTeamReady(true)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [http])

  const triageStatus = useCallback(
    async (status: 'resolved' | 'ignored' | 'unresolved') => {
      if (!id) return
      const action =
        status === 'resolved' ? 'resolve' : status === 'ignored' ? 'ignore' : 'unresolve'
      setActionPending(action)
      setActionError(null)
      try {
        await http.put(`/api/issues/${id}/status`, { status })
        void track({
          name:
            status === 'resolved'
              ? 'issue.resolved'
              : status === 'ignored'
                ? 'issue.ignored'
                : 'issue.reopened',
          properties: { issue_id: id, status },
        })
        await reloadIssue()
      } catch (error) {
        logError('issueDetail.triageStatus', error)
        setActionError(
          t('issueDetail.actionError', {}, { defaultValue: "Couldn't save — please retry." }),
        )
      } finally {
        setActionPending(null)
      }
    },
    [http, id, reloadIssue, t],
  )

  const assignTo = useCallback(
    async (member: TeamMember | null) => {
      if (!id) return
      setActionError(null)
      try {
        await http.put(`/api/issues/${id}/assign`, {
          assignee: member?.name ?? null,
          user_id: member?.id ?? null,
        })
        void track({
          name: 'error.assigned',
          properties: { issue_id: id, assignee: member?.name ?? null },
        })
        await reloadIssue()
        setShowAssign(false)
      } catch (error) {
        logError('issueDetail.assignTo', error)
        setActionError(
          t('issueDetail.actionError', {}, { defaultValue: "Couldn't save — please retry." }),
        )
      }
    },
    [http, id, reloadIssue, t],
  )

  const selectedEvent = useMemo(
    () => issue?.recent_events.find((e) => e.id === selectedEventId) ?? issue?.recent_events[0],
    [issue, selectedEventId],
  )
  const fingerprint = issue?.fingerprint.slice(0, 12) ?? ''

  if (!issue) {
    return (
      <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))}>
        <Link
          to="/issues"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1),
            cm.textSize('xs'),
            cm.fontFamily('mono'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('mb', 4),
            cm.when({ on: 'hover' }).opacity(80),
          )}
          style={{ color: BRAND_COLOR }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_back
          </span>
          {t('issueDetail.back', {}, { defaultValue: 'Back to issues' })}
        </Link>
        <div
          className={cm.cn(cm.fontFamily('mono'), cm.textSize('sm'))}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {loading ? (
            t('issueDetail.loading', {}, { defaultValue: 'Loading issue…' })
          ) : error ? (
            <div
              role="alert"
              className={cm.cn(
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.alignItems('start'),
                cm.gap(3),
                cm.cornerRadius('md'),
                cm.sp('p', 4),
              )}
              style={{
                color: 'var(--color-severity-critical)',
                backgroundColor: 'var(--color-severity-critical-light)',
                border: '1px solid var(--color-severity-critical)',
              }}
            >
              <span>{error}</span>
              <button
                type="button"
                data-mol-id="issue-detail-retry"
                onClick={() => setRetryToken((v) => v + 1)}
                className={cm.cn(
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).opacity(90),
                )}
                style={{
                  borderColor: 'var(--color-severity-critical)',
                  color: 'var(--color-text)',
                }}
              >
                {t('common.retry', {}, { defaultValue: 'Retry' })}
              </button>
            </div>
          ) : (
            t('issueDetail.notFound', {}, { defaultValue: 'Issue not found.' })
          )}
        </div>
      </div>
    )
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))}>
      <Link
        to="/issues"
        className={cm.cn(
          cm.display('inline-flex'),
          cm.alignItems('center'),
          cm.gap(1),
          cm.textSize('xs'),
          cm.fontFamily('mono'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.sp('mb', 4),
          cm.when({ on: 'hover' }).opacity(80),
        )}
        style={{ color: BRAND_COLOR }}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
          arrow_back
        </span>
        {t('issueDetail.back', {}, { defaultValue: 'Back to issues' })}
      </Link>

      <header
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius('2xl'),
          cm.sp('mb', 6),
          cm.sp('p', 6),
          cm.accentCard({ tone: 'custom' }),
        )}
        style={{
          backgroundImage:
            'linear-gradient(135deg, var(--color-severity-critical-light), var(--color-severity-info-light))',
          backgroundColor: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          ['--mol-accent' as string]: 'var(--color-severity-critical)',
        }}
      >
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.flexWrap('wrap'),
            cm.sp('mb', 3),
          )}
        >
          <SeverityPill severity={issue.level} emphasis />
          {issue.is_regression ? (
            <span
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.sp('px', 2.5),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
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
              {t('issueDetail.regression', {}, { defaultValue: 'Regression' })}
            </span>
          ) : null}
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
              rocket_launch
            </span>
            {issue.release}
          </span>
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
              cm.fontWeight('bold'),
            )}
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-primary) 10%, transparent)',
              color: BRAND_COLOR,
              border: '1px solid color-mix(in srgb, var(--color-primary) 30%, transparent)',
            }}
          >
            #{fingerprint}
          </span>
        </div>
        <h1
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('2xl'),
            cm.when({ from: 'md' }).textSize('3xl'),
            cm.fontWeight('bold'),
            cm.lineHeight('snug'),
          )}
          style={{ color: 'var(--color-text)' }}
        >
          {issue.title}
        </h1>
        <p
          className={cm.cn(cm.sp('mt', 1), cm.fontFamily('mono'), cm.textSize('sm'))}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {issue.culprit}
        </p>

        <div
          className={cm.cn(
            cm.sp('mt', 6),
            cm.display('grid'),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.gap(6),
          )}
        >
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 9 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              style={{ color: 'var(--color-severity-muted)' }}
            >
              {t('issueDetail.events', {}, { defaultValue: 'Events' })}
            </p>
            <p
              className={cm.cn(
                cm.sp('mt', 1),
                cm.fontFamily('mono'),
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
              )}
              style={{ color: 'var(--color-text)' }}
            >
              {issue.event_count.toLocaleString()}
            </p>
          </div>
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 9 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              style={{ color: 'var(--color-severity-muted)' }}
            >
              {t('issueDetail.users', {}, { defaultValue: 'Users' })}
            </p>
            <p
              className={cm.cn(
                cm.sp('mt', 1),
                cm.fontFamily('mono'),
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
              )}
              style={{ color: 'var(--color-text)' }}
            >
              {issue.user_count.toLocaleString()}
            </p>
          </div>
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 9 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              style={{ color: 'var(--color-severity-muted)' }}
            >
              {t('issueDetail.firstSeen', {}, { defaultValue: 'First seen' })}
            </p>
            <p
              className={cm.cn(cm.sp('mt', 1), cm.fontFamily('mono'), cm.textSize('sm'))}
              style={{ color: 'var(--color-text)' }}
            >
              {fmtRelative(issue.first_seen)}
            </p>
          </div>
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 9 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              style={{ color: 'var(--color-severity-muted)' }}
            >
              {t('issueDetail.lastSeen', {}, { defaultValue: 'Last seen' })}
            </p>
            <p
              className={cm.cn(cm.sp('mt', 1), cm.fontFamily('mono'), cm.textSize('sm'))}
              style={{ color: 'var(--color-text)' }}
            >
              {fmtRelative(issue.last_seen)}
            </p>
          </div>
        </div>

        <div className={cm.cn(cm.sp('mt', 5))}>
          <FrequencySparkline
            values={issue.frequency}
            width={620}
            height={48}
            color="var(--color-severity-critical)"
            spikeColor="var(--color-severity-critical)"
            mode="bar"
            className={cm.cn(cm.w('full'), cm.h('auto'))}
            ariaLabel={t('issueDetail.frequencyAria', {}, { defaultValue: 'Issue frequency' })}
          />
        </div>

        <div
          className={cm.cn(
            cm.sp('mt', 4),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.flexWrap('wrap'),
          )}
        >
          {issue.status === 'resolved' ? (
            <button
              onClick={() => void triageStatus('unresolved')}
              type="button"
              disabled={actionPending !== null || !id}
              data-action="unresolve"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.borderWidth(),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).bgColor('surface', 5),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
              style={{ borderColor: 'var(--color-border)', color: 'var(--color-text)' }}
            >
              {actionPending === 'unresolve'
                ? '…'
                : t('issueDetail.action.unresolve', {}, { defaultValue: 'Reopen' })}
            </button>
          ) : (
            <button
              onClick={() => void triageStatus('resolved')}
              type="button"
              disabled={actionPending !== null || !id}
              data-action="resolve"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.transition('opacity'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
              style={{ backgroundColor: BRAND_COLOR, color: 'var(--color-on-primary)' }}
            >
              {actionPending === 'resolve'
                ? '…'
                : t('issueDetail.action.resolve', {}, { defaultValue: 'Resolve' })}
            </button>
          )}
          <button
            onClick={() => void triageStatus(issue.status === 'ignored' ? 'unresolved' : 'ignored')}
            type="button"
            disabled={actionPending !== null || !id}
            data-action="ignore"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('md'),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.borderWidth(),
              cm.transition('colors'),
              cm.when({ on: 'hover' }).bgColor('surface', 5),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
            style={{ borderColor: 'var(--color-border)', color: 'var(--color-text)' }}
          >
            {actionPending === 'ignore'
              ? '…'
              : issue.status === 'ignored'
                ? t('issueDetail.action.unignore', {}, { defaultValue: 'Unignore' })
                : t('issueDetail.action.ignore', {}, { defaultValue: 'Ignore' })}
          </button>
          <div className={cm.cn(cm.position('relative'))}>
            <button
              onClick={() => setShowAssign((v) => !v)}
              type="button"
              data-action="assign"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.borderWidth(),
                cm.transition('colors'),
                cm.when({ on: 'hover' }).bgColor('surface', 5),
              )}
              style={{ borderColor: 'var(--color-border)', color: 'var(--color-text)' }}
            >
              {t('issueDetail.action.assign', {}, { defaultValue: 'Assign' })}
            </button>
            {showAssign ? (
              <div
                role="menu"
                className={cm.cn(
                  cm.position('absolute'),
                  cm.zIndex(20),
                  cm.sp('mt', 2),
                  cm.offset('right', 0),
                  cm.w(64),
                  cm.cornerRadius('lg'),
                  cm.shadow('xl'),
                  cm.sp('py', 1),
                )}
                style={{
                  backgroundColor: 'var(--color-background-secondary)',
                  border: '1px solid var(--color-border)',
                }}
              >
                <button
                  disabled={!id}
                  type="button"
                  onClick={() => void assignTo(null)}
                  className={cm.cn(
                    cm.display('block'),
                    cm.w('full'),
                    cm.textAlign('left'),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('xs'),
                    cm.fontFamily('mono'),
                    cm.when({ on: 'hover' }).bgColor('surface', 5),
                  )}
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {t('issueDetail.action.unassign', {}, { defaultValue: 'Unassign' })}
                </button>
                {teamReady && team.length === 0 ? (
                  <p
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.textSize('xs'),
                      cm.fontFamily('mono'),
                    )}
                    style={{ color: 'var(--color-severity-muted)' }}
                  >
                    {t('issueDetail.noTeam', {}, { defaultValue: 'No team members.' })}
                  </p>
                ) : (
                  team.map((m) => (
                    <button
                      disabled={!id}
                      type="button"
                      key={m.id}
                      onClick={() => void assignTo(m)}
                      className={cm.cn(
                        cm.display('block'),
                        cm.w('full'),
                        cm.textAlign('left'),
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.textSize('xs'),
                        cm.fontFamily('mono'),
                        cm.when({ on: 'hover' }).bgColor('surface', 5),
                      )}
                      style={{ color: 'var(--color-text)' }}
                    >
                      <span className={cm.cn(cm.fontWeight('bold'))}>{m.name}</span>
                      <span
                        className={cm.cn(cm.sp('ml', 2))}
                        style={{ color: 'var(--color-severity-muted)' }}
                      >
                        {m.email}
                      </span>
                    </button>
                  ))
                )}
              </div>
            ) : null}
          </div>
          <span
            data-status={issue.status}
            className={cm.cn(
              cm.sp('ml', 2),
              cm.sp('px', 2),
              cm.sp('py', 0.5),
              cm.cornerRadius('md'),
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            style={{
              backgroundColor:
                issue.status === 'resolved'
                  ? 'var(--color-severity-resolved-light)'
                  : issue.status === 'ignored'
                    ? 'color-mix(in srgb, var(--color-severity-muted) 18%, transparent)'
                    : 'var(--color-severity-critical-light)',
              color:
                issue.status === 'resolved'
                  ? 'var(--color-severity-resolved)'
                  : issue.status === 'ignored'
                    ? 'var(--color-text-secondary)'
                    : 'var(--color-severity-critical)',
            }}
          >
            {issue.status}
          </span>
          <span
            className={cm.cn(cm.sp('ml', 'auto'), cm.textSize('xs'))}
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {issue.assignee
              ? t(
                  'issueDetail.assignedTo',
                  { name: issue.assignee },
                  { defaultValue: 'Assigned to {{name}}' },
                )
              : t('status.unassigned', {}, { defaultValue: 'Unassigned' })}
          </span>
        </div>
        {actionError ? (
          <p
            role="alert"
            className={cm.cn(cm.sp('mt', 2), cm.fontFamily('mono'), cm.textSize('xs'))}
            style={{ color: 'var(--color-severity-critical)' }}
          >
            {actionError}
          </p>
        ) : null}
      </header>

      {loading ? (
        <p
          className={cm.cn(cm.sp('py', 4), cm.textSize('sm'))}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : null}

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
          cm.gap(6),
        )}
      >
        <aside className={cm.cn(cm.when({ from: 'lg' }).columnSpan(4))}>
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mb', 3),
            )}
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {t('issueDetail.recentEvents', {}, { defaultValue: '// recent events' })}
          </p>
          <ul className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
            {issue.recent_events.map((evt) => {
              const active = evt.id === selectedEventId
              return (
                <li key={evt.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedEventId(evt.id)}
                    className={cm.cn(
                      cm.w('full'),
                      cm.textAlign('left'),
                      cm.cornerRadius('xl'),
                      cm.sp('p', 3),
                      cm.transition('colors'),
                    )}
                    style={{
                      backgroundColor: active
                        ? 'color-mix(in srgb, var(--color-primary) 10%, transparent)'
                        : 'var(--color-surface-container-low)',
                      border: `1px solid ${active ? 'color-mix(in srgb, var(--color-primary) 40%, transparent)' : 'var(--color-border)'}`,
                    }}
                  >
                    <div
                      className={cm.cn(
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('between'),
                        cm.gap(2),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 11 }),
                          cm.fontWeight('bold'),
                        )}
                        style={{ color: active ? BRAND_COLOR : 'var(--color-text)' }}
                      >
                        {fmtRelative(evt.timestamp)}
                      </span>
                      <span
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('medium'),
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('default'),
                        )}
                        style={{
                          backgroundColor: 'var(--color-surface-overlay)',
                          color: 'var(--color-text-secondary)',
                        }}
                      >
                        {evt.environment}
                      </span>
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
                      {evt.user.email}
                    </p>
                  </button>
                </li>
              )
            })}
          </ul>
        </aside>

        <main
          className={cm.cn(cm.when({ from: 'lg' }).columnSpan(8), cm.spaceBetween(6, 'vertical'))}
        >
          <StackTraceBlock
            frames={issue.frames}
            exceptionType={issue.exception_type}
            exceptionValue={issue.exception_value}
          />

          {selectedEvent ? (
            <div
              className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 5))}
              style={{
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
              }}
            >
              <p
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.sp('mb', 3),
                )}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {t('issueDetail.metadata', {}, { defaultValue: '// event metadata' })}
              </p>
              <dl
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(1),
                  cm.when({ from: 'md' }).gridColumns(2),
                  cm.columnGap(6),
                  cm.rowGap(3),
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                )}
              >
                <div>
                  <dt
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={{ color: 'var(--color-severity-muted)' }}
                  >
                    {t('issueDetail.eventId', {}, { defaultValue: 'Event ID' })}
                  </dt>
                  <dd style={{ color: 'var(--color-text-code)' }}>{selectedEvent.id}</dd>
                </div>
                <div>
                  <dt
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={{ color: 'var(--color-severity-muted)' }}
                  >
                    {t('issueDetail.timestamp', {}, { defaultValue: 'Timestamp' })}
                  </dt>
                  <dd style={{ color: 'var(--color-text)' }}>
                    {new Date(selectedEvent.timestamp).toISOString()}
                  </dd>
                </div>
                <div>
                  <dt
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={{ color: 'var(--color-severity-muted)' }}
                  >
                    {t('issueDetail.userEmail', {}, { defaultValue: 'User' })}
                  </dt>
                  <dd style={{ color: 'var(--color-text)' }}>{selectedEvent.user.email}</dd>
                </div>
                <div>
                  <dt
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={{ color: 'var(--color-severity-muted)' }}
                  >
                    {t('issueDetail.userAgent', {}, { defaultValue: 'User agent' })}
                  </dt>
                  <dd style={{ color: 'var(--color-text-secondary)' }}>
                    {selectedEvent.user_agent}
                  </dd>
                </div>
              </dl>
            </div>
          ) : null}
        </main>
      </div>
    </div>
  )
}
