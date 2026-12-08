import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ApprovalBadge, type ApprovalStatus } from '../components/ApprovalBadge.js'
import { type ApprovalStep, ApprovalTimeline } from '../components/ApprovalTimeline.js'
import { ExpenseRow, type ExpenseRowItem } from '../components/ExpenseRow.js'
import { ListSkeleton } from '../components/ListSkeleton.js'

interface ReportDetail {
  id: string
  title: string
  status: ApprovalStatus
  total_amount_cents: number
  reimbursable_cents: number
  submitter_name: string
  submitter_role: string
  submitted_at: string
  policy_violation: string | null
  expenses: ExpenseRowItem[]
  timeline: ApprovalStep[]
}

const FALLBACK: ReportDetail = {
  id: 'r-2401',
  title: 'Berlin sales offsite',
  status: 'submitted',
  total_amount_cents: 234_550,
  reimbursable_cents: 220_300,
  submitter_name: 'Maya Okafor',
  submitter_role: 'Account Executive · Sales',
  submitted_at: '2026-04-21T09:14:00Z',
  policy_violation: 'One meal exceeds the daily $80 cap and requires manager justification.',
  expenses: [
    {
      id: 'e-1',
      merchant: 'Lufthansa LH 9020',
      category: 'travel',
      date: '2026-04-12T08:30:00Z',
      amountCents: 88_400,
      receiptUrl: null,
      status: 'submitted',
    },
    {
      id: 'e-2',
      merchant: 'Hotel Adlon Kempinski',
      category: 'lodging',
      date: '2026-04-13T22:00:00Z',
      amountCents: 92_500,
      receiptUrl: null,
      status: 'submitted',
    },
    {
      id: 'e-3',
      merchant: 'Restaurant Tim Raue',
      category: 'meals',
      date: '2026-04-14T20:48:00Z',
      amountCents: 18_650,
      receiptUrl: null,
      status: 'submitted',
    },
    {
      id: 'e-4',
      merchant: 'Berlin S-Bahn day pass',
      category: 'transport',
      date: '2026-04-14T07:15:00Z',
      amountCents: 950,
      receiptUrl: null,
      status: 'submitted',
    },
    {
      id: 'e-5',
      merchant: 'WeWork Friedrichstraße',
      category: 'supplies',
      date: '2026-04-15T11:00:00Z',
      amountCents: 34_050,
      receiptUrl: null,
      status: 'submitted',
    },
  ],
  timeline: [
    {
      id: 't-1',
      label: 'Drafted',
      actor: 'Maya Okafor',
      timestamp: 'Apr 18',
      state: 'completed',
    },
    {
      id: 't-2',
      label: 'Submitted for review',
      actor: 'Maya Okafor',
      timestamp: 'Apr 21',
      state: 'completed',
    },
    {
      id: 't-3',
      label: 'Manager review',
      actor: 'Sergei Volkov',
      timestamp: 'In progress',
      state: 'active',
      note: 'Review the policy violation flag before final approval.',
    },
    {
      id: 't-4',
      label: 'Finance reimbursement',
      timestamp: 'Pending',
      state: 'pending',
    },
  ],
}

