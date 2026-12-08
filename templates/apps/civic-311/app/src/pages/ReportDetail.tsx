import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import MiniMap from '../components/MiniMap.js'
import SideNavBar from '../components/SideNavBar.js'
import { PageHeader, StatusBadge } from '../components/StatusBadge.js'
import {
  categoryIcon,
  formatDateTime,
  timeAgo,
  useCategoryLabel,
  useStatusLabel,
} from '../lib/issues.js'

interface TimelineEvent {
  id: string
  kind: 'status_change' | 'note' | 'comment'
  actor_id: string
  actor_name?: string
  text: string | null
  from_status: string | null
  to_status: string | null
  created_at: string
}

interface IssueDetail {
  id: string
  reporter_id: string
  reporter_name: string
  category: string
  description: string
  status: string
  photo_url: string | null
  x: number
  y: number
  derived_address: string
  official_note: string | null
  created_at: string
  updated_at: string
  resolved_at: string | null
  confirmation_count: number
  confirmed_by_me: boolean
  is_mine: boolean
  is_staff?: boolean
  events: TimelineEvent[]
}

/** Client mirror of the API's one-way status ladder. */
const NEXT_STATUSES: Record<string, string[]> = {
  submitted: ['acknowledged', 'dismissed'],
  acknowledged: ['in_review', 'dismissed'],
  in_review: ['resolved', 'dismissed'],
  resolved: [],
  dismissed: [],
}

/**
 * ReportDetail — the status timeline (submitted → acknowledged → in_review
 * → resolved/dismissed), the official response note, citizen comments, and
 * the "me too" confirm button for other residents' reports.
 */
