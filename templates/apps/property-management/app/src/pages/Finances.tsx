import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface RentRollRow {
  id: string
  property: string
  unit: string
  tenant: string
  due_cents: number
  paid_cents: number
  due_date: string
  status: 'paid' | 'pending' | 'overdue' | 'partial'
}

interface Summary {
  total_due_cents: number
  total_paid_cents: number
  total_outstanding_cents: number
  total_overdue_cents: number
  overdue_count: number
  collection_rate_pct: number
}

const STATUS: Record<RentRollRow['status'], { label: string; classes: string }> = {
  paid: {
    label: 'Paid',
    get classes() {
      return getClassMap().cn(
        getClassMap().bgColor('success-light'),
        getClassMap().textColor('success'),
      )
    },
  },
  pending: {
    label: 'Pending',
    get classes() {
      return getClassMap().cn(
        getClassMap().bgColor('warning-light'),
        getClassMap().textColor('warning'),
      )
    },
  },
  overdue: {
    label: 'Overdue',
    get classes() {
      return getClassMap().cn(
        getClassMap().bgColor('error-light'),
        getClassMap().textColor('error'),
      )
    },
  },
  partial: {
    label: 'Partial',
    get classes() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary-container'),
        getClassMap().textColor('on-tertiary-container'),
      )
    },
  },
}

