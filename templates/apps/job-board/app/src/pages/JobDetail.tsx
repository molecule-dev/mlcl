import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { unwrapSingle } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { ApplicationStatus } from '../components/ApplicationStatusPill.js'
import { ApplicationStatusPill } from '../components/ApplicationStatusPill.js'
import type { CompanyProfile } from '../components/CompanyProfileCard.js'
import { formatSalary, type NumericLike } from '../lib/format.js'

interface JobWithCompany {
  id: string
  title: string
  description?: string
  location?: string | null
  type?: string
  /** Postgres NUMERIC serializes as a string ("120000.0000") — coerce before formatting. */
  salary_min?: NumericLike
  salary_max?: NumericLike
  status?: string
  tags?: string[]
  created_at?: string
  application_count?: number
  company?: CompanyProfile
  company_id?: string
}

interface SavedJobRow {
  id: string
  user_id: string
  job_id: string
}

export function JobDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [job, setJob] = useState<JobWithCompany | null>(null)
  const [loading, setLoading] = useState(true)
  const [applying, setApplying] = useState(false)
  const [applied, setApplied] = useState(false)
  const [savedRowId, setSavedRowId] = useState<string | null>(null)
  const [savingPending, setSavingPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    Promise.all([http.get(`/api/jobs/${id}`), http.get('/api/saved-jobs').catch(() => null)])
      .then(([jobRes, savedRes]) => {
        if (cancelled) return
        setJob(unwrapSingle<JobWithCompany>(jobRes))
        const saved = (savedRes as { data?: SavedJobRow[] } | SavedJobRow[] | null) ?? []
        const savedList: SavedJobRow[] = Array.isArray(saved)
          ? saved
          : Array.isArray((saved as { data?: SavedJobRow[] }).data)
            ? (saved as { data: SavedJobRow[] }).data
            : []
        const match = savedList.find((s) => s.job_id === id)
        if (match) setSavedRowId(match.id)
      })
      .catch(() => setError(t('jobDetail.loadError', {}, { defaultValue: 'Job not found.' })))
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  async function handleSaveToggle() {
    if (!job) return
    setSavingPending(true)
    setError(null)
    try {
      if (savedRowId) {
        await http.delete(`/api/saved-jobs/${savedRowId}`)
        setSavedRowId(null)
        track({ name: 'job.unsaved', properties: { job_id: job.id } })
      } else {
        const res = await http.post('/api/saved-jobs', { job_id: job.id })
        const row = unwrapSingle<SavedJobRow>(res.data)
        if (row && row.id) setSavedRowId(row.id)
        track({ name: 'job.saved', properties: { job_id: job.id } })
      }
    } catch (_error) {
      setError(t('jobDetail.saveError', {}, { defaultValue: 'Could not update saved jobs.' }))
    } finally {
      setSavingPending(false)
    }
  }

  async function handleApply() {
    if (!job) return
    setApplying(true)
    setError(null)
    try {
      await http.post('/api/applications', { job_id: job.id })
      setApplied(true)
      track({ name: 'application.submitted', properties: { job_id: job.id } })
    } catch (_error) {
      setError(t('jobDetail.applyError', {}, { defaultValue: 'Could not submit application.' }))
    } finally {
      setApplying(false)
    }
  }

  if (loading) {
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
        {t('jobDetail.loading', {}, { defaultValue: 'Loading\u2026' })}
      </div>
    )
  }
  if (!job) {
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.stack(4))}>
        <p className={cm.cn(cm.textColor('error'), cm.fontWeight('semibold'))}>
          {error ?? t('jobDetail.notFound', {}, { defaultValue: 'Job not found.' })}
        </p>
        <Link
          to="/jobs"
          className={cm.cn(
            cm.textColor('primary'),
            cm.fontWeight('bold'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('jobDetail.backToJobs', {}, { defaultValue: '\u2190 Back to all jobs' })}
        </Link>
      </div>
    )
  }

  const salary = formatSalary(job.salary_min, job.salary_max)
  const company = job.company
  const initial = (company?.name || job.title).slice(0, 1).toUpperCase()
  const statusBadge: ApplicationStatus | null =
    job.status === 'closed'
      ? 'closed'
      : job.status === 'published' || job.status === 'active'
        ? 'active'
        : null

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.stack(8))}>
      <div className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
        <Link
          to="/jobs"
          className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'), cm.transition('colors'))}
        >
          {t('jobDetail.crumbsJobs', {}, { defaultValue: 'Jobs' })}
        </Link>
        <span className={cm.cn(cm.sp('mx', 2), cm.opacity(50))}>/</span>
        <span className={cm.cn(cm.textColor('on-surface'), cm.fontWeight('semibold'))}>
          {job.title}
        </span>
      </div>

      <header
        className={cm.cn(
          cm.sp('p', 8),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('secondary'),
          cm.textColor('white'),
          cm.shadow('md'),
          cm.shadowColor('primary', 20),
        )}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('top', -20),
            cm.h(72),
            cm.w(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -12),
            cm.offset('bottom', -16),
            cm.h(48),
            cm.w(48),
            cm.cornerRadius('full'),
            cm.bgColor('success', 30),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.flex({ align: 'start', justify: 'between', wrap: 'wrap', gap: 'lg' }),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'start', gap: 'lg' }))}>
            <span
              className={cm.cn(
                cm.display('grid'),
                cm.h(20),
                cm.w(20),
                cm.flexShrink(0),
                cm.placeItems('center'),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface', 15),
                cm.backdropBlur('md'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 20),
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
              )}
              aria-hidden="true"
            >
              {initial}
            </span>
            <div>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 70),
                )}
              >
                {company?.name ?? t('form.company', {}, { defaultValue: 'Company' })}
              </p>
              <h1
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
              >
                {job.title}
              </h1>
              <div
                className={cm.cn(
                  cm.sp('mt', 3),
                  cm.display('flex'),
                  cm.flexWrap('wrap'),
                  cm.alignItems('center'),
                  cm.gap(3),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('white', 85),
                )}
              >
                {job.location ? (
                  <span
                    className={cm.cn(cm.display('inline-flex'), cm.alignItems('center'), cm.gap(1))}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                      aria-hidden="true"
                    >
                      place
                    </span>
                    {job.location}
                  </span>
                ) : (
                  <span
                    className={cm.cn(cm.display('inline-flex'), cm.alignItems('center'), cm.gap(1))}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                      aria-hidden="true"
                    >
                      public
                    </span>
                    {t('jobDetail.remote', {}, { defaultValue: 'Remote' })}
                  </span>
                )}
                {job.type ? (
                  <>
                    <span className={cm.cn(cm.opacity(50))}>·</span>
                    <span className={cm.cn(cm.textTransform('capitalize'))}>
                      {job.type.replace(/_/g, ' ')}
                    </span>
                  </>
                ) : null}
                {salary ? (
                  <>
                    <span className={cm.cn(cm.opacity(50))}>·</span>
                    <span className={cm.cn(cm.fontWeight('bold'), cm.tabularNumbers)}>
                      {salary}
                    </span>
                  </>
                ) : null}
              </div>
              <div
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.display('flex'),
                  cm.flexWrap('wrap'),
                  cm.alignItems('center'),
                  cm.gap(2),
                )}
              >
                {statusBadge ? <ApplicationStatusPill status={statusBadge} /> : null}
                {Array.isArray(job.tags) &&
                  job.tags.slice(0, 8).map((tag) => (
                    <span
                      key={tag}
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.cornerRadius('full'),
                        cm.bgColor('surface', 15),
                        cm.sp('px', 2.5),
                        cm.sp('py', 1),
                        cm.textSize({ px: 11 }),
                        cm.fontWeight('bold'),
                        cm.textColor('white'),
                      )}
                    >
                      {tag}
                    </span>
                  ))}
              </div>
            </div>
          </div>

          <div className={cm.cn(cm.flex({ direction: 'col', align: 'end', gap: 'sm' }))}>
            <button
              type="button"
              onClick={handleApply}
              disabled={applying || applied || job.status === 'closed'}
              className={cm.cn(
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.textSize('base'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface'),
                cm.textColor('primary'),
                cm.shadow('md'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {applied
                ? t('jobDetail.applied', {}, { defaultValue: 'Application sent' })
                : applying
                  ? t('jobDetail.applying', {}, { defaultValue: 'Sending\u2026' })
                  : t('jobDetail.apply', {}, { defaultValue: 'Apply now' })}
            </button>
            <button
              type="button"
              onClick={handleSaveToggle}
              disabled={savingPending}
              aria-pressed={savedRowId !== null}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(60),
                savedRowId
                  ? cm.cn(
                      cm.borderColor('surface', undefined, 40),
                      cm.bgColor('surface', 15),
                      cm.textColor('white'),
                      cm.when({ on: 'hover' }).bgColor('surface', 25),
                    )
                  : cm.cn(
                      cm.borderColor('surface', undefined, 40),
                      cm.textColor('white'),
                      cm.when({ on: 'hover' }).bgColor('surface', 15),
                    ),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
                {savedRowId ? 'bookmark_added' : 'bookmark'}
              </span>
              {savedRowId
                ? t('common.saved', {}, { defaultValue: 'Saved' })
                : t('jobDetail.save', {}, { defaultValue: 'Save job' })}
            </button>
            {typeof job.application_count === 'number' ? (
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('medium'),
                  cm.textColor('white', 70),
                  cm.tabularNumbers,
                )}
              >
                {t(
                  'jobDetail.applicantCount',
                  { count: job.application_count },
                  { defaultValue: '{{count}} applicants so far' },
                )}
              </p>
            ) : null}
          </div>
        </div>
      </header>

      <div
        className={cm.cn(cm.display('grid'), cm.gap(6), cm.when({ from: 'lg' }).gridColumns(12))}
      >
        <article
          className={cm.cn(cm.when({ from: 'lg' }).columnSpan(8), cm.spaceBetween(6, 'vertical'))}
        >
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.shadow('sm'),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('jobDetail.descriptionHeading', {}, { defaultValue: 'About the role' })}
            </h2>
            <p
              className={cm.cn(
                cm.sp('mt', 3),
                cm.whiteSpace('pre-line'),
                cm.textSize('base'),
                cm.lineHeight('relaxed'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {job.description ||
                t(
                  'jobDetail.noDescription',
                  {},
                  { defaultValue: 'The hiring team has not added a description yet.' },
                )}
            </p>
          </section>
        </article>

        <aside
          className={cm.cn(cm.when({ from: 'lg' }).columnSpan(4), cm.spaceBetween(6, 'vertical'))}
        >
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.shadow('sm'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('jobDetail.companyHeading', {}, { defaultValue: 'About the company' })}
            </h3>
            {company ? (
              <div className={cm.cn(cm.sp('mt', 4), cm.stack(3))}>
                <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                  <span
                    aria-hidden="true"
                    className={cm.cn(
                      cm.display('grid'),
                      cm.h(12),
                      cm.w(12),
                      cm.flexShrink(0),
                      cm.placeItems('center'),
                      cm.cornerRadius('xl'),
                      cm.gradientDirection('br'),
                      cm.gradientFrom('primary'),
                      cm.gradientTo('secondary'),
                      cm.textColor('on-primary'),
                      cm.fontWeight('extrabold'),
                      cm.textSize('lg'),
                      cm.shadow('md'),
                      cm.shadowColor('primary', 20),
                    )}
                  >
                    {initial}
                  </span>
                  <div>
                    <p
                      className={cm.cn(
                        cm.textSize('base'),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('tight'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {company.name}
                    </p>
                    {company.location ? (
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {company.location}
                      </p>
                    ) : null}
                  </div>
                </div>
                {company.description ? (
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.lineHeight('relaxed'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {company.description}
                  </p>
                ) : null}
                {company.id ? (
                  <Link
                    to={`/companies/${company.id}`}
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                      cm.when({ on: 'hover' }).textColor('primary-container'),
                      cm.transition('colors'),
                    )}
                  >
                    {t(
                      'jobDetail.companyLink',
                      {},
                      { defaultValue: 'View company profile \u2192' },
                    )}
                  </Link>
                ) : null}
              </div>
            ) : (
              <p
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'jobDetail.noCompany',
                  {},
                  { defaultValue: 'No company information attached to this role.' },
                )}
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}
