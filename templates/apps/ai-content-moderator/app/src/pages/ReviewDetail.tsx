import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AiVerdictPanel } from '../components/AiVerdictPanel.js'
import { SiftLayout } from '../components/SiftLayout.js'
import type { Verdict } from '../components/VerdictBadge.js'
import { VerdictBadge } from '../components/VerdictBadge.js'

// API-side statuses (from `flagged_content.status`):
//   queued | in_review | decided | escalated
// UI-side statuses (legacy): pending | reviewing | approved | rejected
// We accept both shapes so a freshly-submitted item ('queued') doesn't crash
// the page lookup. `approved` / `rejected` are derived from `decision` on the
// `decided` rows in `normalizeStatus()` below.
type ApiStatus = 'queued' | 'in_review' | 'decided' | 'escalated'
type LegacyStatus = 'pending' | 'reviewing' | 'approved' | 'rejected'
type ContentStatus = ApiStatus | LegacyStatus
type AiDecision = 'approve' | 'reject' | 'escalate'

interface AiReview {
  id: string
  decision: AiDecision
  confidence: number
  categories: string[]
  reasoning: string
  policy_violations: string[]
  recommended_action: string
  model: string
  created_at: string
}

interface AuditEntry {
  id: string
  action: string
  actor_id: string
  notes: string
  created_at: string
}

interface FlaggedItem {
  id: string
  content_type: string
  content_id: string
  content_text: string | null
  content_url: string | null
  reporter_id: string | null
  reason: string | null
  status: ContentStatus
  decision?: 'approve' | 'reject' | 'escalate' | null
  automated_flagged: boolean
  automated_categories: string | null
  automated_reasoning: string | null
  rejection_reason: string | null
  review_notes: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
  ai_reviews: AiReview[]
  audit_log: AuditEntry[]
}

// Resolve the API/legacy status into the badge/UI status name. `escalated`
// keeps its own badge (matching the queue table) rather than collapsing
// into `reviewing`.
function normalizeStatus(
  item: Pick<FlaggedItem, 'status' | 'decision'>,
): LegacyStatus | 'escalated' {
  switch (item.status) {
    case 'queued':
      return 'pending'
    case 'in_review':
      return 'reviewing'
    case 'decided':
      return item.decision === 'reject' ? 'rejected' : 'approved'
    case 'escalated':
      return 'escalated'
    default:
      // Legacy values pass through unchanged.
      return item.status as LegacyStatus
  }
}

const STATUS_TO_VERDICT: Record<LegacyStatus | 'escalated', Verdict> = {
  pending: 'pending',
  reviewing: 'reviewing',
  approved: 'approved',
  rejected: 'rejected',
  escalated: 'escalated',
}

const REJECT_REASONS = [
  ['hate', 'Hate speech'],
  ['violence', 'Violence / threats'],
  ['sexual', 'Explicit sexual content'],
  ['harassment', 'Harassment / bullying'],
  ['spam', 'Spam'],
  ['dangerous', 'Dangerous / illegal content'],
  ['other', 'Other policy violation'],
] as const

