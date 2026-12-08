import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SmartAlarmCard } from '../components/SmartAlarmCard.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Alarm {
  id: string
  alarm_time: string
  label: string
  days_of_week: number[] | string
  window_minutes: number
  smart_window_minutes?: number
  sound: string
  enabled: boolean
}

const SOUND_OPTIONS = ['sunrise', 'gentle', 'birdsong', 'tide', 'chimes']
const DAYS_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

function parseDays(raw: number[] | string | null | undefined): number[] {
  if (Array.isArray(raw)) return raw
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch (_error) {
      // non-JSON days_of_week string — fall back to empty array
      return []
    }
  }
  return []
}

export function SmartAlarm() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [alarms, setAlarms] = useState<Alarm[]>([])
  const [loading, setLoading] = useState(true)
  const [showNew, setShowNew] = useState(false)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [draftLabel, setDraftLabel] = useState('Weekday wake')
  const [draftTime, setDraftTime] = useState('06:30')
  const [draftWindow, setDraftWindow] = useState(30)
  const [draftDays, setDraftDays] = useState<number[]>([1, 2, 3, 4, 5])
  const [draftSound, setDraftSound] = useState('sunrise')

  async function refresh() {
    const res = await http.get('/api/alarms').catch(() => null)
    const list = unwrapList<Alarm>(res)
    setAlarms(list)
    setLoading(false)
  }

  useEffect(() => {
    let cancelled = false
    http
      .get('/api/alarms')
      .then((res) => {
        if (cancelled) return
        const list = unwrapList<Alarm>(res)
        setAlarms(list)
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const toggle = async (id: string, enabled: boolean) => {
    setAlarms((prev) => prev.map((a) => (a.id === id ? { ...a, enabled } : a)))
    track({ name: 'alarm.toggled', properties: { alarm_id: id, enabled } })
    await http.patch(`/api/alarms/${id}`, { enabled }).catch(() => refresh())
  }

  const remove = async (id: string) => {
    setAlarms((prev) => prev.filter((a) => a.id !== id))
    track({ name: 'alarm.deleted', properties: { alarm_id: id } })
    await http.delete(`/api/alarms/${id}`).catch(() => refresh())
  }

  const create = async () => {
    setBusy(true)
    setFormError(null)
    try {
      const res = await http.post('/api/alarms', {
        label: draftLabel,
        alarm_time: draftTime,
        window_minutes: draftWindow,
        days_of_week: draftDays,
        sound: draftSound,
        enabled: true,
      })
      const created = unwrapSingle<Alarm>(res)
      if (created) {
        setAlarms((prev) => [...prev, created])
      } else {
        await refresh()
      }
      track({
        name: 'alarm.created',
        properties: { alarm_id: created?.id, alarm_time: draftTime, sound: draftSound },
      })
      setShowNew(false)
      setDraftLabel('Weekday wake')
      setDraftTime('06:30')
      setDraftWindow(30)
      setDraftDays([1, 2, 3, 4, 5])
      setDraftSound('sunrise')
    } catch (_error) {
      setFormError(
        t(
          'smartAlarm.errors.saveFailed',
          {},
          {
            defaultValue: 'Saving the alarm failed — please try again.',
          },
        ),
      )
    } finally {
      setBusy(false)
    }
  }

  const enabled = alarms.filter((a) => a.enabled)
  const nextId = enabled[0]?.id

  return (
    <div className={cm.cn(cm.sp('p', 8), cm.spaceBetween(8, 'vertical'))}>
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.flexWrap('wrap'),
          cm.gap(4),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('smartAlarm.eyebrow', {}, { defaultValue: 'Smart wake' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.sp('mt', 1),
            )}
          >
            {t('smartAlarm.heading', {}, { defaultValue: 'Wake at the right moment' })}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowNew(true)}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.shadow('md'),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.transition('shadow'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>add</span>
          {t('smartAlarm.addAlarm', {}, { defaultValue: 'New alarm' })}
        </button>
      </header>

      {showNew ? (
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('md'),
            cm.spaceBetween(4, 'vertical'),
          )}
          aria-label={t('smartAlarm.newDialog', {}, { defaultValue: 'New alarm' })}
        >
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
            {t('smartAlarm.newDialog', {}, { defaultValue: 'New alarm' })}
          </h2>
          {formError ? (
            <p
              role="alert"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('xl'),
              )}
              style={{
                backgroundColor: 'var(--color-badge-red-bg)',
                color: 'var(--color-badge-red-fg)',
              }}
            >
              {formError}
            </p>
          ) : null}
          <label className={cm.cn(cm.display('block'), cm.spaceBetween(1, 'vertical'))}>
            <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
              {t('smartAlarm.labelField', {}, { defaultValue: 'Label' })}
            </span>
            <input
              type="text"
              value={draftLabel}
              onChange={(e) => setDraftLabel(e.target.value)}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.w('full'),
                cm.cornerRadius('xl'),
                cm.borderWidth(2),
                cm.borderColor('outline-variant'),
              )}
            />
          </label>
          <label className={cm.cn(cm.display('block'), cm.spaceBetween(1, 'vertical'))}>
            <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
              {t('smartAlarm.timeField', {}, { defaultValue: 'Time' })}
            </span>
            <input
              type="time"
              value={draftTime}
              onChange={(e) => setDraftTime(e.target.value)}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.w('full'),
                cm.cornerRadius('xl'),
                cm.borderWidth(2),
                cm.borderColor('outline-variant'),
              )}
            />
          </label>
          <label className={cm.cn(cm.display('block'), cm.spaceBetween(1, 'vertical'))}>
            <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
              {t('smartAlarm.windowField', {}, { defaultValue: 'Wake window (minutes)' })}
            </span>
            <input
              type="number"
              min={0}
              max={120}
              value={draftWindow}
              onChange={(e) => setDraftWindow(Number(e.target.value))}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.w('full'),
                cm.cornerRadius('xl'),
                cm.borderWidth(2),
                cm.borderColor('outline-variant'),
              )}
            />
          </label>
          <fieldset>
            <legend className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
              {t('smartAlarm.daysField', {}, { defaultValue: 'Days' })}
            </legend>
            <div className={cm.cn(cm.flex({ gap: 'xs' }), cm.sp('mt', 2))}>
              {DAYS_LABELS.map((label, idx) => {
                const active = draftDays.includes(idx)
                return (
                  <button
                    key={`day-${idx}`}
                    type="button"
                    onClick={() =>
                      setDraftDays((prev) =>
                        prev.includes(idx) ? prev.filter((d) => d !== idx) : [...prev, idx].sort(),
                      )
                    }
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.h(8),
                      cm.w(8),
                      cm.cornerRadius('full'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.transition('colors'),
                      active
                        ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                        : cm.cn(
                            cm.borderWidth(2),
                            cm.borderColor('outline-variant'),
                            cm.textColor('on-surface-variant'),
                          ),
                    )}
                    aria-pressed={active}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </fieldset>
          <label className={cm.cn(cm.display('block'), cm.spaceBetween(1, 'vertical'))}>
            <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
              {t('smartAlarm.soundField', {}, { defaultValue: 'Sound' })}
            </span>
            <select
              value={draftSound}
              onChange={(e) => setDraftSound(e.target.value)}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.w('full'),
                cm.cornerRadius('xl'),
                cm.borderWidth(2),
                cm.borderColor('outline-variant'),
              )}
            >
              {SOUND_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <div className={cm.cn(cm.flex({ gap: 'sm', justify: 'end' }))}>
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.cornerRadius('full'),
                cm.borderWidth(2),
                cm.borderColor('outline-variant'),
              )}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
            <button
              type="button"
              onClick={create}
              disabled={busy}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.cornerRadius('full'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.shadow('md'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {busy
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('smartAlarm.save', {}, { defaultValue: 'Save alarm' })}
            </button>
          </div>
        </section>
      ) : null}

      <div
        className={cm.cn(
          cm.sp('p', 8),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
        style={{
          background:
            'linear-gradient(135deg, var(--color-hero-gradient-start) 0%, var(--color-primary) 50%, var(--color-border-focus) 100%)',
        }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -16),
            cm.offset('bottom', -16),
            cm.w(56),
            cm.h(56),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -16),
            cm.offset('top', -16),
            cm.w(40),
            cm.h(40),
            cm.cornerRadius('full'),
            cm.blur('3xl'),
          )}
          style={{ background: 'rgba(167, 139, 250, 0.4)' }}
        />
        <p
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('white', 75),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          {t('status.upNext', {}, { defaultValue: 'Up next' })}
        </p>
        <p
          className={cm.cn(
            cm.textSize('6xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.position('relative'),
            cm.zIndex(10),
            cm.sp('mt', 2),
          )}
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {enabled[0]?.alarm_time ?? '—'}
        </p>
        <p
          className={cm.cn(
            cm.textSize('lg'),
            cm.sp('mt', 2),
            cm.textColor('white', 85),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          {enabled[0]
            ? t(
                'smartAlarm.upNextSubtitle',
                { window: enabled[0].window_minutes ?? enabled[0].smart_window_minutes ?? 30 },
                {
                  defaultValue:
                    'Wakes you within {{window}} minutes of light sleep before alarm time.',
                },
              )
            : t(
                'smartAlarm.noAlarmsSubtitle',
                {},
                { defaultValue: 'Add an alarm to get a smart wake window.' },
              )}
        </p>
      </div>

      {loading && !loading && alarms.length === 0 ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
          {t('smartAlarm.loading', {}, { defaultValue: 'Loading alarms…' })}
        </p>
      ) : !loading && alarms.length === 0 ? (
        <div
          className={cm.cn(
            cm.sp('p', 8),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(2),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant'),
            cm.textAlign('center'),
            cm.spaceBetween(3, 'vertical'),
          )}
        >
          <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
            {t('smartAlarm.emptyHeading', {}, { defaultValue: 'No alarms yet' })}
          </p>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'smartAlarm.emptyBody',
              {},
              { defaultValue: 'Add a wake-up time to start syncing with your sleep cycles.' },
            )}
          </p>
        </div>
      ) : (
        <div className={cm.cn(cm.spaceBetween(4, 'vertical'))}>
          {alarms.map((a) => {
            const days = parseDays(a.days_of_week)
            return (
              <div key={a.id} className={cm.cn(cm.position('relative'))}>
                <SmartAlarmCard
                  id={a.id}
                  alarmTime={a.alarm_time}
                  label={a.label}
                  daysOfWeek={days}
                  smartWindowMinutes={a.window_minutes ?? a.smart_window_minutes ?? 30}
                  sound={a.sound}
                  enabled={a.enabled}
                  isNext={a.id === nextId}
                  onToggle={toggle}
                />
                <button
                  type="button"
                  onClick={() => remove(a.id)}
                  aria-label={t(
                    'smartAlarm.deleteAria',
                    { label: a.label },
                    { defaultValue: 'Delete alarm {{label}}' },
                  )}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.position('absolute'),
                    cm.offset('top', 3),
                    cm.offset('right', 16),
                    cm.h(8),
                    cm.w(8),
                    cm.cornerRadius('full'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('error'),
                    cm.transition('colors'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))} aria-hidden="true">
                    delete
                  </span>
                </button>
              </div>
            )
          })}
        </div>
      )}

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
        )}
      >
        <h3
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('smartAlarm.soundsTitle', {}, { defaultValue: 'Sound library' })}
        </h3>
        <p
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('bold'),
            cm.sp('mt', 1),
            cm.sp('mb', 4),
          )}
        >
          {t(
            'smartAlarm.soundsCaption',
            {},
            { defaultValue: 'Pick a wake-up tone for new alarms' },
          )}
        </p>
        <div className={cm.cn(cm.flex({ gap: 'sm' }), cm.flexWrap('wrap'))}>
          {SOUND_OPTIONS.map((sound) => (
            <span
              key={sound}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.cornerRadius('full'),
                cm.bgColor('surface-container'),
                cm.textColor('on-surface'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                music_note
              </span>
              {t(`smartAlarm.sound.${sound}`, {}, { defaultValue: sound })}
            </span>
          ))}
        </div>
      </section>
    </div>
  )
}
