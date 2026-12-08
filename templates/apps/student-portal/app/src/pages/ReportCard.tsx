import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { GradeBadge, type GradeLetter } from '../components/GradeBadge.js'
import { letterFor } from '../lib/format.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface ReportCardCourse {
  course_id: string
  course_name: string
  subject?: string | null
  score: number
  letter_grade: string
}

interface ReportCardResponse {
  courses: ReportCardCourse[]
  generatedAt: string
}

interface AttendanceSummary {
  total: number
  present: number
  tardy: number
  absent: number
  excused: number
  presentRate: number
}

interface GpaResponse {
  gpa: number
  percent?: number
  count: number
}

const TERM = 'Spring 2026'

function commentFor(score: number, courseName: string): string {
  if (score >= 95) return `Outstanding work in ${courseName}. Keep raising the bar.`
  if (score >= 90) return `Strong understanding in ${courseName}. Keep showing your steps.`
  if (score >= 80) return `Solid effort in ${courseName}. A small push and you’re in A territory.`
  if (score >= 70) return `Steady progress in ${courseName}; review the latest rubric notes.`
  return `Let's set up a tutoring session for ${courseName} this week.`
}

export function ReportCard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [card, setCard] = useState<ReportCardResponse | null>(null)
  const [attendance, setAttendance] = useState<AttendanceSummary | null>(null)
  const [gpa, setGpa] = useState<GpaResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get('/api/grades/report-card').then((r) => unwrapSingle<ReportCardResponse>(r)),
      http.get('/api/attendance/summary').then((r) => unwrapSingle<AttendanceSummary>(r)),
      http.get('/api/grades/gpa').then((r) => unwrapSingle<GpaResponse>(r)),
    ])
      .then(([c, a, g]) => {
        if (cancelled) return
        if (c) setCard(c)
        if (a) setAttendance(a)
        if (g) setGpa(g)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const downloadPdf = () => {
    setDownloadStatus(t('reportCard.downloading', {}, { defaultValue: 'Generating PDF…' }))
    // Open in a new tab so the browser handles the download. We keep
    // the click handler so we can record a friendly status message.
    const url = '/api/grades/report-card/pdf'
    window.open(url, '_blank', 'noopener,noreferrer')
    void track({ name: 'reportCard.downloaded', properties: { format: 'pdf' } })
    setDownloadStatus(
      t('reportCard.downloaded', {}, { defaultValue: 'Report card opened in a new tab.' }),
    )
  }

  const presentPct = attendance ? Math.round(attendance.presentRate * 100) : 0
  const courses = card?.courses ?? []
  const usingFallback = !loading && courses.length === 0

  // For demo grades we show q1 = q2 = final = computed letter, since the
  // baseline grade table doesn't break out term subgrades.
  type Row = ReportCardCourse & {
    q1: GradeLetter
    q2: GradeLetter
    final: GradeLetter
    comment: string
    teacher: string
  }
  const rows: Row[] = courses.map((c) => ({
    ...c,
    q1: letterFor(c.score),
    q2: letterFor(c.score),
    final: letterFor(c.score),
    comment: commentFor(c.score, c.course_name),
    teacher: '—',
  }))

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xl' }))} data-mol-id="page-report-card">
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <Link
          to="/grades"
          className={cm.cn(
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.fontWeight('semibold'),
          )}
        >
          {t('reportCard.backLink', {}, { defaultValue: 'Grades' })}
        </Link>
        <span aria-hidden="true">/</span>
        <span className={cm.cn(cm.textColor('on-surface'), cm.fontWeight('bold'))}>
          {t('reportCard.crumb', {}, { defaultValue: 'Report card' })}
        </span>
      </div>

      <header
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'md' }),
          cm.sp('p', 8),
          cm.cornerRadius({ rem: 2 }),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-container'),
          cm.textColor('on-primary'),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.when({ from: 'md' }).flexDirection('row'),
          cm.when({ from: 'md' }).alignItems('end'),
          cm.when({ from: 'md' }).justifyContent('between'),
        )}
      >
        <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
          <p
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.opacity(80),
            )}
          >
            {t(
              'reportCard.eyebrow',
              { term: TERM },
              { defaultValue: 'End of semester · {{term}}' },
            )}
          </p>
          <h1
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
            )}
          >
            {t('reportCard.title', {}, { defaultValue: 'Report card' })}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textSize('sm'),
              cm.opacity(90),
              cm.maxW('xl'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'reportCard.subtitle',
              {},
              {
                defaultValue:
                  'A formal end-of-semester transcript with weighted course grades, attendance, and a printable PDF download.',
              },
            )}
          </p>
          <button
            type="button"
            data-mol-id="report-card-download"
            onClick={downloadPdf}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.sp('mt', 4),
              cm.textSize('sm'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
              cm.fontWeight('semibold'),
              cm.when({ on: 'hover' }).bgColor('surface', 30),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              download
            </span>
            {t('reportCard.download', {}, { defaultValue: 'Download PDF' })}
          </button>
          {downloadStatus && (
            <p
              data-mol-id="report-card-download-status"
              className={cm.cn(cm.sp('mt', 2), cm.textSize('xs'), cm.opacity(80))}
            >
              {downloadStatus}
            </p>
          )}
        </div>
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('grid'),
            cm.gridColumns(2),
            cm.gap(6),
            cm.when({ from: 'md' }).gap(10),
          )}
        >
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.opacity(80),
              )}
            >
              {t('reportCard.cumulativeGpa', {}, { defaultValue: 'Cumulative GPA' })}
            </p>
            <p
              data-mol-id="report-card-gpa"
              className={cm.cn(
                cm.textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.tabularNumbers,
                cm.sp('mt', 1),
              )}
            >
              {gpa ? gpa.gpa.toFixed(2) : '—'}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.opacity(80))}>/ 4.0</p>
          </div>
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.opacity(80),
              )}
            >
              {t('reportCard.attendance', {}, { defaultValue: 'Attendance' })}
            </p>
            <p
              data-mol-id="report-card-attendance"
              className={cm.cn(
                cm.textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.tabularNumbers,
                cm.sp('mt', 1),
              )}
            >
              {attendance ? `${presentPct}%` : '—'}
            </p>
            <p className={cm.cn(cm.textSize('xs'), cm.opacity(80))}>
              {attendance
                ? t(
                    'reportCard.attendanceCaption',
                    { absent: attendance.absent },
                    { defaultValue: '{{absent}} absent days' },
                  )
                : t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </p>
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

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
          cm.overflow('auto', 'x'),
        )}
      >
        {loading ? (
          <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : usingFallback ? (
          <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('reportCard.empty', {}, { defaultValue: 'No grades on file yet.' })}
          </p>
        ) : (
          <table className={cm.cn(cm.w('full'), cm.textAlign('left'))}>
            <thead>
              <tr
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.bgColor('surface-container-low'),
                )}
              >
                <th className={cm.sp('p', 3)}>{t('nav.course', {}, { defaultValue: 'Course' })}</th>
                <th className={cm.sp('p', 3)}>
                  {t('reportCard.col.q1', {}, { defaultValue: 'Q1' })}
                </th>
                <th className={cm.sp('p', 3)}>
                  {t('reportCard.col.q2', {}, { defaultValue: 'Q2' })}
                </th>
                <th className={cm.sp('p', 3)}>
                  {t('reportCard.col.final', {}, { defaultValue: 'Final' })}
                </th>
                <th className={cm.cn(cm.sp('p', 3), cm.textRight)}>
                  {t('reportCard.col.comment', {}, { defaultValue: 'Comment' })}
                </th>
              </tr>
            </thead>
            <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
              {rows.map((row) => (
                <tr
                  key={row.course_id}
                  data-mol-id={`report-card-row-${row.course_id}`}
                  className={cm.cn(
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                  )}
                >
                  <td className={cm.sp('p', 3)}>
                    <p className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
                      {row.course_name}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {row.subject ?? ''}
                    </p>
                  </td>
                  <td className={cm.sp('p', 3)}>
                    <GradeBadge letter={row.q1} size="sm" />
                  </td>
                  <td className={cm.sp('p', 3)}>
                    <GradeBadge letter={row.q2} size="sm" />
                  </td>
                  <td className={cm.sp('p', 3)}>
                    <GradeBadge letter={row.final} percentage={row.score} />
                  </td>
                  <td
                    className={cm.cn(
                      cm.sp('p', 3),
                      cm.textSize('sm'),
                      cm.textRight,
                      cm.textColor('on-surface-variant'),
                      cm.maxW('md'),
                    )}
                  >
                    {row.comment}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className={cm.cn(cm.bgColor('primary', 10), cm.fontWeight('extrabold'))}>
                <td
                  colSpan={3}
                  className={cm.cn(cm.sp('p', 3), cm.textColor('on-surface'), cm.textSize('sm'))}
                >
                  {t('reportCard.gpaRow', { term: TERM }, { defaultValue: 'Final GPA · {{term}}' })}
                </td>
                <td className={cm.sp('p', 3)} colSpan={2}>
                  <span
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.tabularNumbers,
                      cm.textColor('primary'),
                    )}
                  >
                    {gpa ? `${gpa.gpa.toFixed(2)} / 4.0` : '—'}
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        )}
      </section>
    </div>
  )
}

export default ReportCard
export { ReportCard as ReportCardPage }
