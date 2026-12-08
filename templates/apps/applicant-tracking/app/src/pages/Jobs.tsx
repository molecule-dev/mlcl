import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface Job {
  id: string
  title: string
  department?: string | null
  location?: string | null
  status: 'open' | 'filled' | 'paused' | 'closed' | 'draft'
  applicants_count?: number
  days_open?: number
  by_stage?: Partial<{
    sourced: number
    screening: number
    interview: number
    offer: number
    hired: number
  }>
}

const STATUS_COLOR: Record<string, string> = {
  get open() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 15),
      getClassMap().textColor('success'),
    )
  },
  get filled() {
    return getClassMap().cn(getClassMap().bgColor('info', 15), getClassMap().textColor('info'))
  },
  get paused() {
    return getClassMap().cn(
      getClassMap().bgColor('warning', 15),
      getClassMap().textColor('warning'),
    )
  },
  get closed() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textDecoration('line-through'),
    )
  },
  get draft() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
}

const STATUS_DEFAULT_LABEL: Record<string, string> = {
  open: 'Open',
  filled: 'Filled',
  paused: 'Paused',
  closed: 'Closed',
  draft: 'Draft',
}

export function Jobs() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [jobs, setJobs] = useState<Job[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/jobs')
      .then((res) => {
        if (!cancelled) setJobs(unwrapList<Job>(res))
      })
      .catch(() => {
        if (!cancelled) setError(t('jobs.loadError', {}, { defaultValue: 'Failed to load jobs.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  return (
    <div
      data-mol-id="page-jobs"
      className={cm.cn(
        cm.sp('py', 8),
        cm.sp('px', 4),
        cm.when({ from: 'md' }).sp('px', 8),
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <header className={cm.flex({ align: 'center', justify: 'between' })}>
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
          {t('jobs.heading', {}, { defaultValue: 'Jobs' })}
        </h1>
        <Link
          to="/jobs/new"
          data-mol-id="jobs-new"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('semibold'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.cornerRadius('md'),
          )}
        >
          {t('jobs.newCta', {}, { defaultValue: 'Post job' })}
        </Link>
      </header>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : jobs.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('jobs.empty', {}, { defaultValue: 'No jobs yet.' })}
        </p>
      ) : (
        <section className={cm.cn(cm.card(), cm.overflow('hidden'))}>
          <table className={cm.cn(cm.w('full'))}>
            <thead
              className={cm.cn(
                cm.bgColor('surface-container'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wide'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <tr>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                  {t('jobs.col.title', {}, { defaultValue: 'Job' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                  {t('jobs.col.department', {}, { defaultValue: 'Dept' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                  {t('form.location', {}, { defaultValue: 'Location' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                  {t('jobs.col.applicants', {}, { defaultValue: 'Applicants' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                  {t('jobs.col.stages', {}, { defaultValue: 'By stage' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('left'))}>
                  {t('nav.status', {}, { defaultValue: 'Status' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textAlign('right'))}>
                  {t('jobs.col.daysOpen', {}, { defaultValue: 'Days open' })}
                </th>
              </tr>
            </thead>
            <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant'))}>
              {jobs.map((j) => {
                const stage = j.by_stage ?? {}
                return (
                  <tr
                    key={j.id}
                    data-mol-id="jobs-row"
                    className={cm.cn(cm.when({ on: 'hover' }).bgColor('surface-container'))}
                  >
                    <td
                      className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.fontWeight('semibold'))}
                    >
                      <Link
                        to={`/jobs/${j.id}`}
                        data-mol-id="jobs-row-link"
                        className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'))}
                      >
                        {j.title}
                      </Link>
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textSize('sm'))}>
                      {j.department ?? '\u2014'}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {j.location ?? '\u2014'}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textAlign('right'),
                        cm.tabularNumbers,
                        cm.fontWeight('semibold'),
                      )}
                    >
                      {j.applicants_count ?? 0}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                      )}
                    >
                      {stage.sourced ?? 0}
                      {'\u00b7'}
                      {stage.screening ?? 0}
                      {'\u00b7'}
                      {stage.interview ?? 0}
                      {'\u00b7'}
                      {stage.offer ?? 0}
                      {'\u00b7'}
                      {stage.hired ?? 0}
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.roundedFull,
                          STATUS_COLOR[j.status] ?? STATUS_COLOR.draft,
                        )}
                      >
                        {t(
                          `jobDetail.status.${j.status}`,
                          {},
                          { defaultValue: STATUS_DEFAULT_LABEL[j.status] ?? j.status },
                        )}
                      </span>
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textAlign('right'),
                        cm.tabularNumbers,
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {j.days_open ?? 0}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}