function fmtCurrency(cents: number) {
  return `$${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
}
function fmtDate(iso: string) {
  return iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'
}

export function Finances() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [rows, setRows] = useState<RentRollRow[]>([])
  const [summary, setSummary] = useState<Summary | null>(null)
  const [loading, setLoading] = useState(true)
  const [exportError, setExportError] = useState<string | null>(null)
  const [exportingCsv, setExportingCsv] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      http.get<RentRollRow[]>('/api/finances/rent-roll').catch(() => null),
      http.get<Summary>('/api/finances/summary').catch(() => null),
    ])
      .then(([rRes, sRes]) => {
        if (cancelled) return
        const list = Array.isArray(rRes) ? rRes : ((rRes as { data?: RentRollRow[] })?.data ?? [])
        setRows(list)
        const s = sRes as { data?: Summary } | Summary | null
        if (s && typeof s === 'object' && 'total_due_cents' in (s as Summary)) {
          setSummary(s as Summary)
        } else if (s && typeof s === 'object' && 'data' in s && (s as { data?: Summary }).data) {
          setSummary((s as { data?: Summary }).data ?? null)
        }
        setLoading(false)
      })
      .catch(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const totalDue = summary?.total_due_cents ?? rows.reduce((acc, r) => acc + r.due_cents, 0)
  const totalPaid = summary?.total_paid_cents ?? rows.reduce((acc, r) => acc + r.paid_cents, 0)
  const totalOutstanding = summary?.total_outstanding_cents ?? totalDue - totalPaid
  const overdueAmount =
    summary?.total_overdue_cents ??
    rows.filter((r) => r.status === 'overdue').reduce((a, r) => a + (r.due_cents - r.paid_cents), 0)
  const overdueCount = summary?.overdue_count ?? rows.filter((r) => r.status === 'overdue').length
  const collectionRate =
    summary?.collection_rate_pct ?? (totalDue > 0 ? Math.round((totalPaid / totalDue) * 100) : 0)

  const exportCsv = async () => {
    setExportError(null)
    setExportingCsv(true)
    try {
      // Use the bonded http client — it carries the in-memory bearer token and
      // sends the httpOnly session cookie (same-origin, credentials). Post-M1-1
      // the bearer is no longer in localStorage, so never hand-attach a token here.
      const res = await http.get<Blob>('/api/finances/rent-roll.csv', { responseType: 'blob' })
      const objUrl = URL.createObjectURL(res.data)
      const a = document.createElement('a')
      a.href = objUrl
      a.download = 'rent-roll.csv'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(objUrl)
      track({ name: 'finances.rent_roll_exported', properties: { format: 'csv' } })
    } catch (err) {
      // The http client throws HttpError (with `.status`) on non-2xx responses.
      const status = (err as { status?: number })?.status
      if (status === 402) {
        setExportError(
          t('finances.exportLocked', {}, { defaultValue: 'CSV export requires the Pro plan.' }),
        )
      } else {
        setExportError(err instanceof Error ? err.message : 'Export failed')
      }
    } finally {
      setExportingCsv(false)
    }
  }

  const summaryCards = [
    {
      key: 'collected',
      defaultLabel: 'Collected',
      value: fmtCurrency(totalPaid),
      sublabel: t(
        'finances.collectedSublabel',
        { rate: collectionRate },
        { defaultValue: '{{rate}}% collection rate' },
      ),
      tone: 'var(--color-emerald-500)',
      valueClass: cm.textColor('success'),
    },
    {
      key: 'outstanding',
      defaultLabel: 'Outstanding',
      value: fmtCurrency(totalOutstanding),
      sublabel: t('finances.outstandingSublabel', {}, { defaultValue: 'across pending + overdue' }),
      tone: 'var(--color-amber-500)',
      valueClass: cm.textColor('warning'),
    },
    {
      key: 'overdue',
      defaultLabel: 'Overdue',
      value: fmtCurrency(overdueAmount),
      sublabel: t(
        'finances.overdueSublabel',
        { count: overdueCount },
        { defaultValue: '{{count}} balances late' },
      ),
      tone: 'var(--color-red-500)',
      valueClass: cm.textColor('error'),
    },
  ]

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(6))}>
      <header>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('finances.heading', {}, { defaultValue: 'Finances' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t(
            'finances.subheading',
            {},
            { defaultValue: 'Rent roll, arrears, and reconciliation across the portfolio.' },
          )}
        </p>
      </header>

      <section
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'md' }).gridColumns(3),
        )}
        data-testid="finances-summary"
      >
        {summaryCards.map((c) => (
          <div
            key={c.key}
            data-testid={`finances-summary-${c.key}`}
            className={cm.cn(
              cm.sp('p', 6),
              cm.flex({ direction: 'col', gap: 'sm' }),
              cm.accentCard({ tone: 'custom' }),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
            )}
            style={{ ['--mol-accent' as string]: c.tone }}
          >
            <span className={cm.accentCardLabel({ tone: 'custom' })}>
              {t(`finances.summary.${c.key}`, {}, { defaultValue: c.defaultLabel })}
            </span>
            <span
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                cm.letterSpacing('tight'),
                c.valueClass,
              )}
            >
              {c.value}
            </span>
            <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {c.sublabel}
            </span>
          </div>
        ))}
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}>
          <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
            {t('finances.rentRollHeading', {}, { defaultValue: 'Rent roll' })}
          </h2>
          <button
            type="button"
            data-testid="finances-export-csv"
            onClick={exportCsv}
            disabled={exportingCsv}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.roundedFull,
              cm.bgColor('surface'),
              cm.textColor('on-surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              download
            </span>
            {exportingCsv
              ? t('common.exportingEllipsis', {}, { defaultValue: 'Exporting…' })
              : t('common.exportCsv', {}, { defaultValue: 'Export CSV' })}
          </button>
        </div>
        {exportError && (
          <div
            className={cm.cn(
              cm.sp('p', 3),
              cm.sp('mb', 4),
              cm.cornerRadius('xl'),
              cm.bgColor('warning-light'),
              cm.textColor('warning'),
              cm.borderWidth(),
              cm.borderColor('amber-200'),
              cm.textSize('sm'),
            )}
            data-testid="finances-export-error"
          >
            {exportError}
          </div>
        )}
        {loading ? (
          <div
            className={cm.cn(
              cm.sp('py', 12),
              cm.textCenter,
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </div>
        ) : rows.length === 0 ? (
          <div
            className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('on-surface-variant'))}
            data-testid="finances-empty"
          >
            <p className={cm.cn(cm.textSize('sm'))}>
              {t(
                'finances.empty',
                {},
                {
                  defaultValue:
                    'No active leases yet — rent roll appears here once you have leases and rent payments.',
                },
              )}
            </p>
          </div>
        ) : (
          <div className={cm.overflow('auto', 'x')}>
            <table className={cm.cn(cm.w('full'), cm.textSize('sm'))}>
              <thead>
                <tr
                  className={cm.cn(
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('outline-variant'),
                    cm.textAlign('left'),
                  )}
                >
                  {['unit', 'tenant', 'due', 'paid', 'balance', 'status'].map((h) => (
                    <th
                      key={h}
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(`finances.col.${h}`, {}, { defaultValue: h })}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody
                className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 60))}
                data-testid="finances-tbody"
              >
                {rows.map((r) => {
                  const balance = r.due_cents - r.paid_cents
                  const pill = STATUS[r.status]
                  return (
                    <tr
                      key={r.id}
                      className={cm.cn(
                        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                        cm.transition('colors'),
                      )}
                    >
                      <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                        <p className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
                          {r.property}
                        </p>
                        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                          {t(
                            'finances.unitLabel',
                            { unit: r.unit },
                            { defaultValue: 'Unit {{unit}}' },
                          )}{' '}
                          · {fmtDate(r.due_date)}
                        </p>
                      </td>
                      <td
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.sp('py', 3),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {r.tenant}
                      </td>
                      <td
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.sp('py', 3),
                          cm.tabularNumbers,
                          cm.textColor('on-surface'),
                        )}
                      >
                        {fmtCurrency(r.due_cents)}
                      </td>
                      <td
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.sp('py', 3),
                          cm.tabularNumbers,
                          cm.textColor('success'),
                        )}
                      >
                        {fmtCurrency(r.paid_cents)}
                      </td>
                      <td
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.sp('py', 3),
                          cm.tabularNumbers,
                          cm.fontWeight('semibold'),
                          balance > 0 ? cm.textColor('error') : cm.textColor('on-surface-variant'),
                        )}
                      >
                        {balance > 0 ? `(${fmtCurrency(balance)})` : '—'}
                      </td>
                      <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                        <span
                          className={cm.cn(
                            cm.sp('px', 3),
                            cm.sp('py', 1),
                            cm.roundedFull,
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('black'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            pill.classes,
                          )}
                        >
                          {t(`finances.status.${r.status}`, {}, { defaultValue: pill.label })}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
