import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

export interface ScheduleShift {
  id: string
  staff_id: string | null
  staff_name: string
  staff_initial: string
  is_open: boolean
  role: string
  starts_at: string
  ends_at: string
  date: string
  start_time: string
  end_time: string
  time_label: string
  duration_hours: number
  published: boolean
  notes: string
  availability_warning: string | null
}

interface StaffOption {
  id: string
  name: string
  avatar_initial: string
  role: string
}

const ROLE_COLOR: Record<string, string> = {
  'Shift Lead': 'var(--color-role-lead)',
  Barista: 'var(--color-role-barista)',
  Cashier: 'var(--color-role-cashier)',
  Cook: 'var(--color-role-cook)',
}

function roleColor(role: string): string {
  return ROLE_COLOR[role] ?? 'var(--color-role-general)'
}

/** Monday-based week helpers mirrored from the API (single source: week math is stable). */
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

function weekDates(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${weekStart}T00:00:00Z`)
    d.setUTCDate(d.getUTCDate() + i)
    return d.toISOString().slice(0, 10)
  })
}

function weekLabelParts(weekStart: string): { start: string; end: string } {
  const start = new Date(`${weekStart}T00:00:00Z`)
  const end = new Date(`${weekStart}T00:00:00Z`)
  end.setUTCDate(end.getUTCDate() + 6)
  const fmt = (d: Date): string =>
    d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' })
  return { start: fmt(start), end: fmt(end) }
}

const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const

export function Schedule() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [weekStart, setWeekStart] = useState(() => isoWeekStart(new Date()))
  const [shifts, setShifts] = useState<ScheduleShift[]>([])
  const [staff, setStaff] = useState<StaffOption[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [composing, setComposing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [publishing, setPublishing] = useState(false)
  const [draft, setDraft] = useState({
    staff_id: '',
    role: 'Barista',
    date: '',
    start_time: '09:00',
    end_time: '17:00',
    notes: '',
  })

  const dates = useMemo(() => weekDates(weekStart), [weekStart])
  const label = weekLabelParts(weekStart)

  const rows = useMemo(() => {
    // Every staff row (including inactive ones holding shifts this week) + a
    // trailing "Open shifts" pseudo-row for the unassigned blocks.
    const seen = new Set<string>()
    const list: { key: string; id: string | null; name: string; initial: string }[] = []
    for (const s of staff) {
      if (s.id == null) continue
      list.push({ key: s.id, id: s.id, name: s.name, initial: s.avatar_initial })
      seen.add(String(s.id))
    }
    for (const sh of shifts) {
      if (sh.staff_id && !seen.has(String(sh.staff_id))) {
        list.push({
          key: sh.staff_id,
          id: sh.staff_id,
          name: sh.staff_name || 'Unknown',
          initial: sh.staff_initial || '?',
        })
        seen.add(String(sh.staff_id))
      }
    }
    list.push({
      key: '__open__',
      id: null,
      name: t('schedule.openRow', {}, { defaultValue: 'Open shifts' }),
      initial: '?',
    })
    return list
  }, [staff, shifts, t])

  const publishedCount = shifts.filter((s) => s.published).length
  const draftCount = shifts.length - publishedCount
  const allPublished = shifts.length > 0 && draftCount === 0

  function refresh(): Promise<void> {
    return Promise.all([http.get(`/api/shifts?week_start=${weekStart}`), http.get('/api/staff')])
      .then(([sRes, eRes]) => {
        setShifts(unwrapList<ScheduleShift>(sRes))
        setStaff(unwrapList<StaffOption>(eRes))
      })
      .catch(() => {
        setError(t('nav.failedToLoad', {}, { defaultValue: 'Failed to load.' }))
      })
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get(`/api/shifts?week_start=${weekStart}`).catch(() => null),
      http.get('/api/staff').catch(() => null),
    ])
      .then(([sRes, eRes]) => {
        if (cancelled) return
        setShifts(unwrapList<ScheduleShift>(sRes))
        setStaff(unwrapList<StaffOption>(eRes))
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

  async function submitNew(): Promise<void> {
    setSubmitError(null)
    if (!draft.date || !draft.start_time || !draft.end_time) {
      setSubmitError(
        t('schedule.dateRequired', {}, { defaultValue: 'Date, start, and end time are required.' }),
      )
      return
    }
    setSubmitting(true)
    try {
      const created = await http.post('/api/shifts', {
        staff_id: draft.staff_id || null,
        role: draft.role,
        date: draft.date,
        start_time: draft.start_time,
        end_time: draft.end_time,
        notes: draft.notes || '',
      })
      const newShift = unwrapSingle<{ id: string; is_open: boolean }>(created)
      void track({
        name: 'shift.created',
        properties: {
          shift_id: newShift?.id,
          role: draft.role,
          open: !draft.staff_id,
          week_start: weekStart,
        },
      })
      setComposing(false)
      setDraft({
        staff_id: '',
        role: 'Barista',
        date: '',
        start_time: '09:00',
        end_time: '17:00',
        notes: '',
      })
      await refresh()
    } catch (err) {
      const msg =
        (err && typeof err === 'object' && 'message' in err ? String(err.message) : '') ||
        t('schedule.submitFailed', {}, { defaultValue: 'Failed to create the shift.' })
      setSubmitError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  async function togglePublish(publish: boolean): Promise<void> {
    setPublishing(true)
    setError(null)
    try {
      const result = await http.post('/api/shifts/publish', {
        week_start: weekStart,
        published: publish,
      })
      const payload = unwrapSingle<{ count: number }>(result)
      void track({
        name: publish ? 'schedule.published' : 'schedule.unpublished',
        properties: { week_start: weekStart, count: payload?.count },
      })
      await refresh()
    } catch (_err) {
      setError(t('schedule.publishFailed', {}, { defaultValue: 'Publish failed.' }))
    } finally {
      setPublishing(false)
    }
  }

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
            {t('schedule.eyebrow', {}, { defaultValue: 'Roster' })}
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
            {t('schedule.heading', {}, { defaultValue: 'Weekly schedule' })}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'schedule.subheading',
              {},
              { defaultValue: 'Assign shifts, leave gaps open, publish when the week is ready.' },
            )}
          </p>
        </div>
        <div className={cm.flex({ align: 'center', gap: 'sm' })}>
          <button
            type="button"
            data-mol-id="schedule-add-shift"
            onClick={() => setComposing((v) => !v)}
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
              {composing ? 'close' : 'add'}
            </span>
            {composing
              ? t('common.cancel', {}, { defaultValue: 'Cancel' })
              : t('schedule.addShift', {}, { defaultValue: 'Add shift' })}
          </button>
          <button
            type="button"
            data-mol-id="schedule-publish"
            onClick={() => togglePublish(!allPublished)}
            disabled={publishing || shifts.length === 0}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.transition('all'),
              cm.when({ on: 'disabled' }).opacity(50),
              allPublished
                ? cm.cn(
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  )
                : cm.cn(
                    cm.bgColor({ var: '--color-published' }),
                    cm.textColor('white'),
                    cm.borderColor('transparent'),
                    cm.shadow('md'),
                    cm.when({ on: 'hover' }).opacity(90),
                  ),
            )}
          >
            {/* 'unpublish' is not in the shared icon-font subset (renders as
                literal text) — reuse the proven 'publish' glyph, flipped. */}
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 18 }),
                allPublished ? cm.rotate(180) : '',
              )}
              aria-hidden="true"
            >
              publish
            </span>
            {allPublished
              ? t('schedule.unpublish', {}, { defaultValue: 'Unpublish week' })
              : t('schedule.publishWeek', {}, { defaultValue: 'Publish week' })}
          </button>
        </div>
      </header>

      {composing ? (
        <section
          data-mol-id="schedule-compose"
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('sm'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('schedule.compose.heading', {}, { defaultValue: 'New shift' })}
          </h2>
          <div className={cm.cn(cm.sp('mt', 4), cm.grid({ cols: 5, gap: 'md' }))}>
            <label className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('schedule.compose.assignee', {}, { defaultValue: 'Assign to' })}
              </span>
              <select
                value={draft.staff_id}
                onChange={(e) => setDraft({ ...draft, staff_id: e.target.value })}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.bgColor('surface-container-low'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.outline('none'),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                )}
              >
                <option value="">
                  {t('schedule.compose.openShift', {}, { defaultValue: 'Open shift (unassigned)' })}
                </option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} · {s.role}
                  </option>
                ))}
              </select>
            </label>
            <label className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('form.role', {}, { defaultValue: 'Role' })}
              </span>
              <input
                type="text"
                list="schedule-roles"
                value={draft.role}
                onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.bgColor('surface-container-low'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.outline('none'),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                )}
              />
              <datalist id="schedule-roles">
                <option value="Shift Lead" />
                <option value="Barista" />
                <option value="Cashier" />
                <option value="Cook" />
              </datalist>
            </label>
            <label className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('form.date', {}, { defaultValue: 'Date' })}
              </span>
              <input
                type="date"
                value={draft.date}
                min={dates[0]}
                max={dates[6]}
                onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.bgColor('surface-container-low'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.outline('none'),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                )}
              />
            </label>
            <label className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('schedule.compose.start', {}, { defaultValue: 'Starts' })}
              </span>
              <input
                type="time"
                value={draft.start_time}
                onChange={(e) => setDraft({ ...draft, start_time: e.target.value })}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.bgColor('surface-container-low'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.outline('none'),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                )}
              />
            </label>
            <label className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('schedule.compose.end', {}, { defaultValue: 'Ends' })}
              </span>
              <input
                type="time"
                value={draft.end_time}
                onChange={(e) => setDraft({ ...draft, end_time: e.target.value })}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.bgColor('surface-container-low'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.outline('none'),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                )}
              />
            </label>
            <label className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.columnSpan(5))}>
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('schedule.compose.notes', {}, { defaultValue: 'Notes (optional)' })}
              </span>
              <input
                type="text"
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.bgColor('surface-container-low'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.outline('none'),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface'),
                )}
              />
            </label>
          </div>
          {submitError ? (
            <p
              data-mol-id="schedule-compose-error"
              className={cm.cn(
                cm.sp('mt', 3),
                cm.textColor('error'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
              )}
            >
              {submitError}
            </p>
          ) : null}
          <div className={cm.cn(cm.sp('mt', 4), cm.flex({ align: 'center', gap: 'sm' }))}>
            <button
              type="button"
              onClick={submitNew}
              disabled={submitting}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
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
              {submitting
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('schedule.compose.submit', {}, { defaultValue: 'Add shift' })}
            </button>
          </div>
        </section>
      ) : null}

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
              data-mol-id="schedule-prev-week"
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
              data-mol-id="schedule-week-label"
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
              data-mol-id="schedule-next-week"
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
            <button
              type="button"
              data-mol-id="schedule-this-week"
              onClick={() => setWeekStart(isoWeekStart(new Date()))}
              className={cm.cn(
                cm.sp('ml', 2),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.cornerRadius('lg'),
                cm.bgColor('surface-container-low'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.transition('colors'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('schedule.thisWeek', {}, { defaultValue: 'Today' })}
            </button>
          </div>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            <span
              className={cm.cn(
                cm.sp('px', 2),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.cornerRadius('full'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                allPublished
                  ? cm.cn(
                      cm.bgColor({ var: '--color-published-bg' }),
                      cm.textColor({ var: '--color-published' }),
                    )
                  : cm.cn(
                      cm.bgColor({ var: '--color-draft-bg' }),
                      cm.textColor({ var: '--color-draft' }),
                    ),
              )}
              data-mol-id="schedule-publish-state"
            >
              {allPublished
                ? t('schedule.state.published', {}, { defaultValue: 'Published' })
                : t(
                    'schedule.state.draftCount',
                    { count: draftCount },
                    { defaultValue: 'Draft · {{count}} unpublished' },
                  )}
            </span>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.tabularNumbers,
              )}
            >
              {t(
                'schedule.shiftCount',
                { count: shifts.length },
                { defaultValue: '{{count}} shifts' },
              )}
            </span>
          </div>
        </header>

        {loading ? (
          <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : error ? (
          <LoadErrorBanner message={error} onRetry={refresh} />
        ) : (
          <div className={cm.cn(cm.overflow('auto', 'x'))}>
            <table
              className={cm.cn(cm.w('full'), cm.minW({ px: 900 }), cm.tableBorders('separate'))}
              style={{ borderSpacing: '0 2px' }}
            >
              <thead>
                <tr>
                  <th
                    scope="col"
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.textAlign('left'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                      cm.w(44),
                    )}
                  >
                    {t('schedule.staffColumn', {}, { defaultValue: 'Staff' })}
                  </th>
                  {dates.map((d, i) => (
                    <th
                      key={d}
                      scope="col"
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 2),
                        cm.textAlign('left'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(`schedule.weekday.${DAY_KEYS[i]}`, {}, { defaultValue: DAY_LABELS[i] })}{' '}
                      <span className={cm.cn(cm.tabularNumbers, cm.fontWeight('semibold'))}>
                        {new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, {
                          day: 'numeric',
                          timeZone: 'UTC',
                        })}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.key}
                    className={cm.cn(row.id == null ? cm.bgColor('surface-container-low', 60) : '')}
                  >
                    <th
                      scope="row"
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.textAlign('left'),
                        cm.verticalAlign('middle'),
                        cm.cornerRadius('xl', 'left'),
                        row.id == null ? cm.bgColor('primary', 5) : '',
                      )}
                    >
                      <span className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                        <span
                          className={cm.cn(
                            cm.display('grid'),
                            cm.h(8),
                            cm.w(8),
                            cm.flexShrink(0),
                            cm.placeItems('center'),
                            cm.cornerRadius('full'),
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                            row.id == null
                              ? cm.cn(cm.bgColor('primary', 10), cm.textColor('primary-dark'))
                              : cm.cn(
                                  cm.bgColor('surface-container-low'),
                                  cm.textColor('on-surface-variant'),
                                ),
                          )}
                        >
                          {row.initial}
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('semibold'),
                            row.id == null
                              ? cm.textColor('primary-dark')
                              : cm.textColor('on-surface'),
                          )}
                        >
                          {row.name}
                        </span>
                      </span>
                    </th>
                    {dates.map((d) => {
                      const cells = shifts.filter(
                        (s) => (s.staff_id ?? null) === (row.id ?? null) && s.date === d,
                      )
                      return (
                        <td
                          key={d}
                          className={cm.cn(
                            cm.sp('px', 1),
                            cm.sp('py', 1),
                            cm.verticalAlign('top'),
                            cm.cornerRadius('xl', 'right'),
                          )}
                        >
                          <div className={cm.cn(cm.stack(1))}>
                            {cells.map((s) => (
                              <Link
                                key={s.id}
                                to={`/shifts/${s.id}`}
                                data-mol-id={`schedule-shift-${s.id}`}
                                title={`${s.role} · ${s.time_label}${s.availability_warning ? ' · ⚠' : ''}`}
                                className={cm.cn(
                                  cm.sp('px', 2),
                                  cm.sp('py', 2),
                                  cm.display('block'),
                                  cm.cornerRadius('lg'),
                                  cm.textSize({ px: 11 }),
                                  cm.fontWeight('bold'),
                                  cm.letterSpacing('tight'),
                                  cm.textTruncate,
                                  s.is_open
                                    ? cm.cn(
                                        cm.borderWidth(),
                                        cm.borderStyle('dashed'),
                                        cm.borderColor('outline-variant', undefined, 60),
                                        cm.textColor('on-surface-variant'),
                                        cm.bgColor('surface-container-lowest'),
                                      )
                                    : cm.textColor('on-primary'),
                                  !s.published ? cm.opacity(60) : '',
                                )}
                                style={
                                  s.is_open ? undefined : { backgroundColor: roleColor(s.role) }
                                }
                              >
                                {s.availability_warning ? (
                                  <span aria-hidden="true" className={cm.sp('mr', 1)}>
                                    ⚠
                                  </span>
                                ) : null}
                                {s.is_open ? `${s.role} · open` : `${s.role} · ${s.time_label}`}
                              </Link>
                            ))}
                          </div>
                        </td>
                      )
                    })}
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
