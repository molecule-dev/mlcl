import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { fmtMoney } from '../lib/money.js'

export interface Employee {
  id: string
  first_name: string
  last_name: string
  email?: string
  department: string | null
  title: string | null
  salary: number | string
  pay_frequency?: string
  status: string
}

interface EmployeesTableProps {
  employees: Employee[]
  loading?: boolean
}

// Every avatar bg must hold >=4.5:1 with white initials (axe color-contrast).
const AVATAR_COLORS = ['#0e7490', '#047857', '#7c3aed', '#dc2626', '#0369a1', '#b45309']

function avatarColor(name: string): string {
  let hash = 0
  for (const ch of name) hash = ch.charCodeAt(0) + ((hash << 5) - hash)
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]
}

const STATUS_STYLES: Record<string, { bg: string; color: string; defaultLabel: string }> = {
  active: {
    bg: 'var(--mol-color-success-light)',
    color: 'var(--mol-color-success)',
    defaultLabel: 'ACTIVE',
  },
  on_leave: {
    bg: 'var(--mol-color-warning-light)',
    color: 'var(--mol-color-warning)',
    defaultLabel: 'ON LEAVE',
  },
  inactive: {
    bg: 'var(--mol-color-error-light)',
    color: 'var(--mol-color-error)',
    defaultLabel: 'INACTIVE',
  },
  pending: {
    bg: 'var(--mol-color-info-light)',
    color: 'var(--mol-color-info)',
    defaultLabel: 'PENDING',
  },
  terminated: {
    bg: 'var(--mol-color-error-light)',
    color: 'var(--mol-color-error)',
    defaultLabel: 'TERMINATED',
  },
}

/**
 * Editorial employees table — avatar chip, name + email stacked,
 * department, title, annual salary (tabular-nums right-aligned), and
 * status pill with brand-derived semantic colors. Hover lifts row.
 *
 * Translated from crm/CompaniesTable.tsx + CompanyRow.tsx.
 */
