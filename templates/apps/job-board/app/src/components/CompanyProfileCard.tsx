/**
 * Company profile card — gradient logo square with company initial, name in
 * 2xl-extrabold, industry / location pill, employee + active-jobs stats row,
 * description clamp. Used on the Companies list and Dashboard "featured
 * companies" section.
 *
 * Translated from personal-finance's DashboardAccountOverview triad pattern
 * + DESIGN.md "Company Profile Card" anatomy (logo square, mono stats row,
 * navy industry pill).
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface CompanyProfile {
  id: string
  name: string
  logo_url?: string | null
  description?: string
  website?: string | null
  employee_count?: number | null
  contact_email?: string | null
  location?: string | null
  industry?: string | null
  active_job_count?: number
}

interface CompanyProfileCardProps {
  company: CompanyProfile
  variant?: 'compact' | 'feature'
}

export function CompanyProfileCard({ company, variant = 'compact' }: CompanyProfileCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const initial = (company.name || '?').slice(0, 1).toUpperCase()
  const isFeature = variant === 'feature'

  return (
    <Link
      to={`/companies/${company.id}`}
      className={cm.cn(
        cm.sp('p', 6),
        'group',
        cm.display('block'),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 20),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('all'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'start', gap: 'md' }))}>
        {company.logo_url ? (
          <img
            src={company.logo_url}
            alt=""
            className={cm.cn(
              cm.h(16),
              cm.w(16),
              cm.flexShrink(0),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.objectFit('cover'),
            )}
          />
        ) : (
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.flexShrink(0),
              cm.display('grid'),
              cm.placeItems('center'),
              cm.cornerRadius('xl'),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('secondary'),
              cm.fontWeight('extrabold'),
              cm.textColor('on-primary'),
              cm.shadow('md'),
              cm.shadowColor('primary', 20),
              isFeature
                ? cm.cn(cm.h(20), cm.w(20), cm.textSize('3xl'))
                : cm.cn(cm.h(16), cm.w(16), cm.textSize('2xl')),
            )}
          >
            {initial}
          </span>
        )}
        <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
          <h3
            className={cm.cn(
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
              cm.when({ group: 'hover' }).textColor('primary'),
              cm.transition('colors'),
              isFeature ? cm.textSize('2xl') : cm.textSize('xl'),
            )}
          >
            {company.name}
          </h3>
          <div
            className={cm.cn(
              cm.sp('mt', 2),
              cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }),
              cm.textSize('xs'),
            )}
          >
            {company.industry ? (
              <span
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.cornerRadius('full'),
                  cm.sp('px', 2.5),
                  cm.sp('py', 1),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-primary'),
                )}
                style={{ backgroundColor: 'var(--mol-color-secondary)' }}
              >
                {company.industry}
              </span>
            ) : null}
            {company.location ? (
              <span
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                  aria-hidden="true"
                >
                  place
                </span>
                {company.location}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {company.description ? (
        <p
          className={cm.cn(
            cm.sp('mt', 4),
            cm.lineClamp(3),
            cm.textSize('sm'),
            cm.lineHeight('relaxed'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {company.description}
        </p>
      ) : null}

      <div
        className={cm.cn(
          cm.sp('mt', 5),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(4),
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {typeof company.active_job_count === 'number' ? (
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.tabularNumbers,
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }), cm.textColor('primary'))}
              aria-hidden="true"
            >
              work
            </span>
            {t(
              'companyProfileCard.activeJobs',
              { count: company.active_job_count },
              { defaultValue: '{{count}} open roles' },
            )}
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
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
                groups
              </span>
              {t(
                'companyProfileCard.employees',
                { count: company.employee_count.toLocaleString() },
                { defaultValue: '{{count}} employees' },
              )}
            </span>
          </>
        ) : null}
      </div>
    </Link>
  )
}
