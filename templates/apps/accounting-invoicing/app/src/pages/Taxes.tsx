import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapSingle } from '../lib/unwrap.js'

const DAY_MS = 86_400_000

interface JurisdictionRow {
  jurisdiction: string
  rate_pct: number
  collected_cents: number
  remitted_cents: number
}

interface QuarterlyEstimate {
  quarter: string
  due_date: string
  estimated_cents: number
  paid_cents: number
  status: 'paid' | 'due' | 'upcoming'
}

interface FilingItem {
  id: string
  description: string
  due_date: string
  done: boolean
}

interface TaxesResponse {
  collected_cents: number
  owed_cents: number
  estimated_cents: number
  deductible_cents: number
  by_jurisdiction: JurisdictionRow[]
  deductibles_breakdown: { category: string; amount_cents: number }[]
  quarterly_estimates: QuarterlyEstimate[]
  filing_checklist: FilingItem[]
}

const ESTIMATE_COLOR: Record<QuarterlyEstimate['status'], string> = {
  get paid() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 15),
      getClassMap().textColor('success'),
    )
  },
  get due() {
    return getClassMap().cn(getClassMap().bgColor('error', 15), getClassMap().textColor('error'))
  },
  get upcoming() {
    return getClassMap().cn(getClassMap().bgColor('info', 15), getClassMap().textColor('info'))
  },
}