export function ReviewDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id: itemId } = useParams<{ id: string }>()
  const http = useHttpClient()

  const [item, setItem] = useState<FlaggedItem | null>(null)
  const [loading, setLoading] = useState(true)
  const [aiLoading, setAiLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [rejectReason, setRejectReason] = useState('')
  const [notes, setNotes] = useState('')
  const [showRejectForm, setShowRejectForm] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!itemId) return
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get<FlaggedItem>(`/api/moderation/${itemId}`)
      .then((response) => {
        if (cancelled) return
        setItem(parseStringArrays(response.data))
      })
      .catch(() => {
        if (cancelled) return
        setError(t('review.loadError', {}, { defaultValue: 'Failed to load content item.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [itemId, http, t])

  async function runAiReview() {
    if (!itemId) return
    setAiLoading(true)
    setError(null)
    try {
      const response = await http.post<{ ai_review: AiReview; status: ContentStatus }>(
        `/api/moderation/${itemId}/ai-review`,
        {},
      )
      const data = response.data
      if (!data?.ai_review) return
      const review = parseAiReview(data.ai_review)
      setItem((prev) =>
        prev
          ? {
              ...prev,
              status: data.status,
              ai_reviews: [review, ...(prev.ai_reviews ?? [])],
            }
          : prev,
      )
      track({
        name: 'content.ai_reviewed',
        properties: { id: itemId, decision: review.decision, confidence: review.confidence },
      })
    } catch (error) {
      logError('review.requestAiReview', error)
      setError(t('review.aiError', {}, { defaultValue: 'AI review failed. Please try again.' }))
    } finally {
      setAiLoading(false)
    }
  }

  async function refreshItem() {
    if (!itemId) return
    try {
      const response = await http.get<FlaggedItem>(`/api/moderation/${itemId}`)
      setItem(parseStringArrays(response.data))
    } catch (_error) {
      // Silent — the original item still shows; a failed refresh is non-fatal.
    }
  }

  async function approve() {
    if (!itemId) return
    setActionLoading(true)
    setError(null)
    try {
      await http.post(`/api/moderation/${itemId}/approve`, { notes: notes || undefined })
      await refreshItem()
      setNotes('')
      track({ name: 'content.approved', properties: { id: itemId, status: 'decided' } })
    } catch (error) {
      logError('review.approve', error)
      setError(t('review.approveError', {}, { defaultValue: 'Failed to approve content.' }))
    } finally {
      setActionLoading(false)
    }
  }

  async function escalate() {
    if (!itemId) return
    setActionLoading(true)
    setError(null)
    try {
      await http.post(`/api/moderation/${itemId}/decide`, {
        decision: 'escalate',
        notes: notes || undefined,
      })
      await refreshItem()
      setNotes('')
      track({ name: 'content.escalated', properties: { id: itemId, status: 'escalated' } })
    } catch (error) {
      logError('review.escalate', error)
      setError(t('review.escalateError', {}, { defaultValue: 'Failed to escalate content.' }))
    } finally {
      setActionLoading(false)
    }
  }

  async function reject() {
    if (!itemId) return
    if (!rejectReason.trim()) {
      setError(
        t(
          'review.rejectReasonRequired',
          {},
          {
            defaultValue: 'Please choose a rejection reason.',
          },
        ),
      )
      return
    }
    setActionLoading(true)
    setError(null)
    try {
      await http.post(`/api/moderation/${itemId}/reject`, {
        reason: rejectReason,
        notes: notes || undefined,
      })
      await refreshItem()
      setRejectReason('')
      setNotes('')
      setShowRejectForm(false)
      track({
        name: 'content.rejected',
        properties: { id: itemId, status: 'decided', reason: rejectReason },
      })
    } catch (error) {
      logError('review.reject', error)
      setError(t('review.rejectError', {}, { defaultValue: 'Failed to reject content.' }))
    } finally {
      setActionLoading(false)
    }
  }

  async function reopen() {
    if (!itemId) return
    setActionLoading(true)
    setError(null)
    try {
      await http.post(`/api/moderation/${itemId}/reopen`, {})
      await refreshItem()
      track({ name: 'content.reopened', properties: { id: itemId, status: 'queued' } })
    } catch (error) {
      logError('review.reopen', error)
      setError(t('review.reopenError', {}, { defaultValue: 'Failed to re-open the review.' }))
    } finally {
      setActionLoading(false)
    }
  }

  if (loading) {
    return (
      <SiftLayout>
        <div
          className={cm.cn(
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.sp('p', 12),
            cm.textAlign('center'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('review.loading', {}, { defaultValue: 'Loading content item…' })}
        </div>
      </SiftLayout>
    )
  }

  if (!item) {
    return (
      <SiftLayout>
        <div
          className={cm.cn(
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.sp('p', 12),
            cm.textAlign('center'),
          )}
        >
          <p className={cm.cn(cm.textColor('on-surface-variant'), cm.sp('mb', 4))}>
            {error ?? t('review.notFound', {}, { defaultValue: 'Content item not found.' })}
          </p>
          <Link
            to="/queue"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.textColor('primary'),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
              arrow_back
            </span>
            {t('review.backToQueue', {}, { defaultValue: 'Back to queue' })}
          </Link>
        </div>
      </SiftLayout>
    )
  }

  const latestAiReview = item.ai_reviews?.[0] ?? null
  const normalizedStatus = normalizeStatus(item)
  const isResolved = normalizedStatus === 'approved' || normalizedStatus === 'rejected'

  return (
    <SiftLayout>
      <header
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'start' }),
          cm.gap(4),
          cm.flexWrap('wrap'),
        )}
      >
        <div>
          <Link
            to="/queue"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
              arrow_back
            </span>
            {t('review.backToQueue', {}, { defaultValue: 'Back to queue' })}
          </Link>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.fontFamily('headline'),
              cm.textColor('on-surface'),
              cm.sp('mt', 3),
            )}
          >
            {t('review.heading', {}, { defaultValue: 'Review content' })}{' '}
            <span
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textColor('on-surface-variant'),
                cm.textSize('base'),
                cm.verticalAlign('middle'),
              )}
            >
              #{item.id.slice(-6)}
            </span>
          </h1>
        </div>
        <VerdictBadge verdict={STATUS_TO_VERDICT[normalizedStatus]} />
      </header>

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.accentCard({ tone: 'error' }),
            cm.cornerRadius('lg'),
            cm.bgColor('error-light'),
            cm.sp('pr', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.textColor('error'),
          )}
        >
          {error}
        </div>
      )}

      <div className={cm.cn(cm.grid({ cols: 12, gap: 6 }))}>
        <section
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(8),
            cm.spaceBetween(6, 'vertical'),
          )}
        >
          <article
            className={cm.cn(
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('sm'),
              cm.sp('p', 6),
              cm.spaceBetween(4, 'vertical'),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('label'),
              )}
            >
              {t('review.contentDetails', {}, { defaultValue: 'Content details' })}
            </h2>
            <dl
              className={cm.cn(
                cm.display('grid'),
                cm.gridTemplate(['max-content', { fr: 1 }]),
                cm.columnGap(6),
                cm.rowGap(3),
                cm.textSize('sm'),
              )}
            >
              <Field label={t('form.type', {}, { defaultValue: 'Type' })}>
                <span
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container-low'),
                    cm.textColor('on-surface-variant'),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                  )}
                >
                  {item.content_type}
                </span>
              </Field>
              <Field label={t('review.field.contentId', {}, { defaultValue: 'Content ID' })}>
                <code className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}>
                  {item.content_id}
                </code>
              </Field>
              {item.reporter_id && (
                <Field label={t('review.field.reporter', {}, { defaultValue: 'Reporter' })}>
                  {item.reporter_id}
                </Field>
              )}
              {item.reason && (
                <Field label={t('review.field.reason', {}, { defaultValue: 'Reason' })}>
                  {item.reason}
                </Field>
              )}
              <Field label={t('review.field.submitted', {}, { defaultValue: 'Submitted' })}>
                {new Date(item.created_at).toLocaleString()}
              </Field>
            </dl>

            {item.content_text && (
              <div>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    cm.fontFamily('label'),
                    cm.sp('mb', 2),
                  )}
                >
                  {t('review.field.contentText', {}, { defaultValue: 'Content text' })}
                </p>
                <pre
                  className={cm.cn(
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('surface-container'),
                    cm.cornerRadius('lg'),
                    cm.sp('p', 4),
                    cm.textSize('sm'),
                    cm.fontFamily('body'),
                    cm.whiteSpace('pre-wrap'),
                    cm.wordBreak('words'),
                    cm.maxH(72),
                    cm.overflow('auto', 'y'),
                  )}
                >
                  {item.content_text}
                </pre>
              </div>
            )}

            {item.content_url && (
              <div>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    cm.fontFamily('label'),
                    cm.sp('mb', 2),
                  )}
                >
                  {t('review.field.contentUrl', {}, { defaultValue: 'Content URL' })}
                </p>
                <a
                  href={item.content_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('primary'),
                    cm.wordBreak('all'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                  )}
                >
                  {item.content_url}
                </a>
              </div>
            )}

            {item.automated_flagged && item.automated_reasoning && (
              <div
                className={cm.cn(
                  cm.accentCard({ tone: 'warning' }),
                  cm.cornerRadius('lg'),
                  cm.bgColor('warning-light'),
                  cm.sp('pr', 4),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.textColor('warning'),
                )}
              >
                <p className={cm.cn(cm.fontWeight('bold'), cm.sp('mb', 1))}>
                  {t(
                    'review.autoFlaggedNotice',
                    {},
                    { defaultValue: 'Auto-flagged by safety system' },
                  )}
                </p>
                <p>{item.automated_reasoning}</p>
              </div>
            )}
          </article>

          {item.audit_log?.length > 0 && (
            <article
              className={cm.cn(
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-lowest'),
                cm.shadow('sm'),
                cm.sp('p', 6),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.fontFamily('label'),
                  cm.sp('mb', 4),
                )}
              >
                {t('nav.auditLog', {}, { defaultValue: 'Audit log' })}
              </h2>
              <ol className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
                {item.audit_log.map((entry) => (
                  <li
                    key={entry.id}
                    className={cm.cn(
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.gap(1),
                      cm.borderWidth(2, 'left'),
                      cm.borderColor('surface-container'),
                      cm.sp('pl', 4),
                    )}
                  >
                    <div
                      className={cm.cn(cm.flex({ align: 'center' }), cm.gap(2), cm.textSize('xs'))}
                    >
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('full'),
                          cm.bgColor('surface-container-low'),
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wide'),
                        )}
                      >
                        {entry.action}
                      </span>
                      <span className={cm.cn(cm.textColor('on-surface-variant'))}>
                        {entry.actor_id}
                      </span>
                      <span
                        className={cm.cn(cm.textColor('on-surface-variant'), cm.sp('ml', 'auto'))}
                      >
                        {new Date(entry.created_at).toLocaleString()}
                      </span>
                    </div>
                    {entry.notes && (
                      <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                        {entry.notes}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </article>
          )}
        </section>

        <aside
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(4),
            cm.spaceBetween(6, 'vertical'),
          )}
        >
          {latestAiReview && (
            <AiVerdictPanel
              decision={latestAiReview.decision}
              confidence={latestAiReview.confidence}
              reasoning={latestAiReview.reasoning}
              categories={latestAiReview.categories}
              policyViolations={latestAiReview.policy_violations}
              recommendedAction={latestAiReview.recommended_action}
              modelName={latestAiReview.model}
              createdAt={latestAiReview.created_at}
            />
          )}

          {!isResolved && (
            <article
              className={cm.cn(
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-lowest'),
                cm.shadow('sm'),
                cm.sp('p', 6),
                cm.spaceBetween(4, 'vertical'),
                cm.position('sticky'),
                cm.offset('top', 24),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.fontFamily('label'),
                )}
              >
                {t('nav.actions', {}, { defaultValue: 'Actions' })}
              </h2>

              <button
                type="button"
                onClick={runAiReview}
                disabled={aiLoading || !itemId}
                className={cm.cn(
                  cm.w('full'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.gap(2),
                  cm.borderWidth(),
                  cm.borderColor('primary'),
                  cm.textColor('primary'),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('lg'),
                  cm.when({ on: 'hover' }).bgColor('primary', 5),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                >
                  smart_toy
                </span>
                {aiLoading
                  ? t('review.aiReviewing', {}, { defaultValue: 'Running AI review…' })
                  : t('review.runAi', {}, { defaultValue: 'Run AI review' })}
              </button>

              <div>
                <label
                  htmlFor="review-notes"
                  className={cm.cn(
                    cm.display('block'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    cm.fontFamily('label'),
                    cm.sp('mb', 2),
                  )}
                >
                  {t('review.notes', {}, { defaultValue: 'Notes (optional)' })}
                </label>
                <textarea
                  id="review-notes"
                  rows={3}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder={t('review.notesHint', {}, { defaultValue: 'Add reviewer notes…' })}
                  className={cm.cn(
                    cm.w('full'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('surface-container'),
                    cm.cornerRadius('lg'),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.transition('colors'),
                  )}
                />
              </div>

              <button
                type="button"
                onClick={approve}
                disabled={actionLoading || !itemId}
                data-mol-id="approve-content"
                className={cm.cn(
                  cm.w('full'),
                  cm.bgColor('emerald-600'),
                  cm.textColor('white'),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('lg'),
                  cm.when({ on: 'hover' }).bgColor('emerald-500'),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                {actionLoading
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : t('review.approve', {}, { defaultValue: 'Approve content' })}
              </button>

              {normalizedStatus !== 'escalated' && (
                <button
                  type="button"
                  onClick={escalate}
                  disabled={actionLoading || !itemId}
                  data-mol-id="escalate-content"
                  className={cm.cn(
                    cm.w('full'),
                    cm.borderWidth(),
                    cm.borderColor('purple-500'),
                    cm.textColor('purple-500'),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.cornerRadius('lg'),
                    cm.when({ on: 'hover' }).bgColor('purple-500', 10),
                    cm.transition('colors'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                >
                  {t('review.escalate', {}, { defaultValue: 'Escalate to senior moderator' })}
                </button>
              )}

              {!showRejectForm ? (
                <button
                  type="button"
                  onClick={() => setShowRejectForm(true)}
                  className={cm.cn(
                    cm.w('full'),
                    cm.borderWidth(),
                    cm.borderColor('red-500'),
                    cm.textColor('error'),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.cornerRadius('lg'),
                    cm.when({ on: 'hover' }).bgColor('error-light'),
                    cm.transition('colors'),
                  )}
                >
                  {t('review.reject', {}, { defaultValue: 'Reject content' })}
                </button>
              ) : (
                <div
                  className={cm.cn(
                    cm.accentCard({ tone: 'error' }),
                    cm.cornerRadius('lg'),
                    cm.bgColor('error-light', 40),
                    cm.sp('p', 4),
                    cm.spaceBetween(3, 'vertical'),
                  )}
                >
                  <label
                    htmlFor="reject-reason"
                    className={cm.cn(
                      cm.accentCardLabel({ tone: 'error' }),
                      cm.display('block'),
                      cm.fontFamily('label'),
                    )}
                  >
                    {t('review.rejectReason', {}, { defaultValue: 'Rejection reason' })}
                  </label>
                  <select
                    id="reject-reason"
                    value={rejectReason}
                    onChange={(event) => setRejectReason(event.target.value)}
                    className={cm.cn(
                      cm.w('full'),
                      cm.bgColor('surface'),
                      cm.borderWidth(),
                      cm.borderColor('red-200'),
                      cm.cornerRadius('md'),
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.textSize('sm'),
                      cm.when({ on: 'focus' }).borderColor('red-500'),
                      cm.when({ on: 'focus' }).outline('none'),
                    )}
                  >
                    <option value="">
                      {t('review.selectReason', {}, { defaultValue: '— Select a reason —' })}
                    </option>
                    {REJECT_REASONS.map(([value, label]) => (
                      <option key={value} value={value}>
                        {t(`review.reasons.${value}`, {}, { defaultValue: label })}
                      </option>
                    ))}
                  </select>
                  <div className={cm.cn(cm.display('flex'), cm.gap(2))}>
                    <button
                      type="button"
                      onClick={reject}
                      disabled={actionLoading || !rejectReason || !itemId}
                      className={cm.cn(
                        cm.flexFactor(1),
                        cm.bgColor('red-600'),
                        cm.textColor('white'),
                        cm.fontWeight('bold'),
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.cornerRadius('md'),
                        cm.when({ on: 'hover' }).bgColor('red-500'),
                        cm.transition('colors'),
                        cm.when({ on: 'disabled' }).opacity(50),
                      )}
                    >
                      {t('review.confirmReject', {}, { defaultValue: 'Confirm reject' })}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowRejectForm(false)
                        setRejectReason('')
                      }}
                      className={cm.cn(
                        cm.borderWidth(),
                        cm.borderColor('red-200'),
                        cm.textColor('error'),
                        cm.fontWeight('bold'),
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.cornerRadius('md'),
                        cm.when({ on: 'hover' }).bgColor('error-light'),
                        cm.transition('colors'),
                      )}
                    >
                      {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                    </button>
                  </div>
                </div>
              )}
            </article>
          )}

          {isResolved && (
            <article
              className={cm.cn(
                cm.accentCard({ tone: normalizedStatus === 'approved' ? 'success' : 'error' }),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-lowest'),
                cm.shadow('sm'),
                cm.sp('p', 6),
              )}
            >
              <p
                className={cm.cn(
                  cm.accentCardLabel({
                    tone: normalizedStatus === 'approved' ? 'success' : 'error',
                  }),
                  cm.sp('mb', 2),
                )}
              >
                {t(
                  `review.status.${normalizedStatus}`,
                  {},
                  { defaultValue: normalizedStatus.toUpperCase() },
                )}
              </p>
              {item.reviewed_by && (
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>
                  {t(
                    'review.resolvedBy',
                    { by: item.reviewed_by },
                    { defaultValue: `Resolved by ${item.reviewed_by}` },
                  )}
                </p>
              )}
              {item.reviewed_at && (
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mt', 1),
                  )}
                >
                  {new Date(item.reviewed_at).toLocaleString()}
                </p>
              )}
              {item.rejection_reason && (
                <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 3))}>
                  <strong className={cm.cn(cm.textColor('on-surface'))}>
                    {t('review.rejectedFor', {}, { defaultValue: 'Rejected for:' })}
                  </strong>{' '}
                  {item.rejection_reason}
                </p>
              )}
              {item.review_notes && (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mt', 2),
                  )}
                >
                  {item.review_notes}
                </p>
              )}
              {/* Appeal path: a decided item is not a dead end — a moderator
                  (or a senior reviewer acting on an appeal) can re-open it
                  back into the queue; the reversal lands in the audit log. */}
              <button
                type="button"
                onClick={reopen}
                disabled={actionLoading || !itemId}
                data-mol-id="reopen-review"
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.w('full'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.sp('px', 3),
                  cm.sp('py', 2.5),
                  cm.cornerRadius('lg'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                {actionLoading
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : t('review.reopen', {}, { defaultValue: 'Re-open review' })}
              </button>
            </article>
          )}
        </aside>
      </div>
    </SiftLayout>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const cm = getClassMap()
  return (
    <>
      <dt
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
          cm.fontFamily('label'),
          cm.alignSelf('center'),
        )}
      >
        {label}
      </dt>
      <dd className={cm.cn(cm.textColor('on-surface'))}>{children}</dd>
    </>
  )
}

function parseAiReview(review: AiReview): AiReview {
  return {
    ...review,
    categories: parseStringArray(review.categories),
    policy_violations: parseStringArray(review.policy_violations),
  }
}

function parseStringArrays(item: FlaggedItem): FlaggedItem {
  if (!item.ai_reviews) return item
  return {
    ...item,
    ai_reviews: item.ai_reviews.map(parseAiReview),
  }
}

function parseStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value as string[]
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      return Array.isArray(parsed) ? parsed : []
    } catch (_error) {
      // value is not valid JSON — fall back to empty array
      return []
    }
  }
  return []
}

export default ReviewDetail
