import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useGet, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { ProgressRing } from '../components/ProgressRing.js'
import { type ObjectiveRow, toNumber, uiStatus } from '../lib/api.js'

interface ReviewRow {
  id: string
  owner_id: string
  period_id: string | null
  employee_user_id: string
  reviewer_user_id: string
  summary: string | null
  rating: number | null
  status: 'draft' | 'in_progress' | 'completed'
  submitted_at: string | null
  created_at: string
  updated_at: string
}

function ratingFraction(rating: number | null): number {
  if (rating == null) return 0
  return Math.max(0, Math.min(1, rating / 5))
}

function gradeLetter(rating: number | null): string {
  if (rating == null) return '—'
  if (rating >= 5) return 'A'
  if (rating >= 4) return 'B'
  if (rating >= 3) return 'C'
  if (rating >= 2) return 'D'
  return 'F'
}

function reviewStatusLabel(s: ReviewRow['status']): string {
  if (s === 'in_progress') return 'In progress'
  if (s === 'completed') return 'Completed'
  return 'Draft'
}

const OBJ_STATUS_LABEL: Record<string, string> = {
  'on-track': 'On track',
  'at-risk': 'At risk',
  behind: 'Behind',
  completed: 'Completed',
  'not-started': 'Not started',
}

export function ReviewDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const client = useHttpClient()

  const {
    data: review,
    loading: reviewLoading,
    error: reviewError,
    execute: refetch,
  } = useGet<ReviewRow>(id ? `/api/reviews/${id}` : '/api/reviews/missing', {
    immediate: Boolean(id),
  })
  const { data: objectives, loading: objectivesLoading } = useGet<ObjectiveRow[]>(
    '/api/objectives?archived=false',
    {
      immediate: true,
    },
  )

  const [draftSummary, setDraftSummary, fillDraftSummary] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([id]),
  }).asState('value')
  const [draftRating, setDraftRating] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!review) return
    fillDraftSummary(review.summary ?? '')
    setDraftRating(review.rating)
  }, [fillDraftSummary, review])

  const objectiveRows = objectives ?? []

  const submit = async (status: 'draft' | 'in_progress' | 'completed'): Promise<void> => {
    if (!id) return
    setError(null)
    if (status === 'completed') setSubmitting(true)
    else setSaving(true)
    try {
      await client.patch<ReviewRow>(`/api/reviews/${id}`, {
        summary: draftSummary,
        rating: draftRating,
        status,
      })
      // Domain event (fire-and-forget; no-ops without an analytics provider).
      if (status === 'completed') {
        track({ name: 'review.submitted', properties: { review_id: id, rating: draftRating } })
      }
      setFeedback(
        status === 'completed'
          ? t('reviewDetail.submittedToast', {}, { defaultValue: 'Review submitted' })
          : t('common.saved', {}, { defaultValue: 'Saved' }),
      )
      void refetch()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
      setSubmitting(false)
    }
  }

  // Confirmation is handled inline by the two-step ConfirmButton (arm →
  // confirm) — no blocking window.confirm dialog.
  const handleDelete = async (): Promise<void> => {
    if (!id) return
    setError(null)
    try {
      await client.delete(`/api/reviews/${id}`)
      navigate('/reviews')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  if (!id) {
    return (
      <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
        {t('reviewDetail.missingId', {}, { defaultValue: 'Missing review ID' })}
      </p>
    )
  }

  if (reviewLoading) {
    return (
      <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
        {t('reviewDetail.loading', {}, { defaultValue: 'Loading review…' })}
      </p>
    )
  }

  if (reviewError || !review) {
    return (
      <div className={cm.cn(cm.stack(4))}>
        <Link
          to="/reviews"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textColor('indigo-700'),
            cm.when({ on: 'hover' }).textColor('indigo-900'),
            cm.display('inline-block'),
          )}
        >
          ← {t('reviewDetail.backToList', {}, { defaultValue: 'Back to reviews' })}
        </Link>
        <p
          role="alert"
          data-testid="review-error"
          className={cm.cn(
            cm.sp('p', 4),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('error-light'),
            cm.textColor('error'),
            cm.borderWidth(),
            cm.borderColor('red-200'),
          )}
        >
          {t(
            'reviewDetail.notFound',
            {},
            { defaultValue: 'Review not found or you do not have access.' },
          )}
        </p>
      </div>
    )
  }

  const isCompleted = review.status === 'completed'

  return (
    <div className={cm.cn(cm.stack(8))} data-testid="review-detail">
      <nav
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <Link
          to="/reviews"
          className={cm.cn(
            cm.when({ on: 'hover' }).textColor('indigo-700'),
            cm.transition('colors'),
          )}
        >
          {t('nav.reviews', {}, { defaultValue: 'Reviews' })}
        </Link>
        <span aria-hidden>/</span>
        <span
          data-testid="review-status"
          className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}
        >
          {t(
            `reviews.status.${review.status}` as 'reviews.status.draft',
            {},
            { defaultValue: reviewStatusLabel(review.status) },
          )}
        </span>
      </nav>

      <header
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.sp('p', 8),
        )}
        style={{
          background:
            'linear-gradient(135deg, var(--color-nav-bg) 0%, #6d28d9 50%, var(--color-secondary) 100%)',
        }}
      >
        <div
          aria-hidden
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('top', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
        />
        <div
          className={cm.cn(
            cm.flex({ justify: 'between', align: 'center', gap: 'lg' }),
            cm.position('relative'),
            cm.flexDirection('col'),
            cm.when({ from: 'md' }).flexDirection('row'),
          )}
        >
          <div className={cm.cn(cm.stack(3), cm.maxW('2xl'))}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.22 }),
                cm.textColor('sky-200'),
              )}
            >
              {t(
                'reviewDetail.eyebrow',
                {
                  status: t(
                    `reviews.status.${review.status}` as 'reviews.status.draft',
                    {},
                    { defaultValue: reviewStatusLabel(review.status) },
                  ),
                  date: review.submitted_at
                    ? new Date(review.submitted_at).toLocaleDateString()
                    : new Date(review.updated_at).toLocaleDateString(),
                },
                { defaultValue: '{{status}} · {{date}}' },
              )}
            </span>
            <h1
              data-testid="review-title"
              className={cm.cn(
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.05 }),
                cm.textColor('white'),
              )}
            >
              {review.summary && review.summary.trim().length > 0
                ? review.summary.split('\n')[0]?.slice(0, 140)
                : t(
                    'reviewDetail.untitled',
                    {},
                    { defaultValue: 'Quarterly review · click below to edit' },
                  )}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.textColor('indigo-100'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'reviewDetail.body',
                {
                  count: objectiveRows.length,
                  grade: gradeLetter(review.rating),
                },
                {
                  defaultValue:
                    '{{count}} active objective(s) · grade {{grade}}. Edit reflections and grade below.',
                },
              )}
            </p>
          </div>
          <ProgressRing
            value={ratingFraction(review.rating) * 100}
            size={150}
            stroke={13}
            status={isCompleted ? 'completed' : 'on-track'}
            label={t('reviewDetail.scoreLabel', {}, { defaultValue: 'Avg score' })}
            className={cm.textColor('white')}
          />
        </div>
      </header>

      <section className={cm.cn(cm.grid({ cols: 12, gap: 'xl' }))}>
        <div
          className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(8), cm.stack(4))}
        >
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('reviewDetail.scorecardHeading', {}, { defaultValue: 'Scorecard' })}
          </h2>
          <div
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.overflow('hidden'),
            )}
          >
            {objectivesLoading ? (
              <p
                role="status"
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('objectives.loading', {}, { defaultValue: 'Loading objectives…' })}
              </p>
            ) : objectiveRows.length === 0 ? (
              <p
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'reviewDetail.noObjectives',
                  {},
                  { defaultValue: 'No active objectives — create some on the dashboard.' },
                )}
              </p>
            ) : (
              <table className={cm.cn(cm.w('full'))}>
                <thead>
                  <tr className={cm.cn(cm.bgColor('surface-container-low'), cm.textAlign('left'))}>
                    <th
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 3),
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('reviewDetail.colObjective', {}, { defaultValue: 'Objective' })}
                    </th>
                    <th
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 3),
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                        cm.textAlign('right'),
                      )}
                    >
                      {t('nav.progress', {}, { defaultValue: 'Progress' })}
                    </th>
                    <th
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 3),
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                        cm.textAlign('right'),
                      )}
                    >
                      {t('nav.status', {}, { defaultValue: 'Status' })}
                    </th>
                  </tr>
                </thead>
                <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
                  {objectiveRows.map((obj) => {
                    const status = uiStatus(obj.status)
                    const pillClass =
                      status === 'on-track'
                        ? cm.cn(cm.bgColor('success-light'), cm.textColor('success-text'))
                        : status === 'at-risk'
                          ? cm.cn(cm.bgColor('warning-light'), cm.textColor('warning'))
                          : cm.cn(cm.bgColor('error-light'), cm.textColor('error'))
                    return (
                      <tr
                        key={obj.id}
                        data-testid={`scorecard-${obj.id}`}
                        className={cm.cn(
                          cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                          cm.transition('colors'),
                        )}
                      >
                        <td className={cm.cn(cm.sp('px', 5), cm.sp('py', 4))}>
                          <p
                            className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}
                          >
                            {obj.title}
                          </p>
                        </td>
                        <td
                          className={cm.cn(
                            cm.sp('px', 5),
                            cm.sp('py', 4),
                            cm.textAlign('right'),
                            cm.tabularNumbers,
                            cm.fontWeight('bold'),
                            cm.textColor('on-surface'),
                          )}
                        >
                          {toNumber(obj.progress)}%
                        </td>
                        <td
                          className={cm.cn(cm.sp('px', 5), cm.sp('py', 4), cm.textAlign('right'))}
                        >
                          <span
                            className={cm.cn(
                              cm.fontWeight('bold'),
                              cm.textSize({ px: 11 }),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('widest'),
                              cm.sp('px', 2.5),
                              cm.sp('py', 1),
                              cm.cornerRadius('full'),
                              pillClass,
                            )}
                          >
                            {t(
                              `objectiveDetail.status.${status}` as 'objectiveDetail.status.on-track',
                              {},
                              { defaultValue: OBJ_STATUS_LABEL[status] ?? status },
                            )}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
        <aside
          className={cm.cn(cm.columnSpan(12), cm.when({ from: 'lg' }).columnSpan(4), cm.stack(4))}
        >
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(3),
              cm.cornerRadius('2xl'),
              cm.gradientDirection('br'),
              cm.gradientFrom('indigo-50'),
              cm.gradientTo('sky-50'),
              cm.borderWidth(),
              cm.borderColor('indigo-100'),
            )}
          >
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('indigo-700'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>
                tips_and_updates
              </span>
              {t('reviewDetail.reflectionsHeading', {}, { defaultValue: 'Reflections' })}
            </span>
            <textarea
              value={draftSummary}
              onChange={(e) => setDraftSummary(e.target.value)}
              disabled={isCompleted}
              data-testid="review-summary-input"
              rows={6}
              className={cm.cn(
                cm.sp('p', 3),
                cm.cornerRadius('xl'),
                cm.bgColor('surface'),
                cm.textColor('on-surface'),
                cm.ring(1),
                cm.ringColor('indigo-100'),
                cm.when({ on: 'focus' }).ringColor('indigo-600'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
              placeholder={t(
                'reviewDetail.reflectionsPlaceholder',
                {},
                { defaultValue: 'What went well? What didn’t? Notes for next quarter.' },
              )}
            />
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
              {/* Fixed dark ink — the card keeps its light indigo tint in dark
                  mode, so a theme-flipping text token would be unreadable. */}
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('indigo-900', 70),
                )}
              >
                {t('form.rating', {}, { defaultValue: 'Rating' })}
              </span>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setDraftRating(n)}
                  disabled={isCompleted}
                  data-testid={`review-rating-${n}`}
                  aria-pressed={draftRating === n}
                  className={cm.cn(
                    cm.w(8),
                    cm.h(8),
                    cm.cornerRadius('full'),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.tabularNumbers,
                    cm.transition('colors'),
                    cm.when({ on: 'disabled' }).opacity(60),
                    draftRating === n
                      ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.shadow())
                      : cm.cn(
                          cm.bgColor('surface'),
                          cm.textColor('on-surface'),
                          cm.ring(1),
                          cm.ringColor('outline-variant'),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                        ),
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
          {feedback && (
            <p
              role="status"
              data-testid="review-feedback"
              className={cm.cn(
                cm.sp('p', 3),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('success-light'),
                cm.textColor('success-text'),
                cm.borderWidth(),
                cm.borderColor('emerald-200'),
              )}
            >
              {feedback}
            </p>
          )}
          {error && (
            <p
              role="alert"
              data-testid="review-error"
              className={cm.cn(
                cm.sp('p', 3),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('error-light'),
                cm.textColor('error'),
                cm.borderWidth(),
                cm.borderColor('red-200'),
              )}
            >
              {error}
            </p>
          )}
          <div className={cm.cn(cm.flex({ gap: 'sm' }))}>
            <button
              type="button"
              onClick={() => submit('draft')}
              disabled={saving || isCompleted}
              data-testid="review-save"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.flex1,
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {saving
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('common.saveDraft', {}, { defaultValue: 'Save draft' })}
            </button>
            <button
              type="button"
              onClick={() => submit('completed')}
              disabled={submitting || isCompleted}
              data-testid="review-submit"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.flex1,
                cm.cornerRadius('xl'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {submitting
                ? t('common.submittingEllipsis', {}, { defaultValue: 'Submitting…' })
                : isCompleted
                  ? t('reviewDetail.submitted', {}, { defaultValue: 'Submitted' })
                  : t('common.submit', {}, { defaultValue: 'Submit' })}
            </button>
          </div>
          {!isCompleted && (
            <ConfirmButton
              data-mol-id="review-delete"
              label={t('reviewDetail.delete', {}, { defaultValue: 'Delete draft' })}
              confirmLabel={t(
                'reviewDetail.confirmDelete',
                {},
                { defaultValue: 'Delete this review draft?' },
              )}
              pendingLabel={t('common.deletingEllipsis', {}, { defaultValue: 'Deleting…' })}
              onConfirm={handleDelete}
              disarmSeconds={6}
              color="error"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.cornerRadius('xl'),
                cm.transition('colors'),
              )}
            />
          )}
        </aside>
      </section>
    </div>
  )
}

export default ReviewDetail
