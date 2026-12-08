import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { fmtMoney } from '../lib/money.js'
import { unwrapList } from '../lib/unwrap.js'

interface Employee {
  id: string
  first_name: string
  last_name: string
  status: 'active' | 'on_leave' | 'terminated'
  salary: number | string
  pay_frequency: 'weekly' | 'biweekly' | 'semimonthly' | 'monthly'
}

interface PayRun {
  id: string
  pay_period_start: string
  pay_period_end: string
  pay_date: string
  status: 'draft' | 'approved' | 'processed'
}

interface ReviewRow {
  id: string
  name: string
  initials: string
  hours: number
  gross: number
  net: number
  status: 'ready' | 'flagged'
  onLeave?: boolean
}

const STEPS = [
  { key: 'select', defaultLabel: 'Select cycle' },
  { key: 'review', defaultLabel: 'Review entries' },
  { key: 'approve', defaultLabel: 'Approve & file' },
] as const

const STATUS_CHIPS: Record<ReviewRow['status'], { bg: string; fg: string; label: string }> = {
  ready: { bg: 'var(--mol-color-success-light)', fg: 'var(--mol-color-success)', label: 'READY' },
  flagged: {
    bg: 'var(--mol-color-warning-light)',
    fg: 'var(--mol-color-warning)',
    label: 'PARTIAL',
  },
}

const FEDERAL_RATE = 0.18
const STATE_RATE = 0.05
const FICA_RATE = 0.062
const MEDICARE_RATE = 0.0145

function periodsPerYearOf(freq: string): number {
  if (freq === 'weekly') return 52
  if (freq === 'semimonthly') return 24
  if (freq === 'monthly') return 12
  return 26
}

function computeRow(e: Employee): ReviewRow {
  const salary = typeof e.salary === 'string' ? Number(e.salary) : e.salary
  const periods = periodsPerYearOf(e.pay_frequency)
  const gross = salary / periods
  const taxes = gross * (FEDERAL_RATE + STATE_RATE + FICA_RATE + MEDICARE_RATE)
  const net = gross - taxes
  const status: 'ready' | 'flagged' = e.status === 'active' ? 'ready' : 'flagged'
  return {
    id: e.id,
    name: `${e.first_name} ${e.last_name}`,
    initials: `${e.first_name.charAt(0)}${e.last_name.charAt(0)}`.toUpperCase(),
    hours: 80,
    gross: Math.round(gross * 100) / 100,
    net: Math.round(net * 100) / 100,
    status,
    onLeave: e.status === 'on_leave',
  }
}