export function EmployeesTable({ employees, loading = false }: EmployeesTableProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()

  return (
    <div className={cm.w('full')}>
      <div
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 3),
          cm.grid({ cols: 12 }),
          cm.alignItems('center'),
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
          // Phone: only name + salary are shown, so the column captions
          // would describe columns that aren't there.
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('grid'),
        )}
      >
        <span className={cm.columnSpan(4)}>
          {t('employeesTable.col.name', {}, { defaultValue: 'Employee' })}
        </span>
        <span className={cm.columnSpan(2)}>
          {t('employeesTable.col.department', {}, { defaultValue: 'Department' })}
        </span>
        <span className={cm.columnSpan(3)}>{t('form.title', {}, { defaultValue: 'Title' })}</span>
        <span className={cm.cn(cm.columnSpan(2), cm.textAlign('right'))}>
          {t('employeesTable.col.salary', {}, { defaultValue: 'Salary' })}
        </span>
        <span className={cm.cn(cm.columnSpan(1), cm.textAlign('right'))}>
          {t('nav.status', {}, { defaultValue: 'Status' })}
        </span>
      </div>

      <div className={cm.cn(cm.sp('mt', 1), cm.spaceBetween(1.5, 'vertical'))}>
        {loading
          ? Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 4),
                  cm.grid({ cols: 12 }),
                  cm.alignItems('center'),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('xl'),
                  cm.shadow('sm'),
                  cm.animation('pulse'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center' }),
                    cm.columnSpan(12),
                    cm.when({ from: 'md' }).columnSpan(4),
                    cm.gap(3),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(10),
                      cm.h(10),
                      cm.roundedFull,
                      cm.bgColor('surface-container'),
                    )}
                  />
                  <div className={cm.cn(cm.flex1, cm.spaceBetween(1.5, 'vertical'))}>
                    <div
                      className={cm.cn(
                        cm.h(3),
                        cm.w(32),
                        cm.cornerRadius('default'),
                        cm.bgColor('surface-container'),
                      )}
                    />
                    <div
                      className={cm.cn(
                        cm.h(2),
                        cm.w(24),
                        cm.cornerRadius('default'),
                        cm.bgColor('surface-container'),
                      )}
                    />
                  </div>
                </div>
                <div
                  className={cm.cn(
                    cm.display('hidden'),
                    cm.when({ from: 'md' }).display('block'),
                    cm.when({ from: 'md' }).columnSpan(2),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.h(3),
                      cm.w(20),
                      cm.cornerRadius('default'),
                      cm.bgColor('surface-container'),
                    )}
                  />
                </div>
                <div
                  className={cm.cn(
                    cm.display('hidden'),
                    cm.when({ from: 'md' }).display('block'),
                    cm.when({ from: 'md' }).columnSpan(3),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.h(3),
                      cm.w(28),
                      cm.cornerRadius('default'),
                      cm.bgColor('surface-container'),
                    )}
                  />
                </div>
                <div className={cm.cn(cm.columnSpan(7), cm.when({ from: 'md' }).columnSpan(2))}>
                  <div
                    className={cm.cn(
                      cm.h(3),
                      cm.w(16),
                      cm.cornerRadius('default'),
                      cm.bgColor('surface-container'),
                      cm.sp('ml', 'auto'),
                    )}
                  />
                </div>
                <div className={cm.cn(cm.columnSpan(5), cm.when({ from: 'md' }).columnSpan(1))}>
                  <div
                    className={cm.cn(
                      cm.h(5),
                      cm.w(16),
                      cm.roundedFull,
                      cm.bgColor('surface-container'),
                      cm.sp('ml', 'auto'),
                    )}
                  />
                </div>
              </div>
            ))
          : employees.map((emp) => {
              const fullName = `${emp.first_name} ${emp.last_name}`
              const initials =
                `${emp.first_name[0] ?? ''}${emp.last_name[0] ?? ''}`.toUpperCase() || '?'
              const status = (emp.status ?? 'active').toLowerCase()
              const style = STATUS_STYLES[status] ?? STATUS_STYLES.active
              return (
                <div
                  key={emp.id}
                  className={cm.cn(
                    cm.grid({ cols: 12 }),
                    cm.sp('px', 6),
                    cm.sp('py', 4),
                    cm.cursorPointer,
                    cm.alignItems('center'),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('xl'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.transition('all'),
                    cm.duration(200),
                    cm.shadow('sm'),
                    'group',
                  )}
                  onClick={() => navigate(`/employees/${emp.id}`)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      navigate(`/employees/${emp.id}`)
                    }
                  }}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.columnSpan(12),
                      cm.when({ from: 'md' }).columnSpan(4),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.w(10),
                        cm.h(10),
                        cm.roundedFull,
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.fontWeight('bold'),
                        cm.textSize('sm'),
                        cm.textColor('white'),
                        cm.shadow('sm'),
                      )}
                      style={{ backgroundColor: avatarColor(fullName) }}
                      aria-hidden="true"
                    >
                      {initials}
                    </div>
                    <div className={cm.cn(cm.minW(0))}>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                          cm.textColor('on-surface'),
                          cm.textTruncate,
                        )}
                      >
                        {fullName}
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.textTruncate,
                        )}
                      >
                        {emp.email ?? t('common.noValue', {}, { defaultValue: '—' })}
                      </p>
                    </div>
                  </div>
                  {/* Department + title carry no weight on a phone —
                      they live on the employee detail page. */}
                  <div
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.display('hidden'),
                      cm.when({ from: 'md' }).display('block'),
                      cm.when({ from: 'md' }).columnSpan(2),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {emp.department ?? t('common.noValue', {}, { defaultValue: '—' })}
                  </div>
                  <div
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.display('hidden'),
                      cm.when({ from: 'md' }).display('block'),
                      cm.when({ from: 'md' }).columnSpan(3),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {emp.title ?? t('common.noValue', {}, { defaultValue: '—' })}
                  </div>
                  <div
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.columnSpan(7),
                      cm.when({ from: 'md' }).columnSpan(2),
                      cm.textColor('on-surface'),
                      cm.tabularNumbers,
                      cm.textAlign('right'),
                    )}
                  >
                    {fmtMoney(emp.salary)}
                  </div>
                  <div
                    className={cm.cn(
                      cm.columnSpan(5),
                      cm.when({ from: 'md' }).columnSpan(1),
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
                      style={{ backgroundColor: style.bg, color: style.color }}
                    >
                      {t(
                        `employeesTable.status.${status}`,
                        {},
                        { defaultValue: style.defaultLabel },
                      )}
                    </span>
                  </div>
                </div>
              )
            })}

        {!loading && employees.length === 0 ? (
          <div
            className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('on-surface-variant'))}
          >
            {t(
              'employeesTable.empty',
              {},
              { defaultValue: 'No employees yet. Add your first hire.' },
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}