const formatUsd = (cents: number): string =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(cents / 100)

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function Reports() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [params] = useSearchParams()
  const reportId = params.get('id')
  const [report, setReport] = useState<ReportDetail | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // No `?id=...` query param means the user landed on /reports without
    // selecting a report. Render an explicit empty state pointing at the
    // report library instead of firing a doomed GET against the placeholder
    // id (which would log a 404 in the console even though the UI handles it)
    // or showing the curated demo detail as if it were real data.
    if (!reportId || !UUID_RE.test(reportId)) {
      setReport(null)
      setNotFound(true)
      setError(null)
      return
    }
    let cancelled = false
    setNotFound(false)
    http
      .get<ReportDetail>(`/api/reports/${encodeURIComponent(reportId)}`)
      .then((response) => {
        if (cancelled) return
        const data = response?.data
        if (
          data &&
          typeof data === 'object' &&
          Array.isArray((data as ReportDetail).expenses) &&
          Array.isArray((data as ReportDetail).timeline)
        ) {
          setReport(data as ReportDetail)
        } else {
          setReport(FALLBACK)
        }
        setError(null)
      })
      .catch(() => {
        if (cancelled) return
        setReport(FALLBACK)
        setError('detail')
      })
    return () => {
      cancelled = true
    }
  }, [http, reportId])

  if (notFound) {
    return (
      <div data-mol-id="page-reports" className={cm.stack(8)}>
        <header className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          <Link
            to="/reports/list"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              arrow_back
            </span>
            {t('reports.backToList', {}, { defaultValue: 'Back to reports' })}
          </Link>
        </header>
        <div
          className={cm.cn(
            cm.sp('p', 8),
            cm.textCenter,
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('4xl'),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            description
          </span>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}
          >
            {t(
              'reports.selectPrompt',
              {},
              { defaultValue: 'Select a report from the library to see its detail.' },
            )}
          </p>
          <Link
            to="/reports/list"
            data-mol-id="reports-empty-cta"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.sp('mt', 4),
              cm.display('inline-flex'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
            )}
          >
            {t('reports.openLibrary', {}, { defaultValue: 'Open report library' })}
          </Link>
        </div>
      </div>
    )
  }

  if (report === null) {
    return (
      <div data-mol-id="page-reports" className={cm.stack(8)}>
        <div
          data-mol-id="reports-loading"
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.overflow('hidden'),
          )}
        >
          <ListSkeleton rows={6} />
        </div>
      </div>
    )
  }

  return (
    <div data-mol-id="page-reports" className={cm.stack(8)}>
      <header className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
        <Link
          to="/reports/list"
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_back
          </span>
          {t('reports.backToList', {}, { defaultValue: 'Back to reports' })}
        </Link>
        <div className={cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' })}>
          <div>
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {report.title}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {report.submitter_name} · {report.submitter_role}
            </p>
          </div>
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <ApprovalBadge status={report.status} />
            <a
              data-mol-id="report-export"
              href={`/api/reports/${encodeURIComponent(report.id)}/export.csv`}
              download={`${report.id}.csv`}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                download
              </span>
              {t('common.exportCsv', {}, { defaultValue: 'Export CSV' })}
            </a>
          </div>
        </div>
      </header>

      {error ? (
        <div
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('warning-container', 40),
            cm.textColor('on-warning-container'),
          )}
        >
          {t(
            'reports.detailFallback',
            {},
            { defaultValue: 'Live report unavailable — showing curated demo data.' },
          )}
        </div>
      ) : null}

      {report.policy_violation ? (
        <aside
          data-mol-id="policy-violation"
          className={cm.cn(
            cm.flex({ gap: 'sm', align: 'start' }),
            cm.sp('p', 4),
            cm.accentCard({ tone: 'custom' }),
            cm.cornerRadius('xl'),
            cm.bgColor({ var: '--color-status-rejected-bg' }),
            cm.textColor({ var: '--color-status-rejected-dark' }),
          )}
          style={{ ['--mol-accent' as string]: 'var(--color-status-rejected)' }}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'), cm.flexShrink(0))}
            aria-hidden="true"
          >
            warning
          </span>
          <div>
            <p className={cm.accentCardLabel({ tone: 'custom' })}>
              {t('reports.policyTitle', {}, { defaultValue: 'Policy flag' })}
            </p>
            <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.fontWeight('medium'))}>
              {report.policy_violation}
            </p>
          </div>
        </aside>
      ) : null}

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
          cm.gap(6),
        )}
      >
        <article
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('reports.summary.total', {}, { defaultValue: 'Reported total' })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.tabularNumbers,
              cm.sp('mt', 2),
            )}
          >
            {formatUsd(report.total_amount_cents)}
          </p>
        </article>
        <article
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('reports.summary.reimbursable', {}, { defaultValue: 'Reimbursable' })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.tabularNumbers,
              cm.sp('mt', 2),
            )}
            style={{ color: 'var(--color-status-approved)' }}
          >
            {formatUsd(report.reimbursable_cents)}
          </p>
        </article>
        <article
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('reports.summary.lineCount', {}, { defaultValue: 'Line items' })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.tabularNumbers,
              cm.sp('mt', 2),
            )}
          >
            {report.expenses.length}
          </p>
        </article>
      </section>

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
          cm.gap(6),
        )}
      >
        <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(2))}>
          <header
            className={cm.cn(cm.flex({ align: 'baseline', justify: 'between' }), cm.sp('mb', 4))}
          >
            <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
              {t('reports.lineItems', {}, { defaultValue: 'Line items' })}
            </h2>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'reports.lineItemsCount',
                { count: report.expenses.length },
                { defaultValue: '{{count}} expenses' },
              )}
            </span>
          </header>
          <div
            className={cm.cn(
              cm.cornerRadius('2xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.overflow('hidden'),
              cm.divider('y'),
              cm.dividerColor('outline-variant', 40),
            )}
          >
            {report.expenses.map((expense) => (
              <ExpenseRow key={expense.id} item={expense} />
            ))}
            {report.expenses.length === 0 ? (
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.textCenter,
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'reports.lineItemsEmpty',
                  {},
                  { defaultValue: 'No expenses on this report yet.' },
                )}
              </div>
            ) : null}
          </div>
        </div>

        <aside className={cm.cn(cm.stack(4))}>
          <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
            {t('reports.approvalFlow', {}, { defaultValue: 'Approval flow' })}
          </h2>
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.shadow('sm'),
            )}
          >
            <ApprovalTimeline steps={report.timeline} />
          </div>
        </aside>
      </section>
    </div>
  )
}
