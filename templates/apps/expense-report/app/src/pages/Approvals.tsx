import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ApprovalBadge } from '../components/ApprovalBadge.js'
import { ListSkeleton } from '../components/ListSkeleton.js'
import { StatusKpiCard } from '../components/StatusKpiCard.js'

interface ApprovalQueueItem {
  id: string
  title: string
  submitter_name: string
  submitter_role: string
  total_amount_cents: number
  submitted_at: string
  policy_violation: string | null
  expense_count: number
}

const FALLBACK: ApprovalQueueItem[] = [
  {
    id: 'r-2401',
    title: 'Berlin sales offsite',
    submitter_name: 'Maya Okafor',
    submitter_role: 'Account Executive',
    total_amount_cents: 234_550,
    submitted_at: '2026-04-21T09:14:00Z',
    policy_violation: 'Daily meal cap exceeded by $24.30',
    expense_count: 5,
  },
  {
    id: 'r-2400',
    title: 'Vendor lunch — Stripe',
    submitter_name: 'Henry Liang',
    submitter_role: 'Product Manager',
    total_amount_cents: 18_650,
    submitted_at: '2026-04-20T19:48:00Z',
    policy_violation: null,
    expense_count: 1,
  },
  {
    id: 'r-2398',
    title: 'NYC product summit',
    submitter_name: 'Avery Cole',
    submitter_role: 'Engineering Manager',
    total_amount_cents: 412_000,
    submitted_at: '2026-04-15T13:26:00Z',
    policy_violation: null,
    expense_count: 12,
  },
  {
    id: 'r-2395',
    title: 'Annual SaaS renewals',
    submitter_name: 'Jordan Reyes',
    submitter_role: 'Operations',
    total_amount_cents: 67_400,
    submitted_at: '2026-04-08T10:48:00Z',
    policy_violation: 'Receipt missing for $42.50 line item',
    expense_count: 3,
  },
]

const formatUsd = (cents: number): string =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(cents / 100)

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

