/**
 * Editorial job-listing row — company-initial logo square (Placement cyan
 * gradient), title, company line, salary in tabular-nums, location/type
 * meta row, status pill cluster, tag chips, hover-lift transition.
 *
 * Translated from personal-finance's AccountRecentTransactions row pattern
 * + DESIGN.md "Job Card (List View)" anatomy (border-l-4, salary in tabular
 * nums, tag pills). Used on the Jobs list and the Dashboard recent-jobs
 * section.
 */
import { Link } from 'react-router'

import type { TranslateFunction } from '@molecule/app-i18n'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatSalary, type NumericLike } from '../lib/format.js'
import type { ApplicationStatus } from './ApplicationStatusPill.js'
import { ApplicationStatusPill } from './ApplicationStatusPill.js'

export interface JobListing {
  id: string
  title: string
  company_id?: string
  company_name?: string
  location?: string | null
  type?: string
  /** Postgres NUMERIC serializes as a string ("120000.0000") — coerce before formatting. */
  salary_min?: NumericLike
  salary_max?: NumericLike
  status?: string
  tags?: string[]
  created_at?: string
  application_count?: number
}

interface JobListingRowProps {
  job: JobListing
  /** Optional override badges (defaults to derived from status / created_at). */
  badges?: ApplicationStatus[]
  /** Hide the "Apply" CTA when used in employer / dashboard contexts. */
  hideApplyCta?: boolean
}

function formatRelative(t: TranslateFunction, iso?: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const diffH = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60))
  if (diffH < 1) return t('timeAgo.justNow', {}, { defaultValue: 'just now' })
  if (diffH < 24) return t('timeAgo.hours', { count: diffH }, { defaultValue: '{{count}}h ago' })
  const diffD = Math.floor(diffH / 24)
  if (diffD < 7) return t('timeAgo.days', { count: diffD }, { defaultValue: '{{count}}d ago' })
  return t('timeAgo.weeks', { count: Math.floor(diffD / 7) }, { defaultValue: '{{count}}w ago' })
}

export function JobListingRow({ job, badges, hideApplyCta }: JobListingRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const initial = (job.company_name || job.title).slice(0, 1).toUpperCase()
  const salary = formatSalary(job.salary_min, job.salary_max)
  const relative = formatRelative(t, job.created_at)

  const derivedBadges: ApplicationStatus[] = badges ?? deriveBadges(job)

  return (
    <Link
      to={`/jobs/${job.id}`}
      className={cm.cn(
        cm.sp('p', 5),
        'group',
        cm.display('block'),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 20),
        cm.borderWidth(4, 'left'),
        cm.borderColor('transparent', 'left'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.when({ on: 'hover' }).borderColor('primary', 'left'),
        cm.transition('all'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'start', gap: 'md', wrap: 'wrap' }))}>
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
            cm.fontWeight('extrabold'),
            cm.textColor('on-primary'),
            cm.textSize('lg'),
            cm.shadow('md'),
            cm.shadowColor('primary', 20),
          )}
        >
          {initial}
        </span>

        <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}>
            <h3
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.when({ group: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {job.title}
            </h3>
            {derivedBadges.map((b) => (
              <ApplicationStatusPill key={b} status={b} size="xs" />
            ))}
          </div>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span style={{ color: 'var(--color-company)' }}>
              {job.company_name ??
                job.company_id ??
                t('form.company', {}, { defaultValue: 'Company' })}
            </span>
            <span className={cm.cn(cm.sp('mx', 2), cm.opacity(50))}>·</span>
            <span>{job.location || t('jobListingRow.remote', {}, { defaultValue: 'Remote' })}</span>
            {job.type ? (
              <>
                <span className={cm.cn(cm.sp('mx', 2), cm.opacity(50))}>·</span>
                <span className={cm.cn(cm.textTransform('capitalize'))}>
                  {job.type.replace(/_/g, '-').replace('-', ' ')}
                </span>
              </>
            ) : null}
          </p>
          {salary ? (
            <p
              className={cm.cn(
                cm.sp('mt', 2),
                cm.textSize('base'),
                cm.fontWeight('bold'),
                cm.tabularNumbers,
              )}
              style={{ color: 'var(--color-salary)' }}
            >
              {salary}
            </p>
          ) : null}
          {Array.isArray(job.tags) && job.tags.length > 0 ? (
            <div
              className={cm.cn(cm.sp('mt', 3), cm.display('flex'), cm.flexWrap('wrap'), cm.gap(2))}
            >
              {job.tags.slice(0, 6).map((tag) => (
                <span
                  key={tag}
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary', 10),
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('bold'),
                    cm.textColor('primary'),
                  )}
                >
                  {tag}
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'end', gap: 'xs' }),
            cm.flexShrink(0),
          )}
        >
          {relative ? (
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {relative}
            </span>
          ) : null}
          {typeof job.application_count === 'number' ? (
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface-variant'),
                cm.tabularNumbers,
              )}
            >
              {t(
                'jobListingRow.applicants',
                { count: job.application_count },
                { defaultValue: '{{count}} applicants' },
              )}
            </span>
          ) : null}
          {!hideApplyCta ? (
            <span
              className={cm.cn(
                cm.sp('mt', 1),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.cornerRadius('lg'),
                cm.bgColor('primary', 10),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textColor('primary'),
                cm.when({ group: 'hover' }).bgColor('primary'),
                cm.when({ group: 'hover' }).textColor('on-primary'),
                cm.transition('colors'),
              )}
            >
              {t('jobListingRow.apply', {}, { defaultValue: 'Apply' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
                arrow_forward
              </span>
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  )
}

function deriveBadges(job: JobListing): ApplicationStatus[] {
  const out: ApplicationStatus[] = []
  if (job.status === 'closed') out.push('closed')
  if (job.status === 'published' || job.status === 'active') out.push('active')
  if (typeof job.created_at === 'string') {
    const ageH = (Date.now() - new Date(job.created_at).getTime()) / (1000 * 60 * 60)
    if (ageH < 48 && out[0] !== 'closed') out.push('new')
  }
  return out
}
