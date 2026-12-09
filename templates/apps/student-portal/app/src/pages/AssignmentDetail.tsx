import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { GradeBadge } from '../components/GradeBadge.js'
import { type ApiAssignment, dueLabel, letterFor } from '../lib/format.js'
import { unwrapSingle } from '../lib/unwrap.js'

export function AssignmentDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()

  const [assignment, setAssignment] = useState<ApiAssignment | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    http
      .get(`/api/assignments/${id}`)
      .then((res) => {
        if (cancelled) return
        const a = unwrapSingle<ApiAssignment>(res)
        if (!a) {
          setError(t('assignmentDetail.notFound', {}, { defaultValue: 'Assignment not found.' }))
        } else {
          setAssignment(a)
        }
      })
      .catch(() =>
        setError(
          t('assignmentDetail.loadError', {}, { defaultValue: 'Failed to load assignment.' }),
        ),
      )
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  const submit = async () => {
    if (!assignment) return
    setSubmitting(true)
    setStatusMessage(null)
    try {
      const res = await http.post(`/api/assignments/${assignment.id}/submit`, {})
      const updated = unwrapSingle<ApiAssignment>(res)
      if (updated) {
        setAssignment(updated)
      } else {
        setAssignment({
          ...assignment,
          status: 'submitted',
          submitted_at: new Date().toISOString(),
        })
      }
      setStatusMessage(
        t(
          'assignmentDetail.submitted',
          {},
          { defaultValue: 'Submission recorded — your teacher has been notified.' },
        ),
      )
      void track({
        name: 'assignment.submitted',
        properties: { assignmentId: assignment.id, status: 'submitted' },
      })
    } catch (error) {
      logError('assignmentDetail.submit', error)
      setStatusMessage(
        t(
          'assignmentDetail.submitError',
          {},
          { defaultValue: 'We couldn’t record that submission. Try again in a moment.' },
        ),
      )
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div
        className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}
        data-mol-id="page-assignment-detail"
      >
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }
  if (error || !assignment) {
    return (
      <div
        className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}
        data-mol-id="page-assignment-detail"
      >
        <p>
          {error ?? t('assignmentDetail.notFound', {}, { defaultValue: 'Assignment not found.' })}
        </p>
        <Link
          to="/assignments"
          className={cm.cn(cm.textColor('primary'), cm.fontWeight('semibold'))}
        >
          {t('assignmentDetail.backLink', {}, { defaultValue: 'Back to assignments' })}
        </Link>
      </div>
    )
  }

  const grade =
    assignment.status === 'graded' && assignment.points != null
      ? letterFor(Number(assignment.points))
      : undefined
  const statusPill =
    assignment.status === 'submitted'
      ? {
          label: t('assignmentDetail.statusSubmitted', {}, { defaultValue: 'Submitted' }),
          className: cm.cn(cm.bgColor('success-light'), cm.textColor('success')),
        }
      : assignment.status === 'graded'
        ? {
            label: t('assignmentDetail.statusGraded', {}, { defaultValue: 'Graded' }),
            className: cm.cn(cm.bgColor('violet-100'), cm.textColor('violet-700')),
          }
        : assignment.status === 'overdue'
          ? {
              label: t('status.overdue', {}, { defaultValue: 'Overdue' }),
              className: cm.cn(cm.bgColor('rose-100'), cm.textColor('error')),
            }
          : {
              label: t('assignmentDetail.statusDue', {}, { defaultValue: 'Due soon' }),
              className: cm.cn(cm.bgColor('warning-light'), cm.textColor('warning')),
            }

  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col', gap: 'xl' }))}
      data-mol-id="page-assignment-detail"
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <Link
          to="/assignments"
          className={cm.cn(
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.fontWeight('semibold'),
          )}
        >
          {t('assignmentDetail.backLink', {}, { defaultValue: 'Assignments' })}
        </Link>
        <span aria-hidden="true">/</span>
        <span className={cm.cn(cm.textColor('on-surface'), cm.fontWeight('bold'), cm.textTruncate)}>
          {assignment.title}
        </span>
      </div>

      <header
        className={cm.cn(
          cm.sp('p', 8),
          cm.cornerRadius({ rem: 2 }),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-container'),
          cm.textColor('on-primary'),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
      >
        <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-primary', 80),
            )}
          >
            {t(
              'assignmentDetail.eyebrow',
              { course: assignment.course_name ?? '' },
              { defaultValue: '{{course}}' },
            )}
          </p>
          <h1
            data-mol-id="assignment-detail-title"
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
            )}
          >
            {assignment.title}
          </h1>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
              cm.sp('mt', 4),
              cm.textSize('sm'),
            )}
          >
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.roundedFull,
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
                cm.fontWeight('bold'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                schedule
              </span>
              {t(
                'assignmentDetail.due',
                { due: dueLabel(assignment.due_date) },
                { defaultValue: 'Due {{due}}' },
              )}
            </span>
            {assignment.points != null && (
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.roundedFull,
                  cm.bgColor('surface', 20),
                  cm.backdropBlur('md'),
                  cm.fontWeight('bold'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                  scoreboard
                </span>
                {t(
                  'assignmentDetail.points',
                  { points: assignment.points },
                  { defaultValue: '{{points}} pts' },
                )}
              </span>
            )}
          </div>
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
          )}
        />
      </header>

      <div className={cm.cn(cm.grid({ cols: 12, gap: 'xl' }))}>
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(8),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.gap(6),
          )}
        >
          <div>
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('assignmentDetail.instructions', {}, { defaultValue: 'Instructions' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 2),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
                cm.whiteSpace('pre-line'),
              )}
            >
              {assignment.description ??
                t(
                  'assignmentDetail.noInstructions',
                  {},
                  { defaultValue: 'No additional instructions provided.' },
                )}
            </p>
          </div>

          <div>
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('assignmentDetail.submitTitle', {}, { defaultValue: 'Submit your work' })}
            </h2>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'sm' }),
                cm.sp('p', 8),
                cm.sp('mt', 3),
                cm.cornerRadius('2xl'),
                cm.borderWidth(2),
                cm.borderStyle('dashed'),
                cm.borderColor('primary', undefined, 40),
                cm.bgColor('primary', 5),
                cm.textColor('on-surface-variant'),
                cm.textAlign('center'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'), cm.textColor('primary', 70))}
                aria-hidden="true"
              >
                cloud_upload
              </span>
              <p
                className={cm.cn(
                  cm.textSize('base'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                )}
              >
                {assignment.status === 'submitted' || assignment.status === 'graded'
                  ? t(
                      'assignmentDetail.alreadySubmitted',
                      {},
                      { defaultValue: 'You’ve already submitted this assignment.' },
                    )
                  : t(
                      'assignmentDetail.dropPrompt',
                      {},
                      { defaultValue: 'Drop your PDF or photo packet here' },
                    )}
              </p>
              <p className={cm.cn(cm.textSize('sm'), cm.maxW('sm'))}>
                {t(
                  'assignmentDetail.dropBody',
                  {},
                  {
                    defaultValue:
                      'Use Choose files to attach your work — we’ll record the submission timestamp once you confirm.',
                  },
                )}
              </p>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                className={cm.cn(cm.display('hidden'))}
                aria-hidden="true"
                onChange={() => {
                  // File contents aren't uploaded yet; submit registers the
                  // submission timestamp and updates status to 'submitted'.
                  void submit()
                }}
              />
              <button
                type="button"
                data-mol-id="assignment-submit"
                disabled={
                  submitting || assignment.status === 'submitted' || assignment.status === 'graded'
                }
                onClick={() => {
                  if (fileInputRef.current) fileInputRef.current.click()
                  else void submit()
                }}
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.sp('mt', 4),
                  cm.textSize('sm'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.fontWeight('semibold'),
                  cm.when({ on: 'hover' }).bgColor('primary', 90),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  attach_file
                </span>
                {submitting
                  ? t('common.submittingEllipsis', {}, { defaultValue: 'Submitting…' })
                  : t('assignmentDetail.dropButton', {}, { defaultValue: 'Choose files' })}
              </button>
              {statusMessage && (
                <p
                  data-mol-id="assignment-submit-status"
                  className={cm.cn(
                    cm.sp('mt', 3),
                    cm.textSize('sm'),
                    cm.textColor('primary'),
                    cm.fontWeight('semibold'),
                  )}
                >
                  {statusMessage}
                </p>
              )}
            </div>
          </div>
        </section>

        <aside
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'lg' }),
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(4),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.shadow('sm'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('assignmentDetail.statusTitle', {}, { defaultValue: 'Submission status' })}
            </h3>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mt', 4))}>
              <span
                data-mol-id="assignment-status-pill"
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.roundedFull,
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  statusPill.className,
                )}
              >
                {statusPill.label}
              </span>
              {grade && <GradeBadge letter={grade} percentage={Number(assignment.points)} />}
            </div>
            {assignment.submitted_at && (
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mt', 3),
                  cm.textColor('on-surface-variant'),
                  cm.lineHeight('relaxed'),
                )}
              >
                {t(
                  'assignmentDetail.submittedAt',
                  { when: new Date(assignment.submitted_at).toLocaleString() },
                  { defaultValue: 'Submitted {{when}}' },
                )}
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}

export default AssignmentDetail
export { AssignmentDetail as AssignmentDetailPage }