export function Approvals() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [pending, setPending] = useState<ApprovalQueueItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get<ApprovalQueueItem[]>('/api/approvals/pending')
      .then((response) => {
        if (cancelled) return
        const data = response?.data
        // Accept an empty queue too — a cleared queue must show the empty
        // state, not the curated fallback rows.
        setPending(Array.isArray(data) ? data : FALLBACK)
        setError(null)
      })
      .catch(() => {
        if (cancelled) return
        setPending(FALLBACK)
        setError('queue')
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const queue = pending ?? []
  const totalPendingCents = queue.reduce((sum, item) => sum + item.total_amount_cents, 0)
  const flaggedCount = queue.filter((p) => p.policy_violation !== null).length

  async function handleApprove(id: string): Promise<void> {
    setBusyId(id)
    setError(null)
    try {
      await http.post(`/api/approvals/${encodeURIComponent(id)}/approve`, {})
      // Domain analytics: a manager decision.
      void track({
        name: 'report.approved',
        properties: {
          report_id: id,
          amount_cents: queue.find((r) => r.id === id)?.total_amount_cents,
        },
      })
      setPending((prev) => (prev ?? []).filter((item) => item.id !== id))
    } catch (err) {
      console.warn('Approve failed', err)
      setError('approve')
    } finally {
      setBusyId(null)
    }
  }

  const [rejectingId, setRejectingId] = useState<string | null>(null)
  const [rejectReason, setRejectReason] = useState('')

  function beginReject(id: string): void {
    setRejectingId(id)
    setRejectReason('')
  }

  function cancelReject(): void {
    setRejectingId(null)
    setRejectReason('')
  }

  async function handleReject(id: string): Promise<void> {
    const trimmed = rejectReason.trim()
    if (!trimmed) return
    setBusyId(id)
    setError(null)
    try {
      await http.post(`/api/approvals/${encodeURIComponent(id)}/reject`, {
        reason: trimmed,
      })
      // Domain analytics: a manager decision (with the reason, no PII).
      void track({
        name: 'report.rejected',
        properties: { report_id: id },
      })
      setPending((prev) => (prev ?? []).filter((item) => item.id !== id))
      cancelReject()
    } catch (err) {
      console.warn('Reject failed', err)
      setError('reject')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div data-mol-id="page-approvals" className={cm.stack(8)}>
      <header className={cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('approvals.eyebrow', {}, { defaultValue: 'Manager queue' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.sp('mt', 1),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('approvals.title', {}, { defaultValue: 'Pending approvals' })}
          </h1>
        </div>
      </header>

      {error ? (
        <div
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('warning-container', 40),
            cm.textColor('on-warning-container'),
          )}
        >
          {t(
            'approvals.queueFallback',
            {},
            { defaultValue: 'Live queue unavailable — showing curated demo data.' },
          )}
        </div>
      ) : null}

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'sm' }).gridColumns(3),
          cm.gap(4),
        )}
      >
        <StatusKpiCard
          label={t('approvals.kpi.queueLabel', {}, { defaultValue: 'Awaiting review' })}
          value={String(queue.length)}
          icon="schedule"
          tone="pending"
        />
        <StatusKpiCard
          label={t('approvals.kpi.totalLabel', {}, { defaultValue: 'Pending value' })}
          value={formatUsd(totalPendingCents)}
          icon="payments"
          tone="reimbursed"
        />
        <StatusKpiCard
          label={t('approvals.kpi.flaggedLabel', {}, { defaultValue: 'Policy flagged' })}
          value={String(flaggedCount)}
          icon="flag"
          tone="rejected"
          deltaPositive={false}
        />
      </section>

      <section
        data-mol-id="approval-queue"
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.bgColor('surface'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.overflow('hidden'),
        )}
      >
        {pending === null ? (
          <ListSkeleton rows={3} />
        ) : (
          <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
            {pending.map((item) => (
              <li
                key={item.id}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md' }),
                  cm.sp('px', 5),
                  cm.sp('py', 4),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                  cm.when({ below: 'md' }).flexDirection('col'),
                  cm.when({ below: 'md' }).alignItems('stretch'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(10),
                    cm.w(10),
                    cm.flexShrink(0),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary-container'),
                    cm.textColor('on-primary-container'),
                  )}
                  aria-hidden="true"
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>approval</span>
                </div>

                <div className={cm.cn(cm.flex({ direction: 'col' }), cm.flex1, cm.minW(0))}>
                  <Link
                    to={`/reports?id=${encodeURIComponent(item.id)}`}
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                      cm.textTruncate,
                      cm.when({ on: 'hover' }).textDecoration('underline'),
                    )}
                  >
                    {item.title}
                  </Link>
                  <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {item.submitter_name} · {item.submitter_role} · {formatDate(item.submitted_at)}{' '}
                    ·{' '}
                    {t(
                      'approvals.lineCount',
                      { count: item.expense_count },
                      { defaultValue: '{{count}} expenses' },
                    )}
                  </span>
                  {item.policy_violation ? (
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.sp('mt', 1),
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(1),
                        cm.textColor({ var: '--color-status-rejected' }),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                        aria-hidden="true"
                      >
                        flag
                      </span>
                      {item.policy_violation}
                    </span>
                  ) : null}
                </div>

                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.when({ below: 'md' }).w('full'),
                    cm.when({ below: 'md' }).justifyContent('between'),
                    cm.when({ below: 'md' }).alignItems('center'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.fontWeight('bold'),
                      cm.tabularNumbers,
                      cm.textColor('on-surface'),
                      cm.letterSpacing('tight'),
                      cm.whiteSpace('nowrap'),
                    )}
                  >
                    {formatUsd(item.total_amount_cents)}
                  </span>

                  <div className={cm.flex({ align: 'center', gap: 'xs', wrap: 'wrap' })}>
                    {rejectingId === item.id ? (
                      <>
                        <input
                          data-mol-id={`reject-reason-${item.id}`}
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault()
                              void handleReject(item.id)
                            } else if (e.key === 'Escape') {
                              cancelReject()
                            }
                          }}
                          placeholder={t(
                            'approvals.rejectPlaceholder',
                            {},
                            { defaultValue: 'Reason (required)' },
                          )}
                          aria-label={t(
                            'approvals.rejectPrompt',
                            {},
                            { defaultValue: 'Why are you rejecting this report?' },
                          )}
                          className={cm.cn(
                            cm.sp('px', 3),
                            cm.sp('py', 2),
                            cm.textSize('xs'),
                            cm.cornerRadius('full'),
                            cm.bgColor('surface-container-low'),
                            cm.borderWidth(),
                            cm.borderColor('outline-variant'),
                            cm.when({ on: 'focus' }).borderColor('primary'),
                            cm.when({ on: 'focus' }).ring(2),
                            cm.when({ on: 'focus' }).ringColor('primary', 20),
                            cm.outline('none'),
                            cm.w(44),
                          )}
                        />
                        <button
                          type="button"
                          data-mol-id={`btn-confirm-reject-${item.id}`}
                          disabled={busyId === item.id || !rejectReason.trim()}
                          onClick={() => void handleReject(item.id)}
                          className={cm.cn(
                            cm.sp('px', 3),
                            cm.sp('py', 2.5),
                            cm.textSize('xs'),
                            cm.fontWeight('semibold'),
                            cm.cornerRadius('full'),
                            cm.textColor('white'),
                            cm.transition('colors'),
                            cm.when({ on: 'disabled' }).opacity(60),
                          )}
                          style={{ background: 'var(--color-status-rejected)' }}
                        >
                          {busyId === item.id
                            ? t('approvals.rejecting', {}, { defaultValue: 'Rejecting…' })
                            : t('approvals.confirmReject', {}, { defaultValue: 'Confirm reject' })}
                        </button>
                        <button
                          type="button"
                          data-mol-id={`btn-cancel-reject-${item.id}`}
                          disabled={busyId === item.id}
                          onClick={cancelReject}
                          className={cm.cn(
                            cm.sp('px', 3),
                            cm.sp('py', 2.5),
                            cm.textSize('xs'),
                            cm.fontWeight('semibold'),
                            cm.cornerRadius('full'),
                            cm.borderWidth(),
                            cm.borderColor('outline-variant'),
                            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                            cm.transition('colors'),
                          )}
                        >
                          {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                        </button>
                      </>
                    ) : (
                      <>
                        <Link
                          to={`/reports?id=${encodeURIComponent(item.id)}`}
                          data-mol-id={`btn-review-${item.id}`}
                          className={cm.cn(
                            cm.sp('px', 3),
                            cm.sp('py', 2.5),
                            cm.textSize('xs'),
                            cm.fontWeight('semibold'),
                            cm.cornerRadius('full'),
                            cm.borderWidth(),
                            cm.borderColor('outline-variant'),
                            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                            cm.transition('colors'),
                          )}
                        >
                          {t('approvals.review', {}, { defaultValue: 'Review' })}
                        </Link>
                        <button
                          type="button"
                          data-mol-id={`btn-reject-${item.id}`}
                          disabled={busyId === item.id}
                          onClick={() => beginReject(item.id)}
                          className={cm.cn(
                            cm.sp('px', 3),
                            cm.sp('py', 2.5),
                            cm.textSize('xs'),
                            cm.fontWeight('semibold'),
                            cm.cornerRadius('full'),
                            cm.textColor('white'),
                            cm.transition('colors'),
                            cm.when({ on: 'disabled' }).opacity(60),
                          )}
                          style={{ background: 'var(--color-status-rejected)' }}
                        >
                          {t('approvals.reject', {}, { defaultValue: 'Reject' })}
                        </button>
                        <button
                          type="button"
                          data-mol-id={`btn-approve-${item.id}`}
                          disabled={busyId === item.id}
                          onClick={() => void handleApprove(item.id)}
                          className={cm.cn(
                            cm.sp('px', 3),
                            cm.sp('py', 2.5),
                            cm.textSize('xs'),
                            cm.fontWeight('semibold'),
                            cm.cornerRadius('full'),
                            cm.textColor('white'),
                            cm.transition('colors'),
                            cm.when({ on: 'disabled' }).opacity(60),
                          )}
                          style={{ background: 'var(--color-status-approved)' }}
                        >
                          {busyId === item.id
                            ? t('approvals.approving', {}, { defaultValue: 'Approving…' })
                            : t('approvals.approve', {}, { defaultValue: 'Approve' })}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        {pending !== null && pending.length === 0 ? (
          <div
            className={cm.cn(
              cm.sp('p', 8),
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <ApprovalBadge
              status="approved"
              className={cm.cn(cm.sp('mx', 'auto'), cm.sp('mb', 3))}
            />
            {t(
              'approvals.empty',
              {},
              { defaultValue: "You're all caught up — no reports waiting." },
            )}
          </div>
        ) : null}
      </section>
    </div>
  )
}
