import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Window {
  id: string
  staff_id: string
  staff_name: string
  staff_initial: string
  weekday: number
  start_time: string
  end_time: string
}

interface Blackout {
  id: string
  staff_id: string
  staff_name: string
  staff_initial: string
  date: string
  reason: string
}

interface StaffOption {
  id: string
  name: string
  avatar_initial: string
}

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const
const DAY_LABELS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const

export function Availability() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [windows, setWindows] = useState<Window[]>([])
  const [blackouts, setBlackouts] = useState<Blackout[]>([])
  const [staff, setStaff] = useState<StaffOption[]>([])
  const [selectedStaff, setSelectedStaff] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState({ weekday: 1, start_time: '09:00', end_time: '17:00' })
  const [blackoutDraft, setBlackoutDraft] = useState({ date: '', reason: '' })
  const [submitError, setSubmitError] = useState<string | null>(null)

  function refresh(): Promise<void> {
    return Promise.all([
      http.get('/api/availabilities'),
      http.get('/api/availabilities/blackouts'),
      http.get('/api/staff'),
    ])
      .then(([wRes, bRes, sRes]) => {
        setWindows(unwrapList<Window>(wRes))
        setBlackouts(unwrapList<Blackout>(bRes))
        setStaff(unwrapList<StaffOption>(sRes))
      })
      .catch(() => {
        setError(t('nav.failedToLoad', {}, { defaultValue: 'Failed to load.' }))
      })
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get('/api/availabilities').catch(() => null),
      http.get('/api/availabilities/blackouts').catch(() => null),
      http.get('/api/staff').catch(() => null),
    ])
      .then(([wRes, bRes, sRes]) => {
        if (cancelled) return
        setWindows(unwrapList<Window>(wRes))
        setBlackouts(unwrapList<Blackout>(bRes))
        setStaff(unwrapList<StaffOption>(sRes))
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
  }, [http, t])

  const visibleWindows = selectedStaff
    ? windows.filter((w) => w.staff_id === selectedStaff)
    : windows
  const visibleBlackouts = selectedStaff
    ? blackouts.filter((b) => b.staff_id === selectedStaff)
    : blackouts

  async function addWindow(): Promise<void> {
    setSubmitError(null)
    if (!selectedStaff) {
      setSubmitError(
        t('availability.pickStaff', {}, { defaultValue: 'Pick a staff member first.' }),
      )
      return
    }
    try {
      const created = await http.post('/api/availabilities', {
        staff_id: selectedStaff,
        weekday: draft.weekday,
        start_time: draft.start_time,
        end_time: draft.end_time,
      })
      const createdWindow = unwrapSingle<{ id: string }>(created)
      void track({
        name: 'availability.window_added',
        properties: {
          window_id: createdWindow?.id,
          staff_id: selectedStaff,
          weekday: draft.weekday,
        },
      })
      await refresh()
    } catch (err) {
      const msg =
        (err && typeof err === 'object' && 'message' in err ? String(err.message) : '') ||
        t('availability.addFailed', {}, { defaultValue: 'Could not add the window.' })
      setSubmitError(msg)
    }
  }

  async function removeWindow(id: string): Promise<void> {
    try {
      await http.delete(`/api/availabilities/${id}`)
      void track({ name: 'availability.window_removed', properties: { window_id: id } })
    } catch (_err) {
      // Surface the failure — a silent no-op reads as "the button is broken".
      setSubmitError(
        t('availability.removeFailed', {}, { defaultValue: 'Could not remove the window.' }),
      )
    }
    await refresh()
  }

  async function addBlackout(): Promise<void> {
    setSubmitError(null)
    if (!selectedStaff || !blackoutDraft.date) {
      setSubmitError(
        t('availability.blackoutRequired', {}, { defaultValue: 'Pick a person and a date.' }),
      )
      return
    }
    try {
      const created = await http.post('/api/availabilities/blackouts', {
        staff_id: selectedStaff,
        date: blackoutDraft.date,
        reason: blackoutDraft.reason || '',
      })
      const blackout = unwrapSingle<{ id: string }>(created)
      void track({
        name: 'availability.blackout_added',
        properties: {
          blackout_id: blackout?.id,
          staff_id: selectedStaff,
          date: blackoutDraft.date,
        },
      })
      setBlackoutDraft({ date: '', reason: '' })
      await refresh()
    } catch (err) {
      const msg =
        (err && typeof err === 'object' && 'message' in err ? String(err.message) : '') ||
        t('availability.blackoutFailed', {}, { defaultValue: 'Could not add the black-out.' })
      setSubmitError(msg)
    }
  }

  async function removeBlackout(id: string): Promise<void> {
    try {
      await http.delete(`/api/availabilities/blackouts/${id}`)
      void track({ name: 'availability.blackout_removed', properties: { blackout_id: id } })
    } catch (_err) {
      setSubmitError(
        t(
          'availability.blackoutRemoveFailed',
          {},
          { defaultValue: 'Could not remove the black-out.' },
        ),
      )
    }
    await refresh()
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
            {t('availability.eyebrow', {}, { defaultValue: 'When people can work' })}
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
            {t('availability.heading', {}, { defaultValue: 'Availability' })}
          </h1>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'availability.subheading',
              {},
              {
                defaultValue:
                  'Recurring weekly windows and one-off black-out dates. Scheduling outside them is allowed but flagged.',
              },
            )}
          </p>
        </div>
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
            {t('availability.showFor', {}, { defaultValue: 'Show' })}
          </span>
          <select
            value={selectedStaff}
            onChange={(e) => setSelectedStaff(e.target.value)}
            data-mol-id="availability-staff-select"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.bgColor('surface-container-lowest'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.outline('none'),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface'),
            )}
          >
            <option value="">{t('availability.everyone', {}, { defaultValue: 'Everyone' })}</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      </header>

      {submitError ? (
        <p
          data-mol-id="availability-error"
          className={cm.cn(cm.textColor('error'), cm.textSize('sm'), cm.fontWeight('semibold'))}
        >
          {submitError}
        </p>
      ) : null}

      {loading ? (
        <p className={cm.cn(cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : error ? (
        <LoadErrorBanner message={error} onRetry={refresh} />
      ) : (
        <div
          className={cm.cn(cm.display('grid'), cm.gap(6), cm.when({ from: 'lg' }).gridColumns(12))}
        >
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.when({ from: 'lg' }).columnSpan(8),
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
              {t('availability.windowsHeading', {}, { defaultValue: 'Weekly windows' })}
            </h2>
            {visibleWindows.length === 0 ? (
              <p
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'availability.windowsEmpty',
                  {},
                  { defaultValue: 'No windows declared — treated as fully flexible.' },
                )}
              </p>
            ) : (
              <ul
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.divider('y'),
                  cm.dividerColor('outline-variant', 20),
                )}
              >
                {visibleWindows.map((w) => (
                  <li
                    key={w.id}
                    data-mol-id={`availability-window-${w.id}`}
                    className={cm.cn(cm.sp('py', 3), cm.flex({ align: 'center', gap: 'md' }))}
                  >
                    <span
                      className={cm.cn(
                        cm.display('grid'),
                        cm.h(9),
                        cm.w(9),
                        cm.placeItems('center'),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary', 10),
                        cm.textColor('primary-dark'),
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.flexShrink(0),
                      )}
                    >
                      {w.staff_initial}
                    </span>
                    <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {w.staff_name}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {t(
                          `availability.day.${DAY_KEYS[w.weekday]}`,
                          {},
                          { defaultValue: DAY_LABELS[w.weekday] },
                        )}{' '}
                        · {w.start_time}–{w.end_time}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeWindow(w.id)}
                      aria-label={t('common.remove', {}, { defaultValue: 'Remove' })}
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.cornerRadius('lg'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('error', 10),
                        cm.when({ on: 'hover' }).textColor('error'),
                        cm.transition('colors'),
                        cm.iconGlyphFont,
                        cm.textSize({ px: 18 }),
                      )}
                    >
                      delete
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div
              className={cm.cn(
                cm.sp('mt', 6),
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 20),
                cm.grid({ cols: 4, gap: 'md' }),
              )}
            >
              <label className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.columnSpan(2))}>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('availability.newWindow.day', {}, { defaultValue: 'Day' })}
                </span>
                <select
                  value={draft.weekday}
                  onChange={(e) => setDraft({ ...draft, weekday: Number(e.target.value) })}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.bgColor('surface-container-lowest'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.outline('none'),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {DAY_LABELS.map((label, idx) => (
                    <option key={label} value={idx}>
                      {t(`availability.day.${DAY_KEYS[idx]}`, {}, { defaultValue: label })}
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
                  {t('schedule.compose.start', {}, { defaultValue: 'Starts' })}
                </span>
                <input
                  type="time"
                  value={draft.start_time}
                  onChange={(e) => setDraft({ ...draft, start_time: e.target.value })}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.bgColor('surface-container-lowest'),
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
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.bgColor('surface-container-lowest'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.outline('none'),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface'),
                  )}
                />
              </label>
              <div
                className={cm.cn(cm.columnSpan(4), cm.flex({ align: 'center', justify: 'end' }))}
              >
                <button
                  type="button"
                  data-mol-id="availability-add-window"
                  onClick={addWindow}
                  disabled={!selectedStaff}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                >
                  {t('availability.addWindow', {}, { defaultValue: 'Add window' })}
                </button>
              </div>
            </div>
          </section>

          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.when({ from: 'lg' }).columnSpan(4),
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
              {t('availability.blackoutsHeading', {}, { defaultValue: 'Black-out dates' })}
            </h2>
            {visibleBlackouts.length === 0 ? (
              <p
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('availability.blackoutsEmpty', {}, { defaultValue: 'No black-out dates.' })}
              </p>
            ) : (
              <ul className={cm.cn(cm.sp('mt', 4), cm.stack(3))}>
                {visibleBlackouts.map((b) => (
                  <li
                    key={b.id}
                    data-mol-id={`availability-blackout-${b.id}`}
                    className={cm.cn(
                      cm.sp('p', 3),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 20),
                      cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                    )}
                  >
                    <div className={cm.cn(cm.minW(0))}>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {b.staff_name} · <span className={cm.tabularNumbers}>{b.date}</span>
                      </p>
                      {b.reason ? (
                        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                          {b.reason}
                        </p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeBlackout(b.id)}
                      aria-label={t('common.remove', {}, { defaultValue: 'Remove' })}
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.cornerRadius('lg'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('error', 10),
                        cm.when({ on: 'hover' }).textColor('error'),
                        cm.transition('colors'),
                        cm.iconGlyphFont,
                        cm.textSize({ px: 18 }),
                      )}
                    >
                      delete
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div
              className={cm.cn(
                cm.sp('mt', 6),
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 20),
                cm.stack(3),
              )}
            >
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
                  value={blackoutDraft.date}
                  onChange={(e) => setBlackoutDraft({ ...blackoutDraft, date: e.target.value })}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.bgColor('surface-container-lowest'),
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
                  {t('shiftDetail.noteLabel', {}, { defaultValue: 'Note' })}
                </span>
                <input
                  type="text"
                  value={blackoutDraft.reason}
                  onChange={(e) => setBlackoutDraft({ ...blackoutDraft, reason: e.target.value })}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.bgColor('surface-container-lowest'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.outline('none'),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface'),
                  )}
                />
              </label>
              <button
                type="button"
                data-mol-id="availability-add-blackout"
                onClick={addBlackout}
                disabled={!selectedStaff}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                {t('availability.addBlackout', {}, { defaultValue: 'Add black-out' })}
              </button>
            </div>
          </section>

          {/* Store policy rules (design: Store Availability Policy & Rules) */}
          <section
            data-mol-id="availability-policy"
            className={cm.cn(
              cm.sp('p', 6),
              cm.when({ from: 'lg' }).columnSpan(4),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.shadow('sm'),
              cm.stack(4),
            )}
          >
            <div className={cm.flex({ align: 'center', justify: 'between', gap: 'sm' })}>
              <h2
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.textSize('lg'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(8),
                    cm.w(8),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary', 10),
                    cm.flexShrink(0),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('lg'),
                      cm.textColor('primary-dark'),
                    )}
                  >
                    verified_user
                  </span>
                </span>
                {t('availability.policyHeading', {}, { defaultValue: 'Store Policy & Rules' })}
              </h2>
              <span
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('full'),
                  cm.bgColor('secondary-container', 40),
                  cm.textColor('secondary-dark'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                {t('availability.policyEnforced', {}, { defaultValue: 'Enforced' })}
              </span>
            </div>
            <ul className={cm.cn(cm.stack(3))}>
              {(
                [
                  {
                    icon: 'update',
                    titleKey: 'availability.policy.leadTime',
                    titleDefault: 'Notice Lead Time',
                    bodyKey: 'availability.policy.leadTimeBody',
                    bodyDefault:
                      'Minimum 14 days in advance for PTO requests. Automated lock applies 48h prior to schedule publish.',
                  },
                  {
                    icon: 'weekend',
                    titleKey: 'availability.policy.consecutive',
                    titleDefault: 'Max Consecutive Days',
                    bodyKey: 'availability.policy.consecutiveBody',
                    bodyDefault:
                      'At most 6 consecutive scheduled days; the seventh triggers a Fair Workweek review before publish.',
                  },
                  {
                    icon: 'bedtime',
                    titleKey: 'availability.policy.rest',
                    titleDefault: 'Minimum Rest',
                    bodyKey: 'availability.policy.restBody',
                    bodyDefault:
                      'Scheduling flags any shift starting less than 10 hours after the previous one ends.',
                  },
                ] as const
              ).map((row) => (
                <li key={row.icon} className={cm.cn(cm.flex({ align: 'start', gap: 'sm' }))}>
                  <span
                    aria-hidden="true"
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('base'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 0.5),
                      cm.flexShrink(0),
                    )}
                  >
                    {row.icon}
                  </span>
                  <span className={cm.cn(cm.minW(0))}>
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.display('block'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {t(row.titleKey, {}, { defaultValue: row.titleDefault })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.display('block'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(row.bodyKey, {}, { defaultValue: row.bodyDefault })}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}
