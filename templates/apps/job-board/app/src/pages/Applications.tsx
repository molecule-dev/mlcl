import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import type { TranslateFunction } from '@molecule/app-i18n'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import type { ApplicationStatus } from '../components/ApplicationStatusPill.js'
import { ApplicationStatusPill } from '../components/ApplicationStatusPill.js'
import { unwrapList } from '../lib/unwrap.js'

interface ApplicationRow {
  id: string
  job_id: string
  applicant_id?: string
  status: string
  resume_url?: string | null
  created_at?: string
  job?: { id: string; title: string; company_name?: string }
}

const STATUS_OPTIONS: Array<{ value: '' | ApplicationStatus; defaultLabel: string }> = [
  { value: '', defaultLabel: 'All' },
  { value: 'submitted', defaultLabel: 'Applied' },
  { value: 'reviewing', defaultLabel: 'Reviewing' },
  { value: 'interview', defaultLabel: 'Interview' },
  { value: 'offered', defaultLabel: 'Offered' },
  { value: 'rejected', defaultLabel: 'Rejected' },
]

const VISIBLE_PIPELINE: ApplicationStatus[] = ['submitted', 'reviewing', 'interview', 'offered']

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

function relativeTime(t: TranslateFunction, iso?: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const diffH = Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60))
  if (diffH < 1) return t('timeAgo.justNow', {}, { defaultValue: 'just now' })
  if (diffH < 24) return t('timeAgo.hours', { count: diffH }, { defaultValue: '{{count}}h ago' })
  return t('timeAgo.days', { count: Math.floor(diffH / 24) }, { defaultValue: '{{count}}d ago' })
}

export function Applications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [apps, setApps] = useState<ApplicationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [filter, setFilter] = useState<'' | ApplicationStatus>('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError(false)
    const params = new URLSearchParams({ limit: '50' })
    if (filter) params.set('status', filter === 'reviewing' ? 'reviewed' : filter)
    http
      .get(`/api/applications?${params.toString()}`)
      .then((res) => {
        if (cancelled) return
        setApps(unwrapList<ApplicationRow>(res))
      })
      .catch(() => {
        if (!cancelled) {
          setApps([])
          setLoadError(true)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, filter, reloadKey])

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
  apps.forEach((a) => {
    const s = normalizeStatus(a.status)
    counts[s] = (counts[s] ?? 0) + 1
  })

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.stack(8))}>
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
            {t('applications.eyebrow', {}, { defaultValue: 'Your pipeline' })}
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
            {t('applications.heading', {}, { defaultValue: 'My applications' })}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'applications.subheading',
              {},
              {
                defaultValue:
                  'Every role you\u2019ve applied to, in motion. Filter by stage to focus.',
              },
            )}
          </p>
        </div>
        <Link
          to="/jobs"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
            search
          </span>
          {t('applications.findMore', {}, { defaultValue: 'Find more roles' })}
        </Link>
      </header>

      <section className={cm.grid({ cols: 4, gap: 'md' })}>
        {VISIBLE_PIPELINE.map((stage) => (
          <div
            key={stage}
            className={cm.cn(
              cm.sp('p', 5),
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
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.tabularNumbers,
                  cm.textColor('on-surface'),
                )}
              >
                {counts[stage]}
              </span>
            </div>
            <p
              className={cm.cn(
                cm.sp('mt', 2),
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                `applications.kpi.${stage}`,
                {},
                {
                  defaultValue:
                    stage === 'submitted'
                      ? 'Awaiting first review'
                      : stage === 'reviewing'
                        ? 'Under hiring-team review'
                        : stage === 'interview'
                          ? 'In interview rounds'
                          : 'Offers extended',
                },
              )}
            </p>
          </div>
        ))}
      </section>

      <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
        <span
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('applications.filterLabel', {}, { defaultValue: 'Filter' })}
        </span>
        {STATUS_OPTIONS.map((o) => (
          <button
            key={o.value || 'all'}
            type="button"
            onClick={() => setFilter(o.value)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.textSize('xs'),
              cm.minH({ px: 40 }),
              cm.cornerRadius('full'),
              cm.fontWeight('bold'),
              cm.transition('all'),
              filter === o.value
                ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                : cm.cn(
                    cm.bgColor('surface-container-low'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                  ),
            )}
          >
            {t(`applications.filter.${o.value || 'all'}`, {}, { defaultValue: o.defaultLabel })}
          </button>
        ))}
      </div>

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
        {loading ? (
          <p
            className={cm.cn(
              cm.sp('py', 12),
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('applications.loading', {}, { defaultValue: 'Loading\u2026' })}
          </p>
        ) : loadError ? (
          <LoadErrorBanner
            message={t(
              'applications.loadError',
              {},
              { defaultValue: 'Applications could not be loaded \u2014 check your connection.' },
            )}
            onRetry={() => {
              setReloadKey((k) => k + 1)
            }}
          />
        ) : apps.length === 0 ? (
          <div className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textSize('sm'), cm.stack(3))}>
            <p className={cm.cn(cm.textColor('on-surface-variant'))}>
              {t(
                'applications.empty',
                {},
                {
                  defaultValue: 'No applications yet \u2014 the right role is one apply away.',
                },
              )}
            </p>
            <Link
              to="/jobs"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.minH({ px: 32 }),
                cm.alignItems('center'),
                cm.textColor('primary'),
                cm.fontWeight('bold'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('applications.emptyCta', {}, { defaultValue: 'Browse roles \u2192' })}
            </Link>
          </div>
        ) : (
          <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 20))}>
            {apps.map((a) => {
              const s = normalizeStatus(a.status)
              return (
                <li
                  key={a.id}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 4),
                    cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                  )}
                >
                  <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                    <Link
                      to={a.job?.id ? `/jobs/${a.job.id}` : `/jobs/${a.job_id}`}
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.letterSpacing('tight'),
                        cm.textColor('on-surface'),
                        cm.when({ on: 'hover' }).textColor('primary'),
                        cm.transition('colors'),
                      )}
                    >
                      {a.job?.title ||
                        t(
                          'applications.untitledRole',
                          { id: a.job_id },
                          { defaultValue: 'Role #{{id}}' },
                        )}
                    </Link>
                    {a.job?.company_name ? (
                      <p
                        className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}
                        style={{ color: 'var(--color-company)' }}
                      >
                        {a.job.company_name}
                      </p>
                    ) : null}
                  </div>
                  <ApplicationStatusPill status={s} size="xs" />
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                      cm.tabularNumbers,
                    )}
                  >
                    {relativeTime(t, a.created_at)}
                  </span>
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
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
