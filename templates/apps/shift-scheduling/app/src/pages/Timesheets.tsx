import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { unwrapSingle } from '../lib/unwrap.js'

interface TimesheetShiftRow {
  id: string
  date: string
  role: string
  time_label: string
  hours: number
  assigned_via: string
  published: boolean
  availability_warning: string | null
}

interface TimesheetRow {
  staff_id: string
  staff_name: string
  staff_initial: string
  role: string
  max_weekly_hours: number
  scheduled_hours: number
  scheduled_shifts: number
  claimed_hours: number
  claimed_shifts: number
  total_hours: number
  shifts: TimesheetShiftRow[]
}

interface TimesheetPayload {
  week_start: string
  total_hours: number
  staff: TimesheetRow[]
}

function isoWeekStart(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  const day = d.getUTCDay()
  d.setUTCDate(d.getUTCDate() + (day === 0 ? -6 : 1 - day))
  return d.toISOString().slice(0, 10)
}

function shiftWeeks(weekStart: string, weeks: number): string {
  const d = new Date(`${weekStart}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + weeks * 7)
  return d.toISOString().slice(0, 10)
}

function weekLabelParts(weekStart: string): { start: string; end: string } {
  const start = new Date(`${weekStart}T00:00:00Z`)
  const end = new Date(`${weekStart}T00:00:00Z`)
  end.setUTCDate(end.getUTCDate() + 6)
  const fmt = (d: Date): string =>
    d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })
  return { start: fmt(start), end: fmt(end) }
}

/** CSV escape per RFC 4180 — quote a field when it contains , " or newline. */
function csvCell(value: string | number): string {
  const s = String(value)
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}

/**
 * Client-side CSV export — no server dependency. Builds the blob from the
 * already-loaded timesheet payload and hands the browser a download link.
 */
function exportCsv(payload: TimesheetPayload): void {
  const header = [
    'staff',
    'role',
    'date',
    'role_on_shift',
    'start_end',
    'hours',
    'assigned_via',
    'published',
  ]
  const lines = [header.join(',')]
  for (const row of payload.staff) {
    for (const s of row.shifts) {
      lines.push(
        [
          csvCell(row.staff_name),
          csvCell(row.role),
          csvCell(s.date),
          csvCell(s.role),
          csvCell(s.time_label),
          csvCell(s.hours),
          csvCell(s.assigned_via),
          csvCell(s.published ? 'yes' : 'no'),
        ].join(','),
      )
    }
    // Totals row per staff member.
    lines.push(
      [
        csvCell(row.staff_name),
        csvCell(row.role),
        csvCell('TOTAL'),
        '',
        '',
        csvCell(Math.round(row.total_hours * 100) / 100),
        csvCell(`scheduled ${row.scheduled_hours} / claimed ${row.claimed_hours}`),
        '',
      ].join(','),
    )
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `timesheets-week-${payload.week_start}.csv`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
  void track({
    name: 'timesheet.exported',
    properties: { week_start: payload.week_start, staff_rows: payload.staff.length },
  })
}

export function Timesheets() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [weekStart, setWeekStart] = useState(() => isoWeekStart(new Date()))
  const [payload, setPayload] = useState<TimesheetPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get(`/api/timesheets?week_start=${weekStart}`)
      .then((res) => {
        if (!cancelled) setPayload(unwrapSingle<TimesheetPayload>(res))
      })
      .catch(() => {
        if (!cancelled) setError(t('nav.failedToLoad', {}, { defaultValue: 'Failed to load.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t, weekStart])

  const label = weekLabelParts(weekStart)

  return (
    <div
      className={cm.cn(
        cm.sp('px', 4),
        cm.sp('py', 6),
        cm.when({ from: 'sm' }).sp('px', 8),
        cm.when({ from: 'sm' }).sp('py', 8),
        cm.stack(6),
      )}
    >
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
            {t('timesheets.eyebrow', {}, { defaultValue: 'Payroll view' })}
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
            {t('timesheets.heading', {}, { defaultValue: 'Timesheets' })}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'timesheets.subheading',
              {},
              {
                defaultValue:
                  'Completed shifts per person per week — scheduled versus claimed, exportable as CSV.',
              },
            )}
          </p>
        </div>
        <button
          type="button"
          data-mol-id="timesheets-export"
          onClick={() => payload && exportCsv(payload)}
          disabled={!payload || payload.staff.length === 0}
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
            cm.when({ on: 'disabled' }).opacity(50),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
            download
          </span>
          {t('timesheets.exportCta', {}, { defaultValue: 'Export CSV' })}
        </button>
      </header>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
        )}
      >
        <header
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' }),
            cm.sp('mb', 4),
          )}
        >
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <button
              type="button"
              data-mol-id="timesheets-prev-week"
              onClick={() => setWeekStart((w) => shiftWeeks(w, -1))}
              aria-label={t('schedule.prevWeek', {}, { defaultValue: 'Previous week' })}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
                cm.iconGlyphFont,
                cm.textSize({ px: 20 }),
              )}
            >
              chevron_left
            </button>
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.tabularNumbers,
                cm.sp('px', 2),
              )}
            >
              {t('schedule.weekRange', label, { defaultValue: '{{start}} – {{end}}' })}
            </h2>
            <button
              type="button"
              data-mol-id="timesheets-next-week"
              onClick={() => setWeekStart((w) => shiftWeeks(w, 1))}
              aria-label={t('schedule.nextWeek', {}, { defaultValue: 'Next week' })}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
                cm.iconGlyphFont,
                cm.textSize({ px: 20 }),
              )}
            >
              chevron_right
            </button>
          </div>
          {payload ? (
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.tabularNumbers,
              )}
            >
              {t(
                'timesheets.totalHours',
                { hours: payload.total_hours },
                { defaultValue: '{{hours}} hours completed' },
              )}
            </span>
          ) : null}
        </header>

        {loading ? (
          <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : error ? (
          <LoadErrorBanner message={error} />
        ) : !payload || payload.staff.length === 0 ? (
          <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('timesheets.empty', {}, { defaultValue: 'No completed shifts this week yet.' })}
          </p>
        ) : (
          <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 20))}>
            {payload.staff.map((row) => {
              const open = expanded === row.staff_id
              const over = row.max_weekly_hours > 0 && row.total_hours > row.max_weekly_hours
              return (
                <li key={row.staff_id} data-mol-id={`timesheet-row-${row.staff_id}`}>
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('py', 3))}>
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
                      {row.staff_initial}
                    </span>
                    <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {row.staff_name}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {row.role} ·{' '}
                        {t(
                          'timesheets.scheduledVsClaimed',
                          { scheduled: row.scheduled_hours, claimed: row.claimed_hours },
                          { defaultValue: '{{scheduled}}h scheduled · {{claimed}}h claimed' },
                        )}
                      </p>
                    </div>
                    <span
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.fontWeight('extrabold'),
                        cm.tabularNumbers,
                        cm.letterSpacing('tight'),
                        over ? cm.textColor('error') : cm.textColor('on-surface'),
                      )}
                    >
                      {Math.round(row.total_hours * 10) / 10}
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('medium'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {' '}
                        / {row.max_weekly_hours}
                        {t(
                          'shiftDetail.hours',
                          { count: row.max_weekly_hours },
                          { defaultValue: 'h' },
                        )}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpanded(open ? null : row.staff_id)}
                      aria-expanded={open}
                      aria-label={t(
                        'timesheets.toggleDetail',
                        {},
                        { defaultValue: 'Toggle shift detail' },
                      )}
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.cornerRadius('lg'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                        cm.transition('colors'),
                        cm.iconGlyphFont,
                        cm.textSize({ px: 20 }),
                      )}
                    >
                      {open ? 'expand_less' : 'expand_more'}
                    </button>
                  </div>
                  {open ? (
                    <ul className={cm.cn(cm.sp('pb', 4), cm.stack(1))}>
                      {row.shifts.map((s) => (
                        <li
                          key={s.id}
                          className={cm.cn(
                            cm.sp('px', 4),
                            cm.sp('py', 2),
                            cm.cornerRadius('lg'),
                            cm.bgColor('surface-container-low'),
                            cm.textSize('sm'),
                            cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                          )}
                        >
                          <span
                            className={cm.cn(cm.tabularNumbers, cm.textColor('on-surface-variant'))}
                          >
                            {s.date} · {s.time_label}
                          </span>
                          <span className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                            {s.availability_warning ? (
                              <span
                                title={t(
                                  'shiftDetail.availabilityWarning',
                                  {},
                                  { defaultValue: 'Outside declared availability' },
                                )}
                                className={cm.cn(
                                  cm.textColor({ var: '--color-warn-flag' }),
                                  cm.iconGlyphFont,
                                  cm.textSize({ px: 16 }),
                                )}
                                aria-hidden="true"
                              >
                                warning
                              </span>
                            ) : null}
                            <span
                              className={cm.cn(
                                cm.textSize('xs'),
                                cm.fontWeight('semibold'),
                                cm.textColor('primary-dark'),
                              )}
                            >
                              {s.role}
                            </span>
                            {s.assigned_via !== 'assigned' ? (
                              <span
                                className={cm.cn(
                                  cm.cornerRadius('full'),
                                  cm.sp('px', 2),
                                  cm.sp('py', 0.5),
                                  cm.textSize({ px: 10 }),
                                  cm.fontWeight('black'),
                                  cm.textTransform('uppercase'),
                                  cm.letterSpacing('wider'),
                                  cm.bgColor('primary', 10),
                                  cm.textColor('primary-dark'),
                                )}
                              >
                                {s.assigned_via}
                              </span>
                            ) : null}
                            <span
                              className={cm.cn(
                                cm.fontWeight('bold'),
                                cm.tabularNumbers,
                                cm.textColor('on-surface'),
                              )}
                            >
                              {s.hours}
                              {t('shiftDetail.hours', { count: s.hours }, { defaultValue: 'h' })}
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
