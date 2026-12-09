import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { CompanyProfile } from '../components/CompanyProfileCard.js'
import type { JobListing } from '../components/JobListingRow.js'
import { JobListingRow } from '../components/JobListingRow.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

export function CompanyDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [company, setCompany] = useState<CompanyProfile | null>(null)
  const [jobs, setJobs] = useState<JobListing[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get(`/api/companies/${id}`).catch(() => null),
      http
        .get(`/api/jobs?company_id=${encodeURIComponent(id)}&status=published&limit=50`)
        .catch(() => null),
    ])
      .then(([cRes, jRes]) => {
        if (cancelled) return
        setCompany(unwrapSingle<CompanyProfile>(cRes))
        setJobs(unwrapList<JobListing>(jRes))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id])

  if (loading) {
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
        {t('companyDetail.loading', {}, { defaultValue: 'Loading\u2026' })}
      </div>
    )
  }
  if (!company) {
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.stack(4))}>
        <p className={cm.cn(cm.textColor('error'), cm.fontWeight('semibold'))}>
          {t('companyDetail.notFound', {}, { defaultValue: 'Company not found.' })}
        </p>
        <Link
          to="/companies"
          className={cm.cn(
            cm.textColor('primary'),
            cm.fontWeight('bold'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('companyDetail.backToCompanies', {}, { defaultValue: '\u2190 Back to companies' })}
        </Link>
      </div>
    )
  }

  const initial = (company.name || '?').slice(0, 1).toUpperCase()

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.stack(8))}>
      <div className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
        <Link
          to="/companies"
          className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'), cm.transition('colors'))}
        >
          {t('companyDetail.crumbs', {}, { defaultValue: 'Companies' })}
        </Link>
        <span className={cm.cn(cm.sp('mx', 2), cm.opacity(50))}>/</span>
        <span className={cm.cn(cm.textColor('on-surface'), cm.fontWeight('semibold'))}>
          {company.name}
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
            cm.h(80),
            cm.w(80),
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
            cm.flex({ align: 'start', gap: 'lg', wrap: 'wrap' }),
          )}
        >
          {company.logo_url ? (
            <img
              src={company.logo_url}
              alt=""
              className={cm.cn(
                cm.h(24),
                cm.w(24),
                cm.flexShrink(0),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface'),
                cm.objectFit('cover'),
                cm.shadow('md'),
              )}
            />
          ) : (
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.display('grid'),
                cm.h(24),
                cm.w(24),
                cm.flexShrink(0),
                cm.placeItems('center'),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface', 15),
                cm.backdropBlur('md'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 20),
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
              )}
            >
              {initial}
            </span>
          )}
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
              {company.industry ??
                t('companyDetail.companyEyebrow', {}, { defaultValue: 'Featured employer' })}
            </p>
            <h1
              className={cm.cn(
                cm.sp('mt', 1),
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {company.name}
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
              {company.location ? (
                <span
                  className={cm.cn(cm.display('inline-flex'), cm.alignItems('center'), cm.gap(1))}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                    aria-hidden="true"
                  >
                    place
                  </span>
                  {company.location}
                </span>
              ) : null}
              {company.employee_count ? (
                <>
                  <span className={cm.cn(cm.opacity(50))}>·</span>
                  <span
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.tabularNumbers,
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                      aria-hidden="true"
                    >
                      groups
                    </span>
                    {t(
                      'companyDetail.employees',
                      { count: company.employee_count.toLocaleString() },
                      { defaultValue: '{{count}} employees' },
                    )}
                  </span>
                </>
              ) : null}
              {company.website ? (
                <>
                  <span className={cm.cn(cm.opacity(50))}>·</span>
                  <a
                    href={company.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.underlineOffset(2),
                      cm.when({ on: 'hover' }).textDecoration('underline'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                      aria-hidden="true"
                    >
                      language
                    </span>
                    {t('companyDetail.websiteLabel', {}, { defaultValue: 'Website' })}
                  </a>
                </>
              ) : null}
            </div>
            {company.description ? (
              <p
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.maxW('2xl'),
                  cm.textSize('base'),
                  cm.lineHeight('relaxed'),
                  cm.textColor('white', 85),
                )}
              >
                {company.description}
              </p>
            ) : null}
          </div>
        </div>
      </header>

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
              'companyDetail.openRolesHeading',
              { count: jobs.length },
              { defaultValue: 'Open roles ({{count}})' },
            )}
          </h2>
        </header>
        {jobs.length === 0 ? (
          <p
            className={cm.cn(
              cm.sp('py', 8),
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
              'companyDetail.openRolesEmpty',
              { name: company.name },
              {
                defaultValue:
                  '{{name}} isn\u2019t hiring publicly right now \u2014 follow to get notified.',
              },
            )}
          </p>
        ) : (
          <ul className={cm.stack(3)}>
            {jobs.map((j) => (
              <li key={j.id}>
                <JobListingRow job={{ ...j, company_name: company.name }} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