function fmtUsd(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function Taxes() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [data, setData] = useState<TaxesResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/reports/taxes')
      .then((res) => {
        if (cancelled) return
        setData(unwrapSingle<TaxesResponse>(res))
        track({ name: 'report.generated', properties: { report: 'taxes' } })
      })
      .catch(() => {
        if (!cancelled)
          setError(t('taxes.loadError', {}, { defaultValue: 'Failed to load tax summary.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  if (loading)
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  if (error || !data)
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('error'))}>
        {error ?? t('taxes.empty', {}, { defaultValue: 'No data.' })}
      </div>
    )

  const totalDeductible = data.deductibles_breakdown.reduce((acc, d) => acc + d.amount_cents, 0)
  const maxJurisdiction = Math.max(...data.by_jurisdiction.map((j) => j.collected_cents), 1)

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(6, 'vertical'))}>
      <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
        {t('taxes.heading', {}, { defaultValue: 'Taxes' })}
      </h1>

      <div className={cm.grid({ cols: 4, gap: 'md' })}>
        <Stat
          label={t('taxes.kpi.collected', {}, { defaultValue: 'Sales tax collected' })}
          value={fmtUsd(data.collected_cents)}
        />
        <Stat
          label={t('taxes.kpi.owed', {}, { defaultValue: 'Owed' })}
          value={fmtUsd(data.owed_cents)}
        />
        <Stat
          label={t('taxes.kpi.estimated', {}, { defaultValue: 'Est. quarterly' })}
          value={fmtUsd(data.estimated_cents)}
        />
        <Stat
          label={t('taxes.kpi.deductible', {}, { defaultValue: 'Deductible expenses' })}
          value={fmtUsd(data.deductible_cents)}
        />
      </div>

      <section className={cm.cn(cm.card(), cm.sp('p', 6))}>
        <h2 className={cm.cn(cm.sectionHeading, cm.sp('mb', 4))}>
          {t('taxes.byJurisdictionHeading', {}, { defaultValue: 'Sales tax by jurisdiction' })}
        </h2>
        <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
          {data.by_jurisdiction.map((j) => {
            const pct = (j.collected_cents / maxJurisdiction) * 100
            const remittedPct =
              j.collected_cents > 0 ? (j.remitted_cents / j.collected_cents) * 100 : 0
            return (
              <li key={j.jurisdiction}>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.textSize('sm'),
                    cm.sp('mb', 1),
                  )}
                >
                  <span className={cm.fontWeight('medium')}>
                    {j.jurisdiction}{' '}
                    <span className={cm.textColor('on-surface-variant')}>
                      ({j.rate_pct.toFixed(2)}%)
                    </span>
                  </span>
                  <span className={cm.cn(cm.tabularNumbers, cm.textColor('on-surface-variant'))}>
                    {fmtUsd(j.remitted_cents)} / {fmtUsd(j.collected_cents)}{' '}
                    {t(
                      'taxes.remittedPct',
                      { pct: remittedPct.toFixed(0) },
                      { defaultValue: '({{pct}}% remitted)' },
                    )}
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.h(2),
                    cm.roundedFull,
                    cm.bgColor('surface-container'),
                    cm.overflow('hidden'),
                  )}
                >
                  <div
                    className={cm.cn(cm.h('full'), cm.bgColor('primary'), cm.roundedFull)}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </li>
            )
          })}
        </ul>
      </section>

      <div className={cm.cn(cm.grid({ cols: 12, gap: 'md' }))}>
        <section
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(7),
            cm.card(),
            cm.sp('p', 6),
          )}
        >
          <h2 className={cm.cn(cm.sectionHeading, cm.sp('mb', 4))}>
            {t('taxes.estimatesHeading', {}, { defaultValue: 'Quarterly estimates' })}
          </h2>
          <table className={cm.cn(cm.w('full'))}>
            <thead
              className={cm.cn(
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wide'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <tr>
                <th className={cm.cn(cm.sp('py', 2), cm.textAlign('left'))}>
                  {t('taxes.col.quarter', {}, { defaultValue: 'Quarter' })}
                </th>
                <th className={cm.cn(cm.sp('py', 2), cm.textAlign('left'))}>
                  {t('form.due', {}, { defaultValue: 'Due' })}
                </th>
                <th className={cm.cn(cm.sp('py', 2), cm.textAlign('right'))}>
                  {t('taxes.col.estimated', {}, { defaultValue: 'Estimated' })}
                </th>
                <th className={cm.cn(cm.sp('py', 2), cm.textAlign('right'))}>
                  {t('taxes.col.paid', {}, { defaultValue: 'Paid' })}
                </th>
                <th className={cm.cn(cm.sp('py', 2), cm.textAlign('left'))}>
                  {t('nav.status', {}, { defaultValue: 'Status' })}
                </th>
              </tr>
            </thead>
            <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant'))}>
              {data.quarterly_estimates.map((q) => (
                <tr key={q.quarter}>
                  <td className={cm.cn(cm.sp('py', 2), cm.fontWeight('medium'))}>{q.quarter}</td>
                  <td
                    className={cm.cn(
                      cm.sp('py', 2),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {fmtDate(q.due_date)}
                  </td>
                  <td className={cm.cn(cm.sp('py', 2), cm.textAlign('right'), cm.tabularNumbers)}>
                    {fmtUsd(q.estimated_cents)}
                  </td>
                  <td
                    className={cm.cn(
                      cm.sp('py', 2),
                      cm.textAlign('right'),
                      cm.tabularNumbers,
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {fmtUsd(q.paid_cents)}
                  </td>
                  <td className={cm.cn(cm.sp('py', 2))}>
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.roundedFull,
                        ESTIMATE_COLOR[q.status],
                      )}
                    >
                      {q.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(5),
            cm.card(),
            cm.sp('p', 6),
          )}
        >
          <h2 className={cm.cn(cm.sectionHeading, cm.sp('mb', 4))}>
            {t('taxes.deductiblesHeading', {}, { defaultValue: 'Deductibles by category' })}
          </h2>
          <ul className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
            {data.deductibles_breakdown.map((d) => {
              const pct = totalDeductible > 0 ? (d.amount_cents / totalDeductible) * 100 : 0
              return (
                <li key={d.category}>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.textSize('sm'),
                      cm.sp('mb', 1),
                    )}
                  >
                    <span className={cm.fontWeight('medium')}>{d.category}</span>
                    <span className={cm.cn(cm.tabularNumbers, cm.textColor('on-surface-variant'))}>
                      {fmtUsd(d.amount_cents)} ({pct.toFixed(0)}%)
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.h(2),
                      cm.roundedFull,
                      cm.bgColor('surface-container'),
                      cm.overflow('hidden'),
                    )}
                  >
                    <div
                      className={cm.cn(cm.h('full'), cm.bgColor('secondary'), cm.roundedFull)}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      </div>

      <section className={cm.cn(cm.card(), cm.sp('p', 6))}>
        <h2 className={cm.cn(cm.sectionHeading, cm.sp('mb', 4))}>
          {t('taxes.checklistHeading', {}, { defaultValue: 'Filing checklist' })}
        </h2>
        {data.filing_checklist.length === 0 ? (
          <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('taxes.checklistEmpty', {}, { defaultValue: 'No filings due right now.' })}
          </p>
        ) : null}
        <ul className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
          {data.filing_checklist.map((item) => (
            <li
              key={item.id}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('py', 2),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('outline-variant'),
                cm.when({ last: true }).borderWidth(0, 'bottom'),
              )}
            >
              <label
                className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.cursor('pointer'))}
              >
                <input
                  type="checkbox"
                  checked={item.done}
                  readOnly
                  className={cm.cn(cm.h(4), cm.w(4))}
                />
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    item.done
                      ? cm.cn(cm.textDecoration('line-through'), cm.textColor('on-surface-variant'))
                      : '',
                  )}
                >
                  {item.description}
                </span>
              </label>
              <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {fmtDate(item.due_date)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className={cm.cn(cm.grid({ cols: 12, gap: 'md' }))}>
        <UpcomingDeadlines estimates={data.quarterly_estimates} />
        <QuickLinks />
      </div>
    </div>
  )
}

/**
 * "Upcoming deadlines" — unpaid/unfiled quarterly estimates with their due
 * dates rendered as month/day tiles, soonest first (the design's deadline
 * rail). Paid and already-passed filings drop off.
 */
function UpcomingDeadlines({ estimates }: { estimates: QuarterlyEstimate[] }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const now = new Date()
  const upcoming = estimates
    .filter((q) => q.status !== 'paid' && Date.parse(q.due_date) >= now.getTime() - DAY_MS)
    .sort((a, b) => Date.parse(a.due_date) - Date.parse(b.due_date))
    .slice(0, 3)

  return (
    <section
      className={cm.cn(
        cm.columnSpan(12),
        cm.when({ from: 'lg' }).columnSpan(7),
        cm.card(),
        cm.sp('p', 6),
      )}
      aria-labelledby="taxes-deadlines"
    >
      <h2 id="taxes-deadlines" className={cm.cn(cm.sectionHeading, cm.sp('mb', 4))}>
        {t('taxes.deadlinesHeading', {}, { defaultValue: 'Upcoming deadlines' })}
      </h2>
      {upcoming.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('taxes.deadlinesEmpty', {}, { defaultValue: 'No filings due right now.' })}
        </p>
      ) : (
        <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
          {upcoming.map((q) => {
            const due = new Date(q.due_date)
            return (
              <li key={q.quarter} className={cm.flex({ align: 'center', gap: 'md' })}>
                <div
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container'),
                    cm.textAlign('center'),
                    cm.minW({ rem: 3.5 }),
                  )}
                  aria-hidden="true"
                >
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {due.toLocaleDateString(undefined, { month: 'short' })}
                  </p>
                  <p className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.tabularNumbers)}>
                    {due.getUTCDate()}
                  </p>
                </div>
                <div>
                  <p className={cm.cn(cm.fontWeight('semibold'), cm.textSize('sm'))}>
                    {t(
                      'taxes.deadlineItem',
                      { quarter: q.quarter },
                      { defaultValue: '{{quarter}} estimated tax due' },
                    )}
                  </p>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'taxes.deadlineSubtitle',
                      {},
                      { defaultValue: 'Federal & state payments required.' },
                    )}
                  </p>
                </div>
                <span className={cm.sp('ml', 'auto')}>
                  <span
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.roundedFull,
                      ESTIMATE_COLOR[q.status],
                    )}
                  >
                    {q.status}
                  </span>
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

