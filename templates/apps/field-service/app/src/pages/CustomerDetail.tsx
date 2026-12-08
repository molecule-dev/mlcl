import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { INVOICE_TONE, JOB_TONE, QUOTE_TONE, StatusBadge } from '../components/StatusBadge.js'
import { formatDate, formatMoney } from '../lib/format.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Customer {
  id: string
  name: string
  email: string | null
  phone: string | null
  address: string
  notes: string
}

interface Job {
  id: string
  customer_id: string
  title: string
  status: string
  scheduled_start: string | null
  technician: string | null
}

interface Quote {
  id: string
  customer_id: string
  title: string
  status: string
  total_cents: number
  items: Array<{ id: string; description: string; qty: number; unit: string; rate_cents: number }>
}

interface Invoice {
  id: string
  customer_id: string
  number: string
  status: string
  total_cents: number
}

export function CustomerDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [jobs, setJobs] = useState<Job[]>([])
  const [quotes, setQuotes] = useState<Quote[]>([])
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get(`/api/customers/${id}`).then((r) => unwrapSingle<Customer>(r)),
      http.get('/api/jobs').then((r) => unwrapList<Job>(r)),
      http.get('/api/quotes').then((r) => unwrapList<Quote>(r)),
      http.get('/api/invoices').then((r) => unwrapList<Invoice>(r)),
    ])
      .then(([c, j, q, i]) => {
        if (cancelled) return
        setCustomer(c)
        setJobs(j.filter((x) => x.customer_id === id))
        setQuotes(q.filter((x) => x.customer_id === id))
        setInvoices(i.filter((x) => x.customer_id === id))
        setError(null)
      })
      .catch(() => {
        if (!cancelled)
          setError(
            t('customers.detail.loadError', {}, { defaultValue: 'Failed to load customer.' }),
          )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  if (loading) {
    return (
      <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('customers.loading', {}, { defaultValue: 'Loading…' })}
      </p>
    )
  }
  if (error || !customer) {
    return (
      <div className={cm.cn(cm.sp('py', 16), cm.textCenter)}>
        <p className={cm.textColor('error')}>{error}</p>
        <Link
          to="/customers"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          ← {t('customers.backToList', {}, { defaultValue: 'Back to customers' })}
        </Link>
      </div>
    )
  }

  const lifetimeBilled = invoices
    .filter((i) => i.status !== 'draft')
    .reduce((sum, i) => sum + i.total_cents, 0)

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <nav>
        <Link
          to="/customers"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          ← {t('customers.backToList', {}, { defaultValue: 'Back to customers' })}
        </Link>
      </nav>

      <header className={cm.flex({ align: 'start', justify: 'between', gap: 'md', wrap: 'wrap' })}>
        <div>
          <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>{customer.name}</h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {customer.address}
          </p>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {customer.email ?? '—'}
            {customer.phone ? ` · ${customer.phone}` : ''}
          </p>
        </div>
        <div className={cm.flex({ gap: 'sm' })}>
          <Link
            to="/quotes/new"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.cornerRadius('md'),
            )}
          >
            + {t('customers.detail.newQuote', {}, { defaultValue: 'New quote' })}
          </Link>
        </div>
      </header>

      <div className={cm.grid({ cols: 3, gap: 'md' })}>
        <Stat
          label={t('customers.detail.jobs', {}, { defaultValue: 'Jobs' })}
          value={String(jobs.length)}
        />
        <Stat
          label={t('customers.detail.quotes', {}, { defaultValue: 'Quotes' })}
          value={String(quotes.length)}
        />
        <Stat
          label={t('customers.detail.billed', {}, { defaultValue: 'Billed to date' })}
          value={formatMoney(lifetimeBilled)}
        />
      </div>

      <section className={cm.card()}>
        <h2
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 4),
            cm.textSize('lg'),
            cm.fontWeight('semibold'),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant'),
          )}
        >
          {t(
            'customers.detail.serviceOrders',
            {},
            { defaultValue: 'Active Service & Work Orders' },
          )}
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('normal'),
              cm.sp('ml', 2),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('customers.detail.serviceHistory', {}, { defaultValue: 'Service history' })}
          </span>
        </h2>
        {jobs.length === 0 ? (
          <p
            className={cm.cn(
              cm.sp('p', 8),
              cm.textCenter,
              cm.textColor('on-surface-variant'),
              cm.textSize('sm'),
            )}
          >
            {t('customers.detail.noJobs', {}, { defaultValue: 'No jobs yet for this customer.' })}
          </p>
        ) : (
          <ul>
            {jobs.map((j) => (
              <li
                key={j.id}
                className={cm.cn(
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant'),
                  cm.when({ last: true }).borderWidth(0, 'bottom'),
                )}
              >
                <Link
                  to={`/jobs/${j.id}`}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 4),
                    cm.flex({ align: 'center', gap: 'md' }),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                  )}
                >
                  <span className={cm.flex1}>
                    <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                      {j.title}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.display('block'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {formatDate(j.scheduled_start)}
                      {j.technician ? ` · ${j.technician}` : ''}
                    </span>
                  </span>
                  <StatusBadge
                    status={j.status}
                    tone={JOB_TONE[j.status] ?? 'neutral'}
                    translationKeyPrefix="jobs.status"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        data-mol-id="customer-jobsite-logistics"
        className={cm.cn(cm.card(), cm.sp('p', 5), cm.stack(2))}
      >
        <h2
          className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'), cm.fontFamily('display'))}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('base'),
              cm.verticalAlign('middle'),
              cm.sp('mr', 2),
              cm.textColor('warning'),
            )}
            aria-hidden="true"
          >
            fmd_bad
          </span>
          {t(
            'customers.detail.logisticsHeading',
            {},
            { defaultValue: 'Jobsite Logistics & Technician Field Notes' },
          )}
        </h2>
        {customer.notes ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {customer.notes}
          </p>
        ) : (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'customers.detail.noNotes',
              {},
              {
                defaultValue:
                  'No site logistics on record — add gate codes, parking, and pet notes on the next visit.',
              },
            )}
          </p>
        )}
      </section>

      <div className={cm.grid({ cols: 2, gap: 'lg' })}>
        <section
          data-mol-id="customer-property-telemetry"
          className={cm.cn(cm.card(), cm.stack(3))}
        >
          <h2
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 4),
              cm.textSize('lg'),
              cm.fontWeight('semibold'),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize('base'),
                cm.verticalAlign('middle'),
                cm.sp('mr', 2),
                cm.textColor('primary'),
              )}
              aria-hidden="true"
            >
              home_work
            </span>
            {t(
              'customers.detail.gisHeading',
              {},
              { defaultValue: 'County GIS & Property Telemetry' },
            )}
          </h2>
          <dl className={cm.cn(cm.stack(3), cm.sp('p', 5))}>
            <div>
              <dt
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                {t('customers.detail.gisAddress', {}, { defaultValue: 'Service address on file' })}
              </dt>
              <dd className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                {customer.address}
              </dd>
            </div>
            <div>
              <dt
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                {t(
                  'customers.detail.gisJobs',
                  {},
                  { defaultValue: 'Work orders at this property' },
                )}
              </dt>
              <dd className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                {t(
                  'customers.detail.gisJobsValue',
                  { count: jobs.length },
                  { defaultValue: '{{count}} logged' },
                )}
              </dd>
            </div>
            <div>
              <dt
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                {t('customers.detail.gisBilled', {}, { defaultValue: 'Lifetime billed' })}
              </dt>
              <dd
                className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'), cm.fontFamily('mono'))}
              >
                {formatMoney(lifetimeBilled)}
              </dd>
            </div>
          </dl>
        </section>

        <section data-mol-id="customer-equipment" className={cm.cn(cm.card(), cm.stack(3))}>
          <h2
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 4),
              cm.textSize('lg'),
              cm.fontWeight('semibold'),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize('base'),
                cm.verticalAlign('middle'),
                cm.sp('mr', 2),
                cm.textColor('primary'),
              )}
              aria-hidden="true"
            >
              precision_manufacturing
            </span>
            {t(
              'customers.detail.equipmentHeading',
              {},
              { defaultValue: 'Installed Equipment Ledger' },
            )}
          </h2>
          {(() => {
            const equipment = quotes.flatMap((q) =>
              q.items.map((it) => ({ quoteId: q.id, quoteTitle: q.title, ...it })),
            )
            if (equipment.length === 0) {
              return (
                <p
                  className={cm.cn(
                    cm.sp('p', 5),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'customers.detail.equipmentEmpty',
                    {},
                    {
                      defaultValue:
                        'No equipment on record yet — units quoted for this address land here.',
                    },
                  )}
                </p>
              )
            }
            return (
              <ul>
                {equipment.map((item) => (
                  <li
                    key={item.id}
                    className={cm.cn(
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.borderWidth(undefined, 'bottom'),
                      cm.borderColor('outline-variant'),
                      cm.when({ last: true }).borderWidth(0, 'bottom'),
                    )}
                  >
                    <Link to={`/quotes/${item.quoteId}`} className={cm.stack(1)}>
                      <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                        {item.description}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.display('block'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {item.quoteTitle} · {item.qty} {item.unit} · {formatMoney(item.rate_cents)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )
          })()}
        </section>
      </div>

      <div className={cm.grid({ cols: 2, gap: 'lg' })}>
        <section className={cm.card()}>
          <h2
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 4),
              cm.textSize('lg'),
              cm.fontWeight('semibold'),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant'),
            )}
          >
            {t('customers.detail.quotesHeading', {}, { defaultValue: 'Quotes' })}
          </h2>
          {quotes.length === 0 ? (
            <p
              className={cm.cn(
                cm.sp('p', 6),
                cm.textCenter,
                cm.textColor('on-surface-variant'),
                cm.textSize('sm'),
              )}
            >
              {t('customers.detail.noQuotes', {}, { defaultValue: 'No quotes yet.' })}
            </p>
          ) : (
            <ul>
              {quotes.map((q) => (
                <li
                  key={q.id}
                  className={cm.cn(
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('outline-variant'),
                    cm.when({ last: true }).borderWidth(0, 'bottom'),
                  )}
                >
                  <Link
                    to={`/quotes/${q.id}`}
                    className={cm.cn(
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                    )}
                  >
                    <span className={cm.cn(cm.textSize('sm'))}>{q.title}</span>
                    <span className={cm.flex({ align: 'center', gap: 'sm' })}>
                      <span className={cm.cn(cm.textSize('sm'), cm.fontFamily('mono'))}>
                        {formatMoney(q.total_cents)}
                      </span>
                      <StatusBadge
                        status={q.status}
                        tone={QUOTE_TONE[q.status] ?? 'neutral'}
                        translationKeyPrefix="quotes.status"
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={cm.card()}>
          <h2
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 4),
              cm.textSize('lg'),
              cm.fontWeight('semibold'),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant'),
            )}
          >
            {t('customers.detail.invoicesHeading', {}, { defaultValue: 'Invoices' })}
          </h2>
          {invoices.length === 0 ? (
            <p
              className={cm.cn(
                cm.sp('p', 6),
                cm.textCenter,
                cm.textColor('on-surface-variant'),
                cm.textSize('sm'),
              )}
            >
              {t('customers.detail.noInvoices', {}, { defaultValue: 'No invoices yet.' })}
            </p>
          ) : (
            <ul>
              {invoices.map((i) => (
                <li
                  key={i.id}
                  className={cm.cn(
                    cm.borderWidth(undefined, 'bottom'),
                    cm.borderColor('outline-variant'),
                    cm.when({ last: true }).borderWidth(0, 'bottom'),
                  )}
                >
                  <Link
                    to={`/invoices/${i.id}`}
                    className={cm.cn(
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                    )}
                  >
                    <span className={cm.cn(cm.textSize('sm'), cm.fontFamily('mono'))}>
                      {i.number}
                    </span>
                    <span className={cm.flex({ align: 'center', gap: 'sm' })}>
                      <span className={cm.cn(cm.textSize('sm'), cm.fontFamily('mono'))}>
                        {formatMoney(i.total_cents)}
                      </span>
                      <StatusBadge
                        status={i.status}
                        tone={INVOICE_TONE[i.status] ?? 'neutral'}
                        translationKeyPrefix="invoices.status"
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.card(), cm.sp('p', 5))}>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.textColor('on-surface-variant'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wider'),
        )}
      >
        {label}
      </p>
      <p className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.sp('mt', 2))}>{value}</p>
    </div>
  )
}
