import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { fmtMoney } from '../lib/money.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Employee {
  id: string
  first_name: string
  last_name: string
  email: string | null
  department: string | null
  title: string | null
  status: string
  pay_frequency: string
  salary: number | string
  ssn: string | null
  tax_filing_status: string
  start_date: string | null
}

interface Withholding {
  id: string
  federal_allowances: number
  state_allowances: number
  additional_withholding: number | string
  exempt: boolean
  created_at: string
}

interface Deduction {
  id: string
  name: string
  type: string
  amount: number | string
  is_percentage: boolean
  is_pretax: boolean
  is_active: boolean
}

const STATUS_LABEL: Record<string, { label: string; bg: string }> = {
  active: {
    label: 'Active',
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('success-container', 40),
        getClassMap().textColor('on-success-container'),
      )
    },
  },
  on_leave: {
    label: 'On leave',
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('warning-container', 40),
        getClassMap().textColor('on-warning-container'),
      )
    },
  },
  inactive: {
    label: 'Inactive',
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('error-container', 40),
        getClassMap().textColor('on-error-container'),
      )
    },
  },
  terminated: {
    label: 'Terminated',
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('error-container', 40),
        getClassMap().textColor('on-error-container'),
      )
    },
  },
}

export function EmployeeDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()

  const [employee, setEmployee] = useState<Employee | null>(null)
  const [withholdings, setWithholdings] = useState<Withholding[]>([])
  const [deductions, setDeductions] = useState<Deduction[]>([])
  const [deductionsReady, setDeductionsReady] = useState(false)

  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setDeductionsReady(false)

    if (!id) return
    let cancelled = false
    void Promise.all([
      http.get<Employee>(`/api/employees/${id}`).catch(() => null),
      http.get(`/api/taxes/withholdings/${id}`).catch(() => null),
      http.get(`/api/deductions/${id}`).catch(() => null),
    ]).then(([eRes, wRes, dRes]) => {
      if (cancelled) return
      const emp = unwrapSingle<Employee>(eRes)
      if (!emp) {
        setError(t('employeeDetail.notFound', {}, { defaultValue: 'Employee not found.' }))
        return
      }
      setEmployee(emp)
      setWithholdings(unwrapList<Withholding>(wRes))
      setDeductions(unwrapList<Deduction>(dRes))
      setDeductionsReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  if (error) {
    return (
      <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('5xl'), cm.mxAuto)}>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'), cm.fontWeight('bold'))}>
          {error}
        </p>
        <Link
          to="/employees"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('employeeDetail.backToEmployees', {}, { defaultValue: '← Back to employees' })}
        </Link>
      </div>
    )
  }

  if (!employee) {
    return (
      <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('5xl'), cm.mxAuto)}>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      </div>
    )
  }

  const fullName = `${employee.first_name} ${employee.last_name}`
  const status = (employee.status ?? 'active').toLowerCase()
  const statusStyle = STATUS_LABEL[status] ?? STATUS_LABEL.active

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}>
      <nav
        className={cm.cn(
          cm.textSize('sm'),
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.textColor('on-surface-variant'),
        )}
      >
        <Link to="/employees" className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'))}>
          {t('employeeDetail.crumbEmployees', {}, { defaultValue: 'Employees' })}
        </Link>
        <span aria-hidden="true">/</span>
        <span className={cm.cn(cm.textColor('on-surface'), cm.fontWeight('semibold'))}>
          {fullName}
        </span>
      </nav>

      <section
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }),
          cm.sp('p', 8),
          cm.cornerRadius('2xl'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary-container', 30),
          cm.gradientVia('surface-container-lowest'),
          cm.gradientTo('surface-container-lowest'),
          cm.shadow('sm'),
        )}
      >
        <div
          className={cm.cn(
            cm.w(20),
            cm.h(20),
            cm.roundedFull,
            cm.flex({ align: 'center', justify: 'center' }),
            cm.fontWeight('bold'),
            cm.textSize('2xl'),
            cm.textColor('white'),
            cm.shadow('md'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
          )}
        >
          {employee.first_name.charAt(0)}
          {employee.last_name.charAt(0)}
        </div>
        <div className={cm.flex1}>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {fullName}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {employee.title ?? '—'}
            {employee.department ? ` · ${employee.department}` : ''}
          </p>
          <div
            className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }), cm.sp('mt', 3))}
          >
            {employee.email ? (
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  mail
                </span>
                {employee.email}
              </span>
            ) : null}
            <span
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                badge
              </span>
              ID {employee.id.slice(0, 8)}
            </span>
          </div>
        </div>
        <div className={cm.flex({ direction: 'col', align: 'end', gap: 'xs' })}>
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              statusStyle.bg,
            )}
          >
            {t(`employeeDetail.status.${status}`, {}, { defaultValue: statusStyle.label })}
          </span>
          {employee.start_date ? (
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'employeeDetail.startedOn',
                { date: new Date(employee.start_date).toLocaleDateString() },
                { defaultValue: 'Started {{date}}' },
              )}
            </p>
          ) : null}
          <Link
            to={`/employees/${employee.id}/edit`}
            data-testid="employee-edit-link"
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            )}
          >
            {t('employeeDetail.edit', {}, { defaultValue: 'Edit employee' })}
          </Link>
        </div>
      </section>

      <div
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
        )}
      >
        <SectionCard
          title={t('employeeDetail.compensation', {}, { defaultValue: 'Compensation' })}
          icon="payments"
          tint={cm.textColor('primary')}
        >
          <DetailRow
            label={t('employeeDetail.salary', {}, { defaultValue: 'Annual salary' })}
            value={fmtMoney(employee.salary)}
            mono
          />
          <DetailRow
            label={t('employeeDetail.payFrequency', {}, { defaultValue: 'Pay frequency' })}
            value={employee.pay_frequency}
          />
          <DetailRow
            label={t('employeeDetail.ssn', {}, { defaultValue: 'SSN' })}
            value={employee.ssn ?? '—'}
            mono
          />
        </SectionCard>

        <SectionCard
          title={t('employeeDetail.taxes', {}, { defaultValue: 'Tax withholdings' })}
          icon="account_balance"
          tint={cm.textColor('secondary')}
        >
          <DetailRow
            label={t('employeeDetail.filingStatus', {}, { defaultValue: 'Filing status' })}
            value={String(employee.tax_filing_status ?? 'single').replace('_', ' ')}
          />
          {withholdings.length > 0 ? (
            <>
              <DetailRow
                label={t(
                  'employeeDetail.federalAllowances',
                  {},
                  { defaultValue: 'Federal allowances' },
                )}
                value={String(withholdings[0].federal_allowances)}
                mono
              />
              <DetailRow
                label={t(
                  'employeeDetail.stateAllowances',
                  {},
                  { defaultValue: 'State allowances' },
                )}
                value={String(withholdings[0].state_allowances)}
                mono
              />
              <DetailRow
                label={t(
                  'employeeDetail.additionalWithholding',
                  {},
                  { defaultValue: 'Additional per-period' },
                )}
                value={fmtMoney(withholdings[0].additional_withholding)}
                mono
              />
            </>
          ) : (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('employeeDetail.noWithholdings', {}, { defaultValue: 'No W-4 on file yet.' })}
            </p>
          )}
        </SectionCard>

        <SectionCard
          title={t('employeeDetail.deductions', {}, { defaultValue: 'Deductions' })}
          icon="receipt_long"
          tint={cm.textColor('tertiary')}
        >
          {deductionsReady && deductions.length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('employeeDetail.noDeductions', {}, { defaultValue: 'No deductions on file.' })}
            </p>
          ) : (
            deductions.map((d) => (
              <DetailRow
                key={d.id}
                label={d.name}
                sub={
                  d.is_pretax
                    ? t('employeeDetail.preTax', {}, { defaultValue: 'Pre-tax' })
                    : t('employeeDetail.postTax', {}, { defaultValue: 'Post-tax' })
                }
                value={d.is_percentage ? `${d.amount}%` : fmtMoney(d.amount)}
                mono
              />
            ))
          )}
        </SectionCard>
      </div>
    </div>
  )
}