export function RunPayroll() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()

  const [employees, setEmployees] = useState<Employee[]>([])
  const [draftRun, setDraftRun] = useState<PayRun | null>(null)
  const [step, setStep] = useState<0 | 1 | 2>(1)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void Promise.all([
      http.get('/api/employees').catch(() => null),
      http.get('/api/pay-runs?status=draft').catch(() => null),
    ]).then(([eRes, prRes]) => {
      if (cancelled) return
      const emps = unwrapList<Employee>(eRes)
      const runs = unwrapList<PayRun>(prRes)
      setEmployees(emps)
      setDraftRun(runs[0] ?? null)
    })
    return () => {
      cancelled = true
    }
  }, [http])

  const rows = useMemo(() => employees.map(computeRow), [employees])
  const includedRows = rows.filter((r) => r.status === 'ready')
  const grossTotal = includedRows.reduce((s, r) => s + r.gross, 0)
  const netTotal = includedRows.reduce((s, r) => s + r.net, 0)
  const taxesTotal = grossTotal - netTotal

  const formatDate = (iso: string): string =>
    new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  const eyebrow = draftRun
    ? t(
        'runPayroll.eyebrowReady',
        {
          start: formatDate(draftRun.pay_period_start),
          end: formatDate(draftRun.pay_period_end),
          payDate: formatDate(draftRun.pay_date),
        },
        { defaultValue: 'Cycle · {{start}} – {{end}} · Pay date {{payDate}}' },
      )
    : t(
        'runPayroll.eyebrowEmpty',
        {},
        { defaultValue: 'No draft pay-run yet — start one from Pay runs.' },
      )

  const handleApprove = async () => {
    if (!draftRun || busy) return
    setBusy(true)
    setError(null)
    try {
      await http.post(`/api/pay-runs/${draftRun.id}/approve`, {})
      await http.post(`/api/pay-runs/${draftRun.id}/process`, {})
      void track({
        name: 'payroll.run',
        properties: {
          pay_run_id: draftRun.id,
          employee_count: includedRows.length,
          total_gross: Math.round(grossTotal * 100) / 100,
          total_net: Math.round(netTotal * 100) / 100,
        },
      })
      setStep(2)
      navigate(`/pay-runs/${draftRun.id}`)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(
              'runPayroll.approveError',
              {},
              { defaultValue: 'Could not approve and process this pay-run.' },
            ),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}>
      <header className={cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {eyebrow}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('runPayroll.heading', {}, { defaultValue: 'Run payroll' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'runPayroll.subheading',
              { count: includedRows.length, flagged: rows.length - includedRows.length },
              { defaultValue: '{{count}} entries · {{flagged}} on leave or excluded' },
            )}
          </p>
        </div>
      </header>

      {error ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'), cm.fontWeight('bold'))}>
          {error}
        </p>
      ) : null}

      <ol
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }),
          cm.listStyle('none'),
        )}
      >
        {STEPS.map((s, i) => {
          const active = step === i
          const done = step > i
          return (
            <li key={s.key} className={cm.flex({ align: 'center', gap: 'sm' })}>
              <span
                className={cm.cn(
                  cm.w(8),
                  cm.h(8),
                  cm.roundedFull,
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  done
                    ? cm.cn(cm.bgColor('secondary'), cm.textColor('white'))
                    : active
                      ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                      : cm.cn(
                          cm.bgColor('surface-container-low'),
                          cm.textColor('on-surface-variant'),
                        ),
                )}
                aria-current={active ? 'step' : undefined}
              >
                {done ? (
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    check
                  </span>
                ) : (
                  i + 1
                )}
              </span>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  active ? cm.textColor('on-surface') : cm.textColor('on-surface-variant'),
                )}
              >
                {t(`runPayroll.step.${s.key}`, {}, { defaultValue: s.defaultLabel })}
              </span>
              {i < STEPS.length - 1 ? (
                <span
                  className={cm.cn(
                    cm.w(10),
                    cm.h({ px: 2 }),
                    done ? cm.bgColor('secondary') : cm.bgColor('surface-container'),
                  )}
                />
              ) : null}
            </li>
          )
        })}
      </ol>

      <div
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
        )}
      >
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.when({ from: 'lg' }).columnSpan(8),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
            <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
              {t('runPayroll.entries', {}, { defaultValue: 'Pay-run entries' })}
            </h2>
            <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t('runPayroll.cycleHint', {}, { defaultValue: 'Biweekly · 80 hrs default' })}
            </span>
          </div>
          <div
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.grid({ cols: 12 }),
              cm.alignItems('center'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              // Phone: hours hide (always 80) and the money columns pair
              // up, so the desktop captions misdescribe the layout.
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('grid'),
            )}
          >
            <span className={cm.columnSpan(5)}>
              {t('runPayroll.col.employee', {}, { defaultValue: 'Employee' })}
            </span>
            <span className={cm.cn(cm.columnSpan(2), cm.textAlign('right'))}>
              {t('runPayroll.col.hours', {}, { defaultValue: 'Hours' })}
            </span>
            <span className={cm.cn(cm.columnSpan(2), cm.textAlign('right'))}>
              {t('runPayroll.col.gross', {}, { defaultValue: 'Gross' })}
            </span>
            <span className={cm.cn(cm.columnSpan(2), cm.textAlign('right'))}>
              {t('runPayroll.col.net', {}, { defaultValue: 'Net' })}
            </span>
            <span className={cm.cn(cm.columnSpan(1), cm.textAlign('right'))}>
              {t('nav.status', {}, { defaultValue: 'Status' })}
            </span>
          </div>
          {rows.length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('runPayroll.empty', {}, { defaultValue: 'Add employees first to run payroll.' })}
            </p>
          ) : (
            <ul className={cm.stack(2)}>
              {rows.map((r) => {
                const chip = STATUS_CHIPS[r.status]
                return (
                  <li
                    key={r.id}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 4),
                      cm.grid({ cols: 12 }),
                      cm.alignItems('center'),
                      cm.bgColor('surface-container-low'),
                      cm.cornerRadius('xl'),
                      cm.shadow('sm'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'sm' }),
                        cm.columnSpan(12),
                        cm.when({ from: 'sm' }).columnSpan(5),
                        cm.minW(0),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.w(10),
                          cm.h(10),
                          cm.roundedFull,
                          cm.flex({ align: 'center', justify: 'center' }),
                          cm.fontWeight('bold'),
                          cm.textSize('sm'),
                          cm.textColor('white'),
                          cm.gradientDirection('br'),
                          cm.gradientFrom('primary'),
                          cm.gradientTo('secondary'),
                        )}
                      >
                        {r.initials}
                      </span>
                      <div className={cm.cn(cm.minW(0))}>
                        <p
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('semibold'),
                            cm.textColor('on-surface'),
                          )}
                        >
                          {r.name}
                        </p>
                        {r.onLeave ? (
                          <p className={cm.cn(cm.textSize('xs'), cm.textColor('warning'))}>
                            {t(
                              'runPayroll.flagOnLeave',
                              {},
                              { defaultValue: 'On leave — excluded from this cycle' },
                            )}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.display('hidden'),
                        cm.when({ from: 'sm' }).display('inline'),
                        cm.columnSpan(2),
                        cm.textAlign('right'),
                        cm.tabularNumbers,
                      )}
                    >
                      {r.status === 'flagged' ? '\u2014' : r.hours.toFixed(0)}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.columnSpan(5),
                        cm.when({ from: 'sm' }).columnSpan(2),
                        cm.textAlign('right'),
                        cm.tabularNumbers,
                        cm.fontWeight('semibold'),
                      )}
                    >
                      {r.status === 'flagged' ? '\u2014' : fmtMoney(r.gross)}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.columnSpan(4),
                        cm.when({ from: 'sm' }).columnSpan(2),
                        cm.textAlign('right'),
                        cm.tabularNumbers,
                        cm.fontWeight('bold'),
                        cm.textColor('primary'),
                      )}
                    >
                      {r.status === 'flagged' ? '\u2014' : fmtMoney(r.net)}
                    </span>
                    <span
                      className={cm.cn(
                        cm.columnSpan(3),
                        cm.when({ from: 'sm' }).columnSpan(1),
                        cm.textAlign('right'),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.sp('py', 1),
                          cm.fontWeight('bold'),
                          cm.roundedFull,
                          cm.textSize({ px: 10 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                        style={{ backgroundColor: chip.bg, color: chip.fg }}
                      >
                        {t(`runPayroll.status.${r.status}`, {}, { defaultValue: chip.label })}
                      </span>
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <aside
          className={cm.cn(
            cm.sp('p', 6),
            cm.flex({ direction: 'col', gap: 'lg' }),
            cm.when({ from: 'lg' }).columnSpan(4),
            cm.cornerRadius('2xl'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary-container', 30),
            cm.gradientTo('surface-container-lowest'),
            cm.shadow('sm'),
            cm.h('fit'),
            cm.when({ from: 'lg' }).position('sticky'),
            cm.when({ from: 'lg' }).offset('top', 6),
          )}
        >
          <div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('runPayroll.summary', {}, { defaultValue: 'Cycle summary' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('4xl'),
                cm.sp('mt', 1),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                cm.letterSpacing('tighter'),
              )}
            >
              {fmtMoney(grossTotal)}
            </p>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('runPayroll.grossLabel', {}, { defaultValue: 'Total gross' })}
            </p>
          </div>

          <ul className={cm.stack(3)}>
            <SummaryLine
              label={t('runPayroll.taxes', {}, { defaultValue: 'Taxes withheld' })}
              value={fmtMoney(taxesTotal)}
            />
            <SummaryLine
              label={t('runPayroll.netPay', {}, { defaultValue: 'Net to employees' })}
              value={fmtMoney(netTotal)}
              highlight
            />
            <SummaryLine
              label={t(
                'runPayroll.fees',
                { appName: APP_NAME },
                { defaultValue: '{{appName}} fee' },
              )}
              value={fmtMoney(includedRows.length * 4.5)}
              hint={t(
                'runPayroll.feesHint',
                { count: includedRows.length },
                { defaultValue: '$4.50 per active employee · {{count}} this cycle' },
              )}
            />
          </ul>

          <button
            type="button"
            onClick={handleApprove}
            disabled={busy || !draftRun || includedRows.length === 0}
            className={cm.cn(
              cm.sp('py', 4),
              cm.roundedFull,
              cm.textSize('base'),
              cm.fontWeight('bold'),
              cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
              cm.textColor('white'),
              cm.gradientDirection('r'),
              cm.gradientFrom('primary'),
              cm.gradientTo('secondary'),
              cm.when({ on: 'hover' }).shadow('lg'),
              cm.when({ on: 'hover' }).shadowColor('primary', 30),
              cm.transition('all'),
              cm.when({ on: 'disabled' }).opacity(50),
              cm.when({ on: 'disabled' }).cursor('not-allowed'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              verified
            </span>
            {busy
              ? t('runPayroll.approving', {}, { defaultValue: 'Processing\u2026' })
              : !draftRun
                ? t('runPayroll.noDraft', {}, { defaultValue: 'No draft to approve' })
                : t('runPayroll.approve', {}, { defaultValue: 'Approve & file' })}
          </button>
          <Link
            to="/pay-runs"
            className={cm.cn(
              cm.textSize('sm'),
              cm.textCenter,
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('runPayroll.cancel', {}, { defaultValue: 'Save draft and exit' })}
          </Link>
        </aside>
      </div>
    </div>
  )
}

function SummaryLine({
  label,
  value,
  hint,
  highlight,
}: {
  label: string
  value: string
  hint?: string
  highlight?: boolean
}) {
  const cm = getClassMap()
  return (
    <li
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
        cm.sp('py', 2),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 40),
        cm.when({ last: true }).borderWidth(0, 'bottom'),
      )}
    >
      <div>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>{label}</p>
        {hint ? (
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>{hint}</p>
        ) : null}
      </div>
      <span
        className={cm.cn(
          cm.textSize('lg'),
          cm.fontWeight('bold'),
          cm.tabularNumbers,
          highlight ? cm.textColor('primary') : cm.textColor('on-surface'),
        )}
      >
        {value}
      </span>
    </li>
  )
}
