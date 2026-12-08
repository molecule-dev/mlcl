import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import type { EmployeeStatus } from '../components/EmployeeStatusPill.js'
import { EmployeeStatusPill } from '../components/EmployeeStatusPill.js'
import { unwrapList } from '../lib/unwrap.js'

interface Employee {
  id: string
  employee_id: string
  name: string
  avatar_initial: string
  email: string
  title: string
  department: string
  manager_name: string
  office: string
  status: EmployeeStatus
  hire_date: string
  tenure_years: number
}

const FILTERS: { key: 'all' | EmployeeStatus; defaultLabel: string }[] = [
  { key: 'all', defaultLabel: 'All' },
  { key: 'active', defaultLabel: 'Active' },
  { key: 'on-leave', defaultLabel: 'On leave' },
  { key: 'probation', defaultLabel: 'Probation' },
  { key: 'terminated', defaultLabel: 'Terminated' },
]

export function Employees() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['key']>('all')

  const load = useCallback((): Promise<void> => {
    setLoading(true)
    return http
      .get('/api/employees')
      .then((res) => {
        setEmployees(unwrapList<Employee>(res))
      })
      .catch(() => {
        setError(t('employees.loadError', {}, { defaultValue: 'Failed to load employees.' }))
      })
      .finally(() => {
        setLoading(false)
      })
  }, [http, t])

  useEffect(() => {
    void load()
  }, [load])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return employees.filter((e) => {
      if (filter !== 'all' && e.status !== filter) return false
      if (!q) return true
      return (
        e.name.toLowerCase().includes(q) ||
        e.title.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q) ||
        e.employee_id.toLowerCase().includes(q)
      )
    })
  }, [employees, query, filter])

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.stack(6))}>
      <header className={cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary-dark'),
            )}
          >
            {t('employees.eyebrow', {}, { defaultValue: 'People · directory' })}
          </p>
          <h1
            className={cm.cn(
              cm.sp('mt', 2),
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('employees.heading', {}, { defaultValue: 'Employees' })}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'employees.subheading',
              { count: employees.length },
              { defaultValue: '{{count}} people across every department.' },
            )}
          </p>
        </div>
        <Link
          to="/employees/new"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.cornerRadius('xl'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.shadow('md'),
            cm.shadowColor('primary', 20),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
            person_add
          </span>
          {t('employees.cta', {}, { defaultValue: 'Add employee' })}
        </Link>
      </header>

      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
          cm.flex({ align: 'center', wrap: 'wrap', gap: 'md' }),
        )}
      >
        <div
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.display('flex'),
            cm.flexFactor(1),
            cm.alignItems('center'),
            cm.gap(3),
            cm.cornerRadius('full'),
            cm.bgColor('surface-container-low'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.when({ on: 'focus-within' }).borderColor('primary'),
            cm.when({ on: 'focus-within' }).ring(2),
            cm.when({ on: 'focus-within' }).ringColor('primary', 20),
            cm.transition('all'),
            cm.minW({ rem: 14 }),
          )}
        >
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 18 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            search
          </span>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              'employees.searchPlaceholder',
              {},
              { defaultValue: 'Search employees, departments, IDs…' },
            )}
            className={cm.cn(
              cm.fontWeight('medium'),
              cm.textSize('sm'),
              cm.flexFactor(1),
              cm.bgColor('transparent'),
              cm.borderStyle('none'),
              cm.outline('none'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 70),
            )}
          />
        </div>
        <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
          {FILTERS.map((f) => {
            const active = filter === f.key
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.display('inline-flex'),
                  cm.minH({ px: 36 }),
                  cm.alignItems('center'),
                  cm.cornerRadius('full'),
                  cm.sp('py', 2),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.transition('colors'),
                  active
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                    : cm.cn(
                        cm.bgColor('surface-container-low'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      ),
                )}
              >
                {t(`employees.filter.${f.key}`, {}, { defaultValue: f.defaultLabel })}
              </button>
            )
          })}
        </div>
      </div>

      <section
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
          cm.overflow('hidden'),
        )}
      >
        {loading ? (
          <p className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
            {t('employees.loading', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : error ? (
          <LoadErrorBanner message={error} onRetry={load} />
        ) : filtered.length === 0 ? (
          <p className={cm.cn(cm.sp('p', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('employees.empty', {}, { defaultValue: 'No matches.' })}
          </p>
        ) : (
          <div className={cm.overflow('auto', 'x')}>
            <table
              className={cm.cn(
                cm.w('full'),
                cm.minW({ px: 720 }),
                cm.textAlign('left'),
                cm.textSize('sm'),
              )}
            >
              <thead className={cm.cn(cm.bgColor('surface-container-low'))}>
                <tr>
                  <th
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
                    {t('form.name', {}, { defaultValue: 'Name' })}
                  </th>
                  <th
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
                    {t('form.title', {}, { defaultValue: 'Title' })}
                  </th>
                  <th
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
                    {t('employees.col.department', {}, { defaultValue: 'Department' })}
                  </th>
                  <th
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
                    {t('employees.col.manager', {}, { defaultValue: 'Manager' })}
                  </th>
                  <th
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
                    {t('employees.col.id', {}, { defaultValue: 'ID' })}
                  </th>
                  <th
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
                    {t('nav.status', {}, { defaultValue: 'Status' })}
                  </th>
                </tr>
              </thead>
              <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 20))}>
                {filtered.map((emp) => (
                  <tr
                    key={emp.id}
                    className={cm.cn(
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                    )}
                  >
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                      <Link
                        to={`/employees/${emp.id}`}
                        className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}
                      >
                        <span
                          className={cm.cn(
                            cm.display('grid'),
                            cm.h(10),
                            cm.w(10),
                            cm.placeItems('center'),
                            cm.cornerRadius('full'),
                            cm.bgColor('primary', 10),
                            cm.textColor('primary-dark'),
                            cm.fontWeight('bold'),
                            cm.shrink0,
                          )}
                        >
                          {emp.avatar_initial}
                        </span>
                        <span>
                          <span
                            className={cm.cn(
                              cm.fontWeight('semibold'),
                              cm.display('block'),
                              cm.textColor('on-surface'),
                              cm.when({ on: 'hover' }).textColor('primary'),
                              cm.transition('colors'),
                            )}
                          >
                            {emp.name}
                          </span>
                          <span
                            className={cm.cn(
                              cm.display('block'),
                              cm.textSize('xs'),
                              cm.textColor('on-surface-variant'),
                            )}
                          >
                            {emp.email}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td
                      className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.textColor('on-surface'))}
                    >
                      {emp.title}
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.sp('py', 1),
                          cm.cornerRadius('full'),
                          cm.bgColor('primary', 10),
                          cm.textColor('primary-dark'),
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                        )}
                      >
                        {emp.department}
                      </span>
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {emp.manager_name}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textColor('on-surface-variant'),
                        cm.fontFamily('mono'),
                        cm.tabularNumbers,
                      )}
                    >
                      {emp.employee_id}
                    </td>
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                      <EmployeeStatusPill status={emp.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