/** "Quick links" — shortcuts to the tax-related surfaces in this app. */
function QuickLinks() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const links = [
    {
      icon: 'settings',
      label: t('taxes.quickLink.settings', {}, { defaultValue: 'Tax settings' }),
      to: '/settings',
      molId: 'taxes-quick-link-settings',
    },
    {
      icon: 'assessment',
      label: t('taxes.quickLink.reports', {}, { defaultValue: 'Tax reports' }),
      to: '/reports',
      molId: 'taxes-quick-link-reports',
    },
  ]
  return (
    <section
      className={cm.cn(
        cm.columnSpan(12),
        cm.when({ from: 'lg' }).columnSpan(5),
        cm.card(),
        cm.sp('p', 6),
      )}
      aria-labelledby="taxes-quick-links"
    >
      <h2 id="taxes-quick-links" className={cm.cn(cm.sectionHeading, cm.sp('mb', 4))}>
        {t('taxes.quickLinksHeading', {}, { defaultValue: 'Quick links' })}
      </h2>
      <ul className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
        {links.map((l) => (
          <li key={l.to}>
            <Link
              to={l.to}
              data-mol-id={l.molId}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('px', 3),
                cm.sp('py', 3),
                cm.cornerRadius('md'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
              )}
            >
              <span className={cm.flex({ align: 'center', gap: 'sm' })}>
                <span
                  className={cm.cn(
                    cm.sp('p', 1),
                    cm.cornerRadius('md'),
                    cm.bgColor('surface-container'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                  aria-hidden="true"
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('base'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {l.icon}
                  </span>
                </span>
                <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>{l.label}</span>
              </span>
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize('base'),
                  cm.textColor('on-surface-variant'),
                )}
                aria-hidden="true"
              >
                chevron_right
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.card(), cm.sp('p', 5))}>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wide'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </p>
      <p
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('bold'),
          cm.sp('mt', 1),
          cm.tabularNumbers,
        )}
      >
        {value}
      </p>
    </div>
  )
}
