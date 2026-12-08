import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { fmtMoney } from '../lib/money.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface PayStub {
  id: string
  employee_id: string
  employee_name: string
  gross: number | string
  net: number | string
  federal_tax: number | string
  state_tax: number | string
  fica: number | string
  medicare: number | string
  deductions_total: number | string
}

interface PayRun {
  id: string
  pay_date: string
  pay_period_start: string
  pay_period_end: string
  status: string
  total_gross: number | string
  total_taxes: number | string
  total_net: number | string
  total_deductions: number | string
  employee_count: number
  approved_at: string | null
  processed_at: string | null
  stubs?: PayStub[]
}

interface AuditEntry {
  id: string
  actor: string
  action: string
  resource: string
  resource_id: string | null
  timestamp: string
}

const ICON_FOR: Record<string, string> = {
  create: 'add_circle',
  approve: 'verified',
  process: 'send',
  update: 'edit',
  delete: 'delete',
}

export function PayRunDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()

  const [run, setRun] = useState<PayRun | null>(null)
  const [audit, setAudit] = useState<AuditEntry[]>([])
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    void Promise.all([
      http.get<PayRun>(`/api/pay-runs/${id}`).catch(() => null),
      http.get('/api/audit-log?resource=pay_run').catch(() => null),
    ]).then(([rRes, aRes]) => {
      if (cancelled) return
      const r = unwrapSingle<PayRun>(rRes)
      // A missing run must render as an error, not a spinner forever — and
      // an error body ({error: …}) is not a run either (no id).
      if (!r || !('id' in r)) setNotFound(true)
      setRun(r && 'id' in r ? r : null)
      const list = unwrapList<AuditEntry>(aRes).filter((e) => e.resource_id === id)
      setAudit(list)
    })
    return () => {
      cancelled = true
    }
  }, [http, id])

  if (!run) {
    return (
      <div
        className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('5xl'), cm.mxAuto, cm.stack(4))}
      >
        <Link
          to="/pay-runs"
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          ← {t('payRunDetail.crumbRuns', {}, { defaultValue: 'Pay runs' })}
        </Link>
        {notFound ? (
          <p role="alert" className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>
            {t('payRunDetail.notFound', {}, { defaultValue: 'This pay run could not be found.' })}
          </p>
        ) : (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        )}
      </div>
    )
  }

  const stubs = run.stubs ?? []
  const num = (v: number | string | null | undefined): number => {
    if (v === null || v === undefined) return 0
    const n = typeof v === 'string' ? Number(v) : v
    return Number.isFinite(n) ? n : 0
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}>
      <nav
        className={cm.cn(
          cm.textSize('sm'),
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.textColor('on-surface-variant'),
        )}
      >
        <Link to="/pay-runs" className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'))}>
          {t('payRunDetail.crumbRuns', {}, { defaultValue: 'Pay runs' })}
        </Link>
        <span aria-hidden="true">/</span>
        <span className={cm.cn(cm.textColor('on-surface'), cm.fontWeight('semibold'))}>
          {run.id.slice(0, 8)}
        </span>
      </nav>

      <section
        className={cm.cn(
          cm.sp('p', 8),
          cm.cornerRadius({ rem: 2 }),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('secondary'),
          cm.textColor('white'),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
      >
        <div className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.maxW('2xl'))}>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 80),
            )}
          >
            {t(
              `payRunDetail.status.${run.status}`,
              {},
              {
                defaultValue:
                  run.status === 'processed'
                    ? 'Processed pay run'
                    : run.status === 'approved'
                      ? 'Approved pay run'
                      : 'Draft pay run',
              },
            )}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.sp('mt', 2),
              cm.tabularNumbers,
            )}
          >
            {fmtMoney(run.total_gross)}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 80), cm.sp('mt', 2))}>
            {t(
              'payRunDetail.subtitle',
              {
                date: new Date(run.pay_date).toLocaleDateString(),
                start: new Date(run.pay_period_start).toLocaleDateString(),
                end: new Date(run.pay_period_end).toLocaleDateString(),
              },
              { defaultValue: 'Pay date {{date}} · period {{start}} – {{end}}' },
            )}
          </p>

          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(2),
              cm.when({ from: 'sm' }).gridColumns(4),
              cm.gap(4),
              cm.sp('mt', 8),
            )}
          >
            <Stat
              label={t('payRunDetail.statNet', {}, { defaultValue: 'Net to employees' })}
              value={fmtMoney(run.total_net)}
            />
            <Stat
              label={t('payRunDetail.statTaxes', {}, { defaultValue: 'Taxes withheld' })}
              value={fmtMoney(run.total_taxes)}
            />
            <Stat
              label={t('payRunDetail.statDeductions', {}, { defaultValue: 'Deductions' })}
              value={fmtMoney(run.total_deductions)}
            />
            <Stat
              label={t('payRunDetail.statHeadcount', {}, { defaultValue: 'Employees' })}
              value={String(run.employee_count)}
            />
          </div>
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
          )}
        />
      </section>

      <div
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
        )}
      >
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.when({ from: 'lg' }).columnSpan(2),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
            {t('payRunDetail.entriesHeading', {}, { defaultValue: 'Entries' })}
          </h2>
          {stubs.length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'payRunDetail.noStubs',
                {},
                { defaultValue: 'No pay-stubs yet — approve & process to generate them.' },
              )}
            </p>
          ) : (
            <ul className={cm.stack(2)}>
              {stubs.map((stub) => (
                <li
                  key={stub.id}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('py', 3),
                    cm.sp('px', 4),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                  )}
                >
                  <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                    <span
                      className={cm.cn(
                        cm.w(9),
                        cm.h(9),
                        cm.roundedFull,
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.fontWeight('bold'),
                        cm.textSize('xs'),
                        cm.textColor('white'),
                        cm.gradientDirection('br'),
                        cm.gradientFrom('primary'),
                        cm.gradientTo('secondary'),
                      )}
                    >
                      {stub.employee_name
                        .split(' ')
                        .map((s) => s.charAt(0))
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </span>
                    <div>
                      <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                        {stub.employee_name}
                      </p>
                      <Link
                        to={`/pay-stub/${stub.id}`}
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('primary'),
                          cm.when({ on: 'hover' }).textDecoration('underline'),
                        )}
                      >
                        {t('payRunDetail.viewStub', {}, { defaultValue: 'View stub →' })}
                      </Link>
                    </div>
                  </div>
                  <div className={cm.flex({ align: 'baseline', gap: 'md' })}>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                      )}
                    >
                      {fmtMoney(stub.gross)}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.tabularNumbers,
                        cm.textColor('primary'),
                      )}
                    >
                      {fmtMoney(stub.net)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
            {t('nav.status', {}, { defaultValue: 'Status' })}
          </h2>
          <ul className={cm.stack(2)}>
            <CheckLine
              pass={run.status !== 'draft'}
              label={t('payRunDetail.compliance.created', {}, { defaultValue: 'Cycle created' })}
            />
            <CheckLine
              pass={Boolean(run.approved_at)}
              label={t(
                'payRunDetail.compliance.approved',
                {},
                { defaultValue: 'Approved by an owner' },
              )}
            />
            <CheckLine
              pass={Boolean(run.processed_at)}
              label={t(
                'payRunDetail.compliance.processed',
                {},
                { defaultValue: 'Stubs generated' },
              )}
            />
            <CheckLine
              pass={num(run.total_taxes) > 0}
              label={t('payRunDetail.compliance.taxes', {}, { defaultValue: 'Taxes computed' })}
            />
          </ul>
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.when({ from: 'lg' }).columnSpan(3),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
            {t('payRunDetail.activityHeading', {}, { defaultValue: 'Activity timeline' })}
          </h2>
          {notFound && audit.length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'payRunDetail.noActivity',
                {},
                { defaultValue: 'No audit entries for this pay-run yet.' },
              )}
            </p>
          ) : (
            <ol
              className={cm.cn(
                cm.position('relative'),
                cm.sp('pl', 6),
                cm.spaceBetween(4, 'vertical'),
                cm.when({ part: 'before' }).position('absolute'),
                cm.when({ part: 'before' }).offset('left', 2),
                cm.when({ part: 'before' }).offset('top', 2),
                cm.when({ part: 'before' }).offset('bottom', 2),
                cm.when({ part: 'before' }).w(0.5),
                cm.when({ part: 'before' }).bgColor('outline-variant'),
              )}
            >
              {audit.map((entry) => (
                <li key={entry.id} className={cm.position('relative')}>
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('left', -6),
                      cm.offset('top', 1),
                      cm.w(4),
                      cm.h(4),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary'),
                      cm.textColor('white'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                    aria-hidden="true"
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))}>
                      {ICON_FOR[entry.action] ?? 'history'}
                    </span>
                  </span>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>
                    <span className={cm.fontWeight('bold')}>{entry.actor.slice(0, 8)}</span> ·{' '}
                    {entry.resource}.{entry.action}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.tabularNumbers,
                    )}
                  >
                    {new Date(entry.timestamp).toLocaleString()}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  const cm = getClassMap()
  return (
    <div>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.textColor('white', 70),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
        )}
      >
        {label}
      </p>
      <p
        className={cm.cn(
          cm.textSize('xl'),
          cm.fontWeight('extrabold'),
          cm.tabularNumbers,
          cm.sp('mt', 1),
        )}
      >
        {value}
      </p>
    </div>
  )
}

function CheckLine({ pass, label }: { pass: boolean; label: string }) {
  const cm = getClassMap()
  return (
    <li className={cm.flex({ align: 'center', gap: 'sm' })}>
      <span
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.w(6),
          cm.h(6),
          cm.roundedFull,
          pass
            ? cm.cn(cm.bgColor('success-container', 40), cm.textColor('on-success-container'))
            : cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant')),
        )}
        aria-hidden="true"
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
          {pass ? 'check' : 'pending'}
        </span>
      </span>
      <span className={cm.textSize('sm')}>{label}</span>
    </li>
  )
}