export function ReportDetailPage() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const categoryLabel = useCategoryLabel()
  const statusLabel = useStatusLabel()

  const [issue, setIssue] = useState<IssueDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [comment, setComment] = useState('')
  const [commenting, setCommenting] = useState(false)
  const [commentError, setCommentError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [staffStatus, setStaffStatus] = useState('')
  const [staffNote, setStaffNote] = useState('')
  const [staffBusy, setStaffBusy] = useState(false)

  const fetchIssue = useCallback(async () => {
    if (!id) return
    try {
      setLoading(true)
      setLoadError(null)
      const res = await http.get<IssueDetail>(`/api/issues/${id}`)
      const o = res as { data?: IssueDetail }
      const row = (o?.data ?? res) as IssueDetail
      if (!row || typeof row.id !== 'string') {
        setIssue(null)
        setLoadError(t('reportDetail.notFound', {}, { defaultValue: 'Report not found' }))
        return
      }
      setIssue(row)
    } catch (err) {
      logError(err instanceof Error ? err : new Error(String(err)))
      setIssue(null)
      setLoadError(
        err instanceof Error && err.message
          ? err.message
          : t('reportDetail.loadError', {}, { defaultValue: 'Failed to load report.' }),
      )
    } finally {
      setLoading(false)
    }
  }, [http, id, t])

  useEffect(() => {
    void fetchIssue()
  }, [fetchIssue])

  async function handleConfirm() {
    if (!id || confirming) return
    setConfirming(true)
    setCommentError(null)
    try {
      await http.post(`/api/issues/${id}/confirmations`, {})
      // Domain event: a resident corroborated a neighbor's report.
      void track({ name: 'issue.confirmed', properties: { issue_id: id } })
      await fetchIssue()
    } catch (err) {
      logError(err instanceof Error ? err : new Error(String(err)))
      setCommentError(
        err instanceof Error && err.message
          ? err.message
          : t('reportDetail.confirmError', {}, { defaultValue: 'Could not confirm this report.' }),
      )
    } finally {
      setConfirming(false)
    }
  }

  async function handleStaffApply() {
    if (!id || staffBusy) return
    setStaffBusy(true)
    setCommentError(null)
    try {
      const patch: Record<string, unknown> = {}
      if (staffStatus) patch.status = staffStatus
      if (staffNote.trim()) patch.official_note = staffNote.trim()
      await http.patch(`/api/issues/${id}`, patch)
      setStaffStatus('')
      setStaffNote('')
      // Domain event: city staff moved the workflow forward.
      if (patch.status) {
        void track({
          name: 'issue.status_changed',
          properties: { issue_id: id, status: patch.status },
        })
      }
      await fetchIssue()
    } catch (err) {
      logError(err instanceof Error ? err : new Error(String(err)))
      setCommentError(
        err instanceof Error && err.message
          ? err.message
          : t('reportDetail.staffError', {}, { defaultValue: 'Could not update the report.' }),
      )
    } finally {
      setStaffBusy(false)
    }
  }

  async function handleComment(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!comment.trim() || !id || commenting) return
    setCommenting(true)
    setCommentError(null)
    try {
      await http.post(`/api/issues/${id}/comments`, { body: comment.trim() })
      setComment('')
      // Domain event: a neighbor joined the conversation.
      void track({ name: 'issue.commented', properties: { issue_id: id } })
      await fetchIssue()
    } catch (err) {
      logError(err instanceof Error ? err : new Error(String(err)))
      setCommentError(
        err instanceof Error && err.message
          ? err.message
          : t('reportDetail.commentError', {}, { defaultValue: 'Failed to post comment.' }),
      )
    } finally {
      setCommenting(false)
    }
  }

  if (loading) {
    return (
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.minH('screen'),
          cm.bgColor('surface'),
          cm.textColor('on-surface'),
        )}
      >
        <div
          className={cm.cn(
            cm.w(8),
            cm.h(8),
            cm.roundedFull,
            cm.animation('spin'),
            cm.borderWidth(4),
            cm.borderColor('primary'),
            cm.borderColor('transparent', 'top'),
          )}
        />
      </div>
    )
  }

  if (loadError || !issue) {
    return (
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.minH('screen'),
          cm.bgColor('surface'),
          cm.textColor('on-surface'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 4 }),
            cm.sp('p', 8),
            cm.maxW('md'),
            cm.textCenter,
          )}
          role="alert"
        >
          <h1 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
            {t('reportDetail.errorTitle', {}, { defaultValue: 'Something went wrong' })}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {loadError ?? t('reportDetail.notFound', {}, { defaultValue: 'Report not found' })}
          </p>
          <Link
            to="/explore"
            className={cm.cn(
              cm.sp('px', 4),
              cm.cornerRadius('lg'),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).opacity(90),
            )}
          >
            {t('reportDetail.backToExplore', {}, { defaultValue: 'Back to Explore' })}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className={cm.cn(cm.surface, cm.textColor('on-surface'))}>
      <SideNavBar>
        <main className={cm.cn(cm.minH('screen'))}>
          <div
            className={cm.cn(
              cm.mxAuto,
              cm.maxW('5xl'),
              cm.sp('px', 6),
              cm.sp('py', 8),
              cm.stack(8),
            )}
          >
            <PageHeader
              molId="report-detail-title"
              title={`${categoryLabel(issue.category)} · ${issue.derived_address}`}
              subtitle={t(
                'reportDetail.subtitle',
                {
                  reporter: issue.reporter_name || 'A resident',
                  when: timeAgo(issue.created_at, t),
                },
                { defaultValue: 'Reported by {{reporter}} {{when}}' },
              )}
            />

            {commentError && (
              <div
                role="status"
                data-mol-id="report-detail-action-error"
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.cornerRadius('lg'),
                  cm.bgColor('error-container'),
                  cm.textColor('on-error-container'),
                )}
              >
                <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>{commentError}</p>
              </div>
            )}

            <div className={cm.flex({ align: 'start', gap: 8 })}>
              {/* Left column: overview + SLA + dispatch feed + community notes */}
              <div className={cm.cn(cm.flex1, cm.minW(0), cm.stack(6))}>
                {/* Incident Report Overview (design h2) */}
                <section
                  data-mol-id="report-detail-summary"
                  className={cm.cn(
                    cm.stack(3),
                    cm.sp('p', 5),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                  )}
                >
                  <h2 className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'))}>
                    {t('reportDetail.overview', {}, { defaultValue: 'Incident Report Overview' })}
                  </h2>
                  <div className={cm.flex({ align: 'center', gap: 3, wrap: 'wrap' })}>
                    <span
                      className="material-symbols-outlined"
                      style={{ color: `var(--color-cat-${issue.category})` }}
                      aria-hidden
                    >
                      {categoryIcon(issue.category)}
                    </span>
                    <StatusBadge status={issue.status} />
                    <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(
                        'reportDetail.confirmations',
                        { count: issue.confirmation_count },
                        { defaultValue: '{{count}} neighbors confirmed this' },
                      )}
                    </span>
                  </div>
                  <p className={cm.cn(cm.textSize('sm'), cm.lineHeight('relaxed'))}>
                    {issue.description}
                  </p>
                  {/* Visual Evidence & Verification (design h3) */}
                  <div className={cm.stack(2)}>
                    <h3 className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                      {t(
                        'reportDetail.visualEvidence',
                        {},
                        { defaultValue: 'Visual Evidence & Verification' },
                      )}
                    </h3>
                    {issue.photo_url ? (
                      <img
                        src={issue.photo_url}
                        alt={t(
                          'reportDetail.photoAlt',
                          { category: categoryLabel(issue.category) },
                          { defaultValue: 'Photo of the reported {{category}}' },
                        )}
                        data-mol-id="report-detail-photo"
                        className={cm.cn(
                          cm.maxW('sm'),
                          cm.cornerRadius('lg'),
                          cm.borderWidth(),
                          cm.borderColor('outline-variant', undefined, 50),
                        )}
                      />
                    ) : (
                      <p
                        data-mol-id="report-detail-no-photo"
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 2 }),
                          cm.sp('p', 3),
                          cm.textSize('xs'),
                          cm.cornerRadius('lg'),
                          cm.borderWidth(),
                          cm.borderStyle('dashed'),
                          cm.borderColor('outline-variant'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                          aria-hidden
                        >
                          add_a_photo
                        </span>
                        {t(
                          'reportDetail.noPhoto',
                          {},
                          {
                            defaultValue:
                              'No photo attached — verification relies on neighbor confirmations.',
                          },
                        )}
                      </p>
                    )}
                  </div>
                </section>

                {/* Public Works SLA Progression (design h2) */}
                <section
                  data-mol-id="report-sla-progression"
                  className={cm.cn(
                    cm.stack(3),
                    cm.sp('p', 5),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                  )}
                >
                  <h2 className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'))}>
                    {t(
                      'reportDetail.slaProgression',
                      {},
                      { defaultValue: 'Public Works SLA Progression' },
                    )}
                  </h2>
                  <div
                    className={cm.cn(
                      cm.position('relative'),
                      cm.display('flex'),
                      cm.alignItems('start'),
                      cm.justifyContent('between'),
                      cm.sp('pt', 1),
                    )}
                  >
                    {(
                      [
                        ['submitted', 'Submitted'],
                        ['acknowledged', 'Acknowledged'],
                        ['in_review', 'In review'],
                        ['resolved', 'Resolved'],
                      ] as const
                    ).map(([st, label], idx) => {
                      const order = ['submitted', 'acknowledged', 'in_review', 'resolved']
                      const currentIdx = order.indexOf(issue.status)
                      const done = currentIdx > idx && issue.status !== 'dismissed'
                      const active = issue.status === st
                      return (
                        <div
                          key={st}
                          className={cm.cn(
                            cm.flex({ direction: 'col', align: 'center', gap: 1 }),
                            cm.flexFactor(1),
                          )}
                        >
                          <span
                            className={cnSlaDot(cm, done, active)}
                            style={
                              active
                                ? { background: 'var(--color-status-in-review)' }
                                : done
                                  ? { background: 'var(--color-status-resolved)' }
                                  : undefined
                            }
                          >
                            {done ? '✓' : idx + 1}
                          </span>
                          <span
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.textCenter,
                              active ? cm.fontWeight('bold') : '',
                              active
                                ? cm.textColor({ var: '--color-status-in-review' })
                                : cm.textColor('on-surface-variant'),
                            )}
                          >
                            {t(`reportDetail.sla.${st}`, {}, { defaultValue: label })}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                  {issue.status === 'dismissed' && (
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(
                        'reportDetail.dismissedNote',
                        {},
                        {
                          defaultValue:
                            'This report was dismissed from the workflow — see the official response below.',
                        },
                      )}
                    </p>
                  )}
                </section>

                {/* Official response note — rendered above the timeline so the
                  city's answer is the first thing the reporter reads. */}
                {issue.official_note && (
                  <section
                    data-mol-id="report-official-note"
                    className={cm.cn(
                      cm.stack(2),
                      cm.sp('p', 5),
                      cm.accentCard({ tone: 'primary' }),
                      cm.cornerRadius('xl'),
                      cm.bgColor({ var: '--color-internal-note' }),
                    )}
                  >
                    <h2 className={cm.accentCardLabel({ tone: 'primary' })}>
                      {t('reportDetail.officialNote', {}, { defaultValue: 'Official response' })}
                    </h2>
                    <p className={cm.cn(cm.textSize('sm'), cm.lineHeight('relaxed'))}>
                      {issue.official_note}
                    </p>
                  </section>
                )}

                {/* City-staff workflow panel — only rendered when the API says
                  the caller is staff (role/env allow-list). */}
                {issue.is_staff && (
                  <section
                    data-mol-id="report-staff-panel"
                    className={cm.cn(
                      cm.stack(3),
                      cm.sp('p', 5),
                      cm.cornerRadius('xl'),
                      cm.borderWidth(),
                      cm.borderColor('primary', undefined, 40),
                      cm.bgColor('surface-container-lowest'),
                    )}
                  >
                    <h2
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('primary'),
                      )}
                    >
                      {t('reportDetail.staffPanel', {}, { defaultValue: 'City staff actions' })}
                    </h2>
                    <div className={cm.flex({ align: 'center', gap: 3 })}>
                      <label
                        htmlFor="report-staff-status"
                        className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}
                      >
                        {t('reportDetail.moveStatus', {}, { defaultValue: 'Move status to' })}
                      </label>
                      <select
                        id="report-staff-status"
                        data-mol-id="report-staff-status"
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.textSize('sm'),
                          cm.cornerRadius('lg'),
                          cm.borderWidth(),
                          cm.borderColor('outline-variant'),
                          cm.bgColor('surface-container-lowest'),
                        )}
                        value={staffStatus}
                        onChange={(e) => setStaffStatus(e.target.value)}
                      >
                        <option value="">
                          {t('reportDetail.noChange', {}, { defaultValue: '(no change)' })}
                        </option>
                        {(NEXT_STATUSES[issue.status] ?? []).map((st) => (
                          <option key={st} value={st}>
                            {st.replace('_', ' ')}
                          </option>
                        ))}
                      </select>
                    </div>
                    <textarea
                      data-mol-id="report-staff-note"
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.w('full'),
                        cm.minH({ px: 64 }),
                        cm.cornerRadius('lg'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.bgColor('surface-container-lowest'),
                        cm.when({ on: 'focus' }).outline('none'),
                        cm.when({ on: 'focus' }).ring(2),
                        cm.when({ on: 'focus' }).ringColor('primary'),
                      )}
                      maxLength={2000}
                      value={staffNote}
                      onChange={(e) => setStaffNote(e.target.value)}
                      placeholder={t(
                        'reportDetail.staffNotePlaceholder',
                        {},
                        { defaultValue: 'Official response note (shown to the reporter)…' },
                      )}
                    />
                    <button
                      type="button"
                      data-mol-id="report-staff-apply"
                      onClick={() => void handleStaffApply()}
                      disabled={staffBusy || (!staffStatus && !staffNote.trim()) || !id}
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.alignSelf('start'),
                        cm.cornerRadius('lg'),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.when({ on: 'hover' }).opacity(90),
                        cm.when({ on: 'disabled' }).opacity(50),
                      )}
                    >
                      {staffBusy
                        ? t('common.submittingEllipsis', {}, { defaultValue: 'Submitting…' })
                        : t('reportDetail.applyUpdate', {}, { defaultValue: 'Apply update' })}
                    </button>
                  </section>
                )}

                {/* Field Dispatch & Telemetry Feed (design h2) — the audit-grade
                  event stream plus the dispatch card for the assigned crew. */}
                <section data-mol-id="report-timeline" className={cm.stack(3)}>
                  <h2 className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'))}>
                    {t(
                      'reportDetail.timeline',
                      {},
                      { defaultValue: 'Field Dispatch & Telemetry Feed' },
                    )}
                  </h2>
                  {/* Dispatch card (design: Assigned Crew) — the crew unit is
                    presentational flavor derived from the category, matching
                    the municipal fleet naming of the Stitch design. */}
                  <div
                    data-mol-id="report-dispatch-card"
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between', gap: 3, wrap: 'wrap' }),
                      cm.sp('p', 4),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.bgColor('surface-container-lowest'),
                    )}
                  >
                    <div>
                      <h3 className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                        {t(
                          'reportDetail.assignedCrew',
                          { crew: crewForCategory(issue.category) },
                          { defaultValue: 'Assigned Crew: {{crew}}' },
                        )}
                      </h3>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {t(
                          'reportDetail.dispatchNote',
                          {},
                          {
                            defaultValue:
                              'Crew assignment is set by DPW dispatch when the report is acknowledged.',
                          },
                        )}
                      </p>
                    </div>
                    <span className={cnDispatchChip(cm)}>
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                        aria-hidden
                      >
                        engineering
                      </span>
                      {issue.status === 'submitted'
                        ? t(
                            'reportDetail.awaitingDispatch',
                            {},
                            { defaultValue: 'Awaiting dispatch' },
                          )
                        : t('reportDetail.dispatchActive', {}, { defaultValue: 'Dispatch active' })}
                    </span>
                  </div>
                  <ol className={cm.stack(0)}>
                    {(issue.events ?? []).map((e) => (
                      <li
                        key={e.id}
                        data-mol-id="report-timeline-item"
                        data-kind={e.kind}
                        className={cm.cn(
                          cm.flex({ align: 'start', gap: 3 }),
                          cm.position('relative'),
                          cm.borderWidth(2, 'left'),
                          cm.borderColor('outline-variant'),
                          cm.sp('pl', 4),
                          cm.sp('pb', 4),
                          cm.when({ last: true }).sp('pb', 0),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.position('absolute'),
                            cm.offset('left', { px: -9 }),
                            cm.offset('top', 1),
                            cm.w(4),
                            cm.h(4),
                            cm.cornerRadius('full'),
                            cm.borderWidth(2),
                            cm.borderColor('surface'),
                            e.kind === 'status_change'
                              ? cm.bgColor({ var: '--mol-color-primary' })
                              : e.kind === 'note'
                                ? cm.bgColor({ var: '--color-status-in-review' })
                                : cm.bgColor('surface-variant'),
                          )}
                          aria-hidden
                        />
                        <div className={cm.stack(1)}>
                          {e.kind === 'status_change' ? (
                            <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                              {e.from_status
                                ? t(
                                    'reportDetail.movedFrom',
                                    {
                                      from: statusLabel(e.from_status),
                                      to: statusLabel(e.to_status ?? ''),
                                    },
                                    { defaultValue: 'Status: {{from}} → {{to}}' },
                                  )
                                : t(
                                    'reportDetail.submitted',
                                    {},
                                    { defaultValue: 'Report submitted' },
                                  )}
                            </span>
                          ) : e.kind === 'note' ? (
                            <span
                              className={cm.cn(
                                cm.textSize('sm'),
                                cm.fontWeight('medium'),
                                cm.textColor('primary'),
                              )}
                            >
                              {t(
                                'reportDetail.noteByCity',
                                {},
                                { defaultValue: 'City response note' },
                              )}
                            </span>
                          ) : (
                            <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                              {t(
                                'reportDetail.commentBy',
                                { actor: e.actor_name || 'A neighbor' },
                                { defaultValue: 'Comment from {{actor}}' },
                              )}
                            </span>
                          )}
                          {e.text && (
                            <p
                              className={cm.cn(
                                cm.textSize('sm'),
                                cm.textColor('on-surface-variant'),
                                cm.lineHeight('relaxed'),
                              )}
                            >
                              {e.text}
                            </p>
                          )}
                          <span
                            className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                          >
                            {formatDateTime(e.created_at)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>

                {/* Community Verification & Notes (design h2) — neighbor
                  comments + the citizen confirmation composer. */}
                <section data-mol-id="report-community" className={cm.stack(3)}>
                  <h2 className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'))}>
                    {t(
                      'reportDetail.community',
                      {},
                      { defaultValue: 'Community Verification & Notes' },
                    )}
                  </h2>
                  {/* Citizen Confirmation (design h3) — the "me too" action moved
                    out of the header into its own verification card. */}
                  <div
                    data-mol-id="report-citizen-confirmation"
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between', gap: 3, wrap: 'wrap' }),
                      cm.sp('p', 4),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.bgColor('surface-container-low'),
                    )}
                  >
                    <div>
                      <h3 className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                        {t(
                          'reportDetail.citizenConfirmation',
                          {},
                          { defaultValue: 'Citizen Confirmation' },
                        )}
                      </h3>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {t(
                          'reportDetail.citizenConfirmationNote',
                          { count: issue.confirmation_count },
                          {
                            defaultValue:
                              '{{count}} neighbors have verified they see this issue too.',
                          },
                        )}
                      </p>
                    </div>
                    {issue.is_mine ? (
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t('reportDetail.ownReport', {}, { defaultValue: 'Your report' })}
                      </span>
                    ) : issue.confirmed_by_me ? (
                      <span
                        data-mol-id="report-confirmed"
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.cornerRadius('lg'),
                          cm.sp('py', 2),
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.flexShrink(0),
                          cm.bgColor('primary-container', 40),
                          cm.textColor('primary'),
                        )}
                      >
                        {t('reportDetail.confirmed', {}, { defaultValue: 'You confirmed this' })}
                      </span>
                    ) : (
                      <button
                        type="button"
                        data-mol-id="report-confirm"
                        onClick={handleConfirm}
                        disabled={confirming || !id}
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.cornerRadius('lg'),
                          cm.sp('py', 2),
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.flexShrink(0),
                          cm.bgColor('primary'),
                          cm.textColor('on-primary'),
                          cm.when({ on: 'hover' }).opacity(90),
                          cm.when({ on: 'disabled' }).opacity(50),
                        )}
                      >
                        {confirming
                          ? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })
                          : t('reportDetail.confirm', {}, { defaultValue: 'Me too — confirm' })}
                      </button>
                    )}
                  </div>
                  {/* Comment composer */}
                  <form
                    data-mol-id="report-comment-form"
                    className={cm.stack(2)}
                    onSubmit={handleComment}
                  >
                    <label
                      htmlFor="report-comment"
                      className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}
                    >
                      {t('reportDetail.addComment', {}, { defaultValue: 'Add a comment' })}
                    </label>
                    <textarea
                      id="report-comment"
                      data-mol-id="report-comment"
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.w('full'),
                        cm.minH({ px: 80 }),
                        cm.cornerRadius('lg'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.bgColor('surface-container-lowest'),
                        cm.when({ on: 'focus' }).outline('none'),
                        cm.when({ on: 'focus' }).ring(2),
                        cm.when({ on: 'focus' }).ringColor('primary'),
                      )}
                      maxLength={2000}
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder={t(
                        'reportDetail.commentPlaceholder',
                        {},
                        { defaultValue: 'Anything neighbors or the crew should know…' },
                      )}
                    />
                    <button
                      type="submit"
                      data-mol-id="report-comment-submit"
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.alignSelf('start'),
                        cm.cornerRadius('lg'),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.when({ on: 'hover' }).opacity(90),
                        cm.when({ on: 'disabled' }).opacity(50),
                      )}
                      disabled={commenting || !comment.trim() || !id}
                    >
                      {commenting
                        ? t('common.submittingEllipsis', {}, { defaultValue: 'Submitting…' })
                        : t('reportDetail.postComment', {}, { defaultValue: 'Post comment' })}
                    </button>
                  </form>
                </section>
              </div>

              {/* Right column: GIS cadastre map + facts + transparency */}
              <aside
                className={cm.cn(
                  cm.w('[260px]'),
                  cm.display('hidden'),
                  cm.when({ from: 'lg' }).display('block'),
                  cm.flexShrink(0),
                  cm.stack(5),
                )}
              >
                <div data-mol-id="report-detail-map" className={cm.stack(2)}>
                  {/* Live Municipal GIS Cadastre (design h3) */}
                  <h3 className={cnCadastreTitle(cm)}>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 16 }),
                        cm.textColor('primary'),
                      )}
                      aria-hidden
                    >
                      layers
                    </span>
                    {t(
                      'reportDetail.gisCadastre',
                      {},
                      { defaultValue: 'Live Municipal GIS Cadastre' },
                    )}
                  </h3>
                  <MiniMap
                    data-mol-id="report-map"
                    pins={[
                      {
                        id: issue.id,
                        x: issue.x,
                        y: issue.y,
                        color: `var(--color-cat-${issue.category})`,
                      },
                    ]}
                    activePin={{ x: issue.x, y: issue.y }}
                  />
                  <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                    {issue.derived_address}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'reportDetail.gridRef',
                      { x: issue.x, y: issue.y },
                      { defaultValue: 'grid {{x}}, {{y}} · EPSG:2272' },
                    )}
                  </span>
                </div>
                <dl
                  data-mol-id="report-detail-facts"
                  className={cm.cn(
                    cm.stack(2),
                    cm.sp('p', 4),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-low'),
                    cm.textSize('sm'),
                  )}
                >
                  <div className={cm.flex({ justify: 'between' })}>
                    <dt className={cm.textColor('on-surface-variant')}>
                      {t('reportDetail.reported', {}, { defaultValue: 'Reported' })}
                    </dt>
                    <dd>{formatDateTime(issue.created_at)}</dd>
                  </div>
                  {issue.resolved_at && (
                    <div className={cm.flex({ justify: 'between' })}>
                      <dt className={cm.textColor('on-surface-variant')}>
                        {t('reportDetail.closed', {}, { defaultValue: 'Closed' })}
                      </dt>
                      <dd>{formatDateTime(issue.resolved_at)}</dd>
                    </div>
                  )}
                  <div className={cm.flex({ justify: 'between' })}>
                    <dt className={cm.textColor('on-surface-variant')}>
                      {t('reportDetail.updated', {}, { defaultValue: 'Last activity' })}
                    </dt>
                    <dd>{timeAgo(issue.updated_at, t)}</dd>
                  </div>
                </dl>
                {/* Charter § 4-112 Transparency (design h3) — the public-record
                  statement for this docket. */}
                <div
                  data-mol-id="report-charter-transparency"
                  className={cm.cn(
                    cm.stack(2),
                    cm.sp('p', 4),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.bgColor('surface-container-lowest'),
                  )}
                >
                  <h3
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 1 }),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden>
                      account_balance
                    </span>
                    {t(
                      'reportDetail.charter',
                      {},
                      { defaultValue: 'Charter § 4-112 Transparency' },
                    )}
                  </h3>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'reportDetail.charterNote',
                      {},
                      {
                        defaultValue:
                          'This docket is a public record. Status transitions, dispatch telemetry, and the resolution photo are retained in the open municipal ledger.',
                      },
                    )}
                  </p>
                </div>
              </aside>
            </div>
          </div>
        </main>
      </SideNavBar>
    </div>
  )
}

