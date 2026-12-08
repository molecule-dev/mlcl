import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { ApplicationStatus } from '../components/ApplicationStatusPill.js'
import { ApplicationStatusPill } from '../components/ApplicationStatusPill.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface JobMeta {
  id: string
  title: string
  company_id?: string
  status?: string
  application_count?: number
}

interface ApplicantRow {
  id: string
  applicant_id: string
  applicant_name?: string
  applicant_email?: string
  status: string
  resume_url?: string | null
  created_at?: string
}

const STAGES: ApplicationStatus[] = ['submitted', 'reviewing', 'interview', 'offered', 'rejected']

function normalizeStatus(s: string): ApplicationStatus {
  if (s === 'reviewed') return 'reviewing'
  if (
    s === 'submitted' ||
    s === 'reviewing' ||
    s === 'interview' ||
    s === 'offered' ||
    s === 'rejected'
  ) {
    return s
  }
  return 'submitted'
}

export function JobApplicants() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [job, setJob] = useState<JobMeta | null>(null)
  const [applicants, setApplicants] = useState<ApplicantRow[]>([])
  const [loading, setLoading] = useState(true)
  const [updating, setUpdating] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get(`/api/jobs/${id}`).catch(() => null),
      http.get(`/api/applications?job_id=${encodeURIComponent(id)}&limit=100`).catch(() => null),
    ])
      .then(([jRes, aRes]) => {
        if (cancelled) return
        setJob(unwrapSingle<JobMeta>(jRes))
        setApplicants(unwrapList<ApplicantRow>(aRes))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id])

  async function moveTo(applicationId: string, status: ApplicationStatus) {
    setUpdating(applicationId)
    setActionError(null)
    const wireStatus = status === 'reviewing' ? 'reviewed' : status
    try {
      await http.put(`/api/applications/${applicationId}/status`, { status: wireStatus })
      setApplicants((rows) =>
        rows.map((r) => (r.id === applicationId ? { ...r, status: wireStatus } : r)),
      )
      track({
        name: 'application.status_updated',
        properties: { application_id: applicationId, job_id: id, status: wireStatus },
      })
    } catch (_error) {
      setActionError(
        t(
          'jobApplicants.statusUpdateFailed',
          {},
          { defaultValue: 'Could not update that stage — try again.' },
        ),
      )
    } finally {
      setUpdating(null)
    }
  }

  const counts: Record<ApplicationStatus, number> = {
    submitted: 0,
    reviewing: 0,
    interview: 0,
    offered: 0,
    rejected: 0,
    active: 0,
    urgent: 0,
    new: 0,
    closed: 0,
  }
  applicants.forEach((a) => {
    counts[normalizeStatus(a.status)] = (counts[normalizeStatus(a.status)] ?? 0) + 1
  })

  if (loading) {
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
        {t('jobApplicants.loading', {}, { defaultValue: 'Loading\u2026' })}
      </div>
    )
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.stack(8))}>
      <div className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
        <Link
          to="/dashboard"
          className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'), cm.transition('colors'))}
        >
          {t('nav.dashboard', {}, { defaultValue: 'Dashboard' })}
        </Link>
        <span className={cm.cn(cm.sp('mx', 2), cm.opacity(50))}>/</span>
        <Link
          to={`/jobs/${id}`}
          className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'), cm.transition('colors'))}
        >
          {job?.title ?? t('jobApplicants.crumbsJob', {}, { defaultValue: 'Job' })}
        </Link>
        <span className={cm.cn(cm.sp('mx', 2), cm.opacity(50))}>/</span>
        <span className={cm.cn(cm.textColor('on-surface'), cm.fontWeight('semibold'))}>
          {t('jobApplicants.crumbsCurrent', {}, { defaultValue: 'Applicants' })}
        </span>
      </div>

      <header
        className={cm.flex({
          align: 'end',
          justify: 'between',
          wrap: 'wrap',
          gap: 'md',
        })}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('jobApplicants.eyebrow', {}, { defaultValue: 'Employer view' })}
          </p>
          <h1
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t(
              'jobApplicants.heading',
              {
                title:
                  job?.title ?? t('jobApplicants.roleFallback', {}, { defaultValue: 'this role' }),
              },
              { defaultValue: 'Applicants for {{title}}' },
            )}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'jobApplicants.subheading',
              { count: applicants.length },
              {
                defaultValue:
                  'Review resumes, advance candidates, send offers \u2014 {{count}} in motion.',
              },
            )}
          </p>
        </div>
      </header>

      {actionError ? (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
            cm.bgColor('error', 10),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('error'),
          )}
        >
          {actionError}
        </div>
      ) : null}

      <section className={cm.grid({ cols: 5, gap: 'sm' })}>
        {STAGES.map((stage) => (
          <div
            key={stage}
            className={cm.cn(
              cm.sp('p', 4),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.shadow('sm'),
            )}
          >
            <div className={cm.flex({ align: 'center', justify: 'between' })}>
              <ApplicationStatusPill status={stage} size="xs" />
              <span
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  cm.textColor('on-surface'),
                )}
              >
                {counts[stage]}
              </span>
            </div>
          </div>
        ))}
      </section>

      <section
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
          cm.overflow('hidden'),
        )}
      >
        {applicants.length === 0 ? (
          <p
            className={cm.cn(
              cm.sp('py', 12),
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('jobApplicants.empty', {}, { defaultValue: 'No applications yet for this role.' })}
          </p>
        ) : (
          <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 20))}>
            {applicants.map((a) => {
              const s = normalizeStatus(a.status)
              const initial = (a.applicant_name || a.applicant_email || a.applicant_id || '?')
                .slice(0, 1)
                .toUpperCase()
              return (
                <li
                  key={a.id}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 4),
                    cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(
                      cm.display('grid'),
                      cm.h(10),
                      cm.w(10),
                      cm.flexShrink(0),
                      cm.placeItems('center'),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary', 10),
                      cm.textColor('primary'),
                      cm.fontWeight('bold'),
                    )}
                  >
                    {initial}
                  </span>
                  <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.letterSpacing('tight'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {a.applicant_name ?? a.applicant_email ?? a.applicant_id}
                    </p>
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {a.applicant_email || ''}
                    </p>
                  </div>
                  <ApplicationStatusPill status={s} size="xs" />
                  {a.resume_url ? (
                    <a
                      href={a.resume_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(1),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textColor('primary'),
                        cm.when({ on: 'hover' }).textDecoration('underline'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                        aria-hidden="true"
                      >
                        description
                      </span>
                      {t('common.resume', {}, { defaultValue: 'Resume' })}
                    </a>
                  ) : null}
                  <select
                    value={s}
                    disabled={updating === a.id}
                    onChange={(e) => moveTo(a.id, e.target.value as ApplicationStatus)}
                    className={cm.cn(
                      cm.cornerRadius('full'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 30),
                      cm.bgColor('surface-container-lowest'),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                      cm.outline('none'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                    )}
                  >
                    {STAGES.map((stage) => (
                      <option key={stage} value={stage}>
                        {t(
                          `jobApplicants.action.${stage}`,
                          {},
                          {
                            defaultValue:
                              stage === 'submitted'
                                ? 'Mark applied'
                                : stage === 'reviewing'
                                  ? 'Move to review'
                                  : stage === 'interview'
                                    ? 'Move to interview'
                                    : stage === 'offered'
                                      ? 'Send offer'
                                      : 'Reject',
                          },
                        )}
                      </option>
                    ))}
                  </select>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