function SectionCard({
  title,
  icon,
  tint,
  full = false,
  children,
}: {
  title: string
  icon: string
  tint: string
  full?: boolean
  children: React.ReactNode
}) {
  const cm = getClassMap()
  return (
    <section
      className={cm.cn(
        cm.sp('p', 6),
        cm.flex({ direction: 'col', gap: 'md' }),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('sm'),
        full ? cm.when({ from: 'lg' }).columnSpan(3) : '',
      )}
    >
      <header className={cm.flex({ align: 'center', gap: 'sm' })}>
        <span
          className={cm.cn(cm.sp('p', 2), cm.roundedFull, cm.bgColor('primary', 10), tint)}
          aria-hidden="true"
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>{icon}</span>
        </span>
        <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.textColor('on-surface'))}>
          {title}
        </h2>
      </header>
      <div className={cm.stack(2)}>{children}</div>
    </section>
  )
}

function DetailRow({
  label,
  sub,
  value,
  mono = false,
}: {
  label: string
  sub?: string
  value: string
  mono?: boolean
}) {
  const cm = getClassMap()
  return (
    <div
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
        {sub ? (
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>{sub}</p>
        ) : null}
      </div>
      <p
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('semibold'),
          cm.textColor('on-surface'),
          mono ? cm.tabularNumbers : '',
        )}
      >
        {value}
      </p>
    </div>
  )
}