export default ReportDetailPage

/* ── dispatch-flavor helpers (design: municipal fleet naming) ── */

/** Presentational crew unit per category, matching the Stitch design's
 * fleet naming ("Asphalt Unit #14" for potholes, etc.). */
function crewForCategory(category: string): string {
  switch (category) {
    case 'pothole':
      return 'Asphalt Unit #14'
    case 'streetlight':
      return 'Electrical Unit #7'
    case 'tree':
      return 'Forestry Unit #5'
    case 'trash':
      return 'Sanitation Unit #9'
    case 'graffiti':
      return 'Abatement Unit #3'
    case 'parking':
      return 'Enforcement Unit #2'
    default:
      return 'Municipal Field Unit #1'
  }
}

const cnSlaDot = (cm: ReturnType<typeof getClassMap>, done: boolean, active: boolean): string =>
  cm.cn(
    cm.flex({ align: 'center', justify: 'center' }),
    cm.h(7),
    cm.w(7),
    cm.cornerRadius('full'),
    cm.textSize('xs'),
    cm.fontWeight('bold'),
    done
      ? cm.textColor('white')
      : active
        ? cm.cn(
            cm.textColor('white'),
            cm.ring(4),
            cm.ringColor({ var: '--color-status-in-review' }, 20),
          )
        : cm.cn(cm.bgColor('surface-variant'), cm.textColor('on-surface-variant')),
  )

const cnDispatchChip = (cm: ReturnType<typeof getClassMap>): string =>
  cm.cn(
    cm.flex({ align: 'center', gap: 1 }),
    cm.sp('px', 3),
    cm.sp('py', 2),
    cm.textSize('xs'),
    cm.fontWeight('semibold'),
    cm.flexShrink(0),
    cm.cornerRadius('full'),
    cm.bgColor('surface-container'),
    cm.textColor('on-surface-variant'),
  )

const cnCadastreTitle = (cm: ReturnType<typeof getClassMap>): string =>
  cm.cn(
    cm.flex({ align: 'center', gap: 1 }),
    cm.textSize('xs'),
    cm.fontWeight('bold'),
    cm.textTransform('uppercase'),
    cm.letterSpacing('wide'),
  )
