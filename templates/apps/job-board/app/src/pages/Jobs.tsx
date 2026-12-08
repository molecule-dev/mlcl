import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import type { JobListing } from '../components/JobListingRow.js'
import { JobListingRow } from '../components/JobListingRow.js'
import { unwrapList } from '../lib/unwrap.js'

const JOB_TYPES = [
  { value: '', defaultLabel: 'All types' },
  { value: 'full_time', defaultLabel: 'Full-time' },
  { value: 'part_time', defaultLabel: 'Part-time' },
  { value: 'contract', defaultLabel: 'Contract' },
  { value: 'internship', defaultLabel: 'Internship' },
] as const

export function Jobs() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [jobs, setJobs] = useState<JobListing[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [locationFilter, setLocationFilter] = useState('')
  const [salaryMin, setSalaryMin] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError(false)
    const params = new URLSearchParams({ limit: '50' })
    if (typeFilter) params.set('type', typeFilter)
    if (locationFilter) params.set('location', locationFilter)
    if (salaryMin) params.set('salary_min', salaryMin)
    // Both public-board paths apply the SAME structured filters — attach them to
    // the search URL too. Previously the search path received only the query
    // text, so type/location/min-salary were silently dropped whenever the user
    // typed a keyword. Both endpoints now return a bare job list.
    const url = searchQuery.trim()
      ? `/api/jobs/search?q=${encodeURIComponent(searchQuery.trim())}&${params.toString()}`
      : `/api/jobs/published?${params.toString()}`
    http
      .get(url)
      .then((res) => {
        if (!cancelled) setJobs(unwrapList<JobListing>(res))
      })
      .catch(() => {
        if (!cancelled) {
          setJobs([])
          setLoadError(true)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, searchQuery, typeFilter, locationFilter, salaryMin, reloadKey])

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const form = e.currentTarget as HTMLFormElement
    const data = new FormData(form)
    setSearchQuery(String(data.get('q') ?? ''))
    setLocationFilter(String(data.get('location') ?? ''))
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.stack(8))}>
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
            cm.h(64),
            cm.w(64),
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
        <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 70),
            )}
          >
            {t('jobs.eyebrow', {}, { defaultValue: 'Search the board' })}
          </p>
          <h1
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('jobs.heading', {}, { defaultValue: 'Find your next role.' })}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 3),
              cm.maxW('xl'),
              cm.textSize('base'),
              cm.fontWeight('medium'),
              cm.textColor('white', 85),
            )}
          >
            {t(
              'jobs.subheading',
              {},
              {
                defaultValue:
                  'Filter by skills, salary, and location. Saved searches keep new matches in your inbox.',
              },
            )}
          </p>

          <form
            onSubmit={handleSubmit}
            className={cm.cn(
              cm.sp('mt', 6),
              cm.sp('p', 2),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.gap(2),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 20),
              cm.when({ from: 'md' }).flexDirection('row'),
              cm.when({ from: 'md' }).alignItems('center'),
            )}
          >
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexFactor(1),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 3),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 20 }),
                  cm.textColor('white', 80),
                )}
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                name="q"
                defaultValue={searchQuery}
                placeholder={t(
                  'jobs.searchPlaceholder',
                  {},
                  { defaultValue: 'Job title, skill, or keyword' },
                )}
                className={cm.cn(
                  cm.w('full'),
                  cm.bgColor('transparent'),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('white'),
                  cm.when({ part: 'placeholder' }).textColor('white', 60),
                  cm.outline('none'),
                )}
              />
            </div>
            <div
              className={cm.cn(
                cm.display('hidden'),
                cm.h(8),
                cm.w('px'),
                cm.bgColor('surface', 20),
                cm.when({ from: 'md' }).display('block'),
              )}
            />
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexFactor(1),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 3),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 20 }),
                  cm.textColor('white', 80),
                )}
                aria-hidden="true"
              >
                place
              </span>
              <input
                type="text"
                name="location"
                defaultValue={locationFilter}
                placeholder={t(
                  'jobs.locationPlaceholder',
                  {},
                  { defaultValue: 'City, region, or remote' },
                )}
                className={cm.cn(
                  cm.w('full'),
                  cm.bgColor('transparent'),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('white'),
                  cm.when({ part: 'placeholder' }).textColor('white', 60),
                  cm.outline('none'),
                )}
              />
            </div>
            <button
              type="submit"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
              )}
            >
              {t('common.search', {}, { defaultValue: 'Search' })}
            </button>
          </form>
        </div>
      </header>

      <div
        className={cm.cn(cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }), cm.textSize('sm'))}
      >
        <span
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('jobs.filterLabel', {}, { defaultValue: 'Filter' })}
        </span>
        <div className={cm.cn(cm.display('flex'), cm.flexWrap('wrap'), cm.gap(2))}>
          {JOB_TYPES.map((jt) => (
            <button
              key={jt.value}
              type="button"
              onClick={() => setTypeFilter(jt.value)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.minH({ px: 40 }),
                cm.cornerRadius('full'),
                cm.fontWeight('bold'),
                cm.transition('all'),
                typeFilter === jt.value
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                  : cm.cn(
                      cm.bgColor('surface-container-low'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                    ),
              )}
            >
              {t(
                `jobs.type.${jt.value.replace('_', '-') || 'all'}`,
                {},
                { defaultValue: jt.defaultLabel },
              )}
            </button>
          ))}
        </div>
        <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 16 }),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            payments
          </span>
          <input
            type="number"
            value={salaryMin}
            onChange={(e) => setSalaryMin(e.target.value)}
            placeholder={t('jobs.minSalaryPlaceholder', {}, { defaultValue: 'Min salary' })}
            className={cm.cn(
              cm.sp('px', 3),
              cm.textSize('sm'),
              cm.minH({ px: 40 }),
              cm.w(32),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.bgColor('surface-container-lowest'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              cm.outline('none'),
              cm.when({ on: 'focus' }).borderColor('primary'),
            )}
          />
        </div>
      </div>

      <section>
        <header className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}>
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t(
              'jobs.resultsHeading',
              { count: jobs.length },
              { defaultValue: '{{count}} matching roles' },
            )}
          </h2>
        </header>
        {loading ? (
          <p
            className={cm.cn(
              cm.sp('py', 8),
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('jobs.loading', {}, { defaultValue: 'Loading\u2026' })}
          </p>
        ) : loadError ? (
          <LoadErrorBanner
            message={t(
              'jobs.loadError',
              {},
              { defaultValue: 'Roles could not be loaded \u2014 check your connection.' },
            )}
            onRetry={() => {
              setReloadKey((k) => k + 1)
            }}
          />
        ) : jobs.length === 0 ? (
          <p
            className={cm.cn(
              cm.sp('py', 12),
              cm.textCenter,
              cm.textSize('sm'),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('outline-variant', undefined, 30),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'jobs.empty',
              {},
              { defaultValue: 'No roles match your filters \u2014 try widening the search.' },
            )}
          </p>
        ) : (
          <ul className={cm.stack(3)}>
            {jobs.map((j) => (
              <li key={j.id}>
                <JobListingRow job={j} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
