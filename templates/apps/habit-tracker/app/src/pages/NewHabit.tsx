import { useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Switch } from '@molecule/app-ui-react'

const CATEGORIES = [
  { id: 'health', label: 'Health', emoji: '💪', color: '#10b981' },
  { id: 'mind', label: 'Mind', emoji: '🧘', color: '#4a5fd7' },
  { id: 'learning', label: 'Learning', emoji: '📚', color: '#f59e0b' },
  { id: 'creativity', label: 'Creativity', emoji: '🎨', color: '#a78bfa' },
  { id: 'social', label: 'Social', emoji: '🤝', color: '#f472b6' },
] as const

const FREQUENCIES = ['daily', 'weekly', 'custom'] as const

// UI weekday order is Mon..Sun (see the days_of_week translation in onSubmit).
const WEEKDAYS = [
  { key: 'mon', letter: 'M', defaultLabel: 'Monday' },
  { key: 'tue', letter: 'T', defaultLabel: 'Tuesday' },
  { key: 'wed', letter: 'W', defaultLabel: 'Wednesday' },
  { key: 'thu', letter: 'T', defaultLabel: 'Thursday' },
  { key: 'fri', letter: 'F', defaultLabel: 'Friday' },
  { key: 'sat', letter: 'S', defaultLabel: 'Saturday' },
  { key: 'sun', letter: 'S', defaultLabel: 'Sunday' },
] as const

const ACCENT_SWATCHES = [
  '#4a5fd7',
  '#10b981',
  '#f97316',
  '#a78bfa',
  '#f472b6',
  '#06b6d4',
  '#fbbf24',
  '#ef4444',
]

export function NewHabit() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()
  const [name, setName] = useState('')
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]['id']>('health')
  const [frequency, setFrequency] = useState<(typeof FREQUENCIES)[number]>('daily')
  const [days, setDays] = useState<boolean[]>(() => new Array(7).fill(true))
  const [reminders, setReminders] = useState(true)
  const [time, setTime] = useState('07:30')
  const [accent, setAccent] = useState('#4a5fd7')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const cat = CATEGORIES.find((c) => c.id === category)
      // UI weekday order is Mon=0..Sun=6; backend days_of_week uses Sun=0..Sat=6.
      // Translate: backend index 0 (Sun) ← UI index 6, then 1..6 (Mon..Sat) ← UI 0..5.
      const daysOfWeek = days
        .map((on, uiIdx) => (on ? (uiIdx === 6 ? 0 : uiIdx + 1) : -1))
        .filter((d) => d >= 0)
      const body: Record<string, unknown> = {
        name: name.trim(),
        emoji: cat?.emoji ?? '✨',
        category,
        cadence: frequency,
        color: accent,
        reminder_time: reminders ? time : null,
        description: notes.trim() || undefined,
      }
      if (frequency === 'custom') {
        body.days_of_week = daysOfWeek
      }
      const resp = await http.post('/api/habits', body)
      const created =
        (resp && (resp as { data?: { id?: string } }).data) ?? (resp as { id?: string })
      const id = (created as { id?: string })?.id
      void track({
        name: 'habit.created',
        properties: { habit_id: id, cadence: frequency, category },
      })
      navigate(id ? `/habits/${id}` : '/habits')
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('2xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <header>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('newHabit.eyebrow', {}, { defaultValue: 'Start a new chain' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.when({ from: 'md' }).textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mt', 2),
          )}
        >
          {t('newHabit.heading', {}, { defaultValue: 'New habit' })}
        </h1>
        <p className={cm.cn(cm.textSize('lg'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}>
          {t(
            'newHabit.subheading',
            {},
            { defaultValue: 'Make it small. Make it specific. Show up tomorrow.' },
          )}
        </p>
      </header>

      <form
        onSubmit={onSubmit}
        className={cm.cn(
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.borderWidth(4, 'top'),
          cm.borderColor('primary'),
          cm.sp('p', 8),
          cm.spaceBetween(7, 'vertical'),
        )}
      >
        <div>
          <label
            htmlFor="habit-name"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.name', {}, { defaultValue: 'Name' })}
          </label>
          <input
            type="text"
            id="habit-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t(
              'newHabit.namePlaceholder',
              {},
              { defaultValue: 'e.g. Morning meditation' },
            )}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.sp('mt', 2),
              cm.w('full'),
              cm.textSize('lg'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
              cm.bgColor('surface-container'),
              cm.cornerRadius('xl'),
              cm.borderWidth(2),
              cm.borderColor('transparent'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.transition('colors'),
            )}
          />
        </div>

        <div>
          <label
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.category', {}, { defaultValue: 'Category' })}
          </label>
          <div className={cm.cn(cm.sp('mt', 3), cm.flex({ gap: 'sm' }), cm.flexWrap('wrap'))}>
            {CATEGORIES.map((c) => {
              const active = category === c.id
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.cornerRadius('full'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.transition('all'),
                    active
                      ? cm.cn(cm.textColor('white'), cm.shadow('md'))
                      : cm.cn(
                          cm.borderWidth(),
                          cm.borderColor('outline-variant'),
                          cm.when({ on: 'hover' }).borderColor('primary'),
                          cm.textColor('on-surface'),
                        ),
                  )}
                  style={active ? { backgroundColor: c.color } : undefined}
                >
                  <span aria-hidden="true">{c.emoji}</span>
                  {t(`category.${c.id}`, {}, { defaultValue: c.label })}
                </button>
              )
            })}
          </div>
        </div>

        <div>
          <label
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('newHabit.frequencyLabel', {}, { defaultValue: 'Frequency' })}
          </label>
          <div className={cm.cn(cm.sp('mt', 3), cm.flex({ gap: 'sm' }), cm.flexWrap('wrap'))}>
            {FREQUENCIES.map((f) => {
              const active = frequency === f
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFrequency(f)}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.cornerRadius('full'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.transition('all'),
                    cm.textTransform('capitalize'),
                    active
                      ? cm.cn(cm.textColor('on-primary'), cm.shadow('md'))
                      : cm.cn(
                          cm.borderWidth(),
                          cm.borderColor('outline-variant'),
                          cm.when({ on: 'hover' }).borderColor('primary'),
                          cm.textColor('on-surface'),
                        ),
                  )}
                  style={
                    active
                      ? {
                          background:
                            'linear-gradient(90deg, var(--color-gradient-hero-start), var(--color-gradient-hero-end))',
                        }
                      : undefined
                  }
                >
                  {t(`newHabit.frequency.${f}`, {}, { defaultValue: f })}
                </button>
              )
            })}
          </div>
          {frequency === 'custom' ? (
            <div className={cm.cn(cm.sp('mt', 4), cm.flex({ gap: 'xs' }))}>
              {WEEKDAYS.map((d, i) => {
                const on = days[i]
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => setDays((curr) => curr.map((v, j) => (j === i ? !v : v)))}
                    aria-pressed={on}
                    aria-label={t(
                      `newHabit.weekday.${d.key}`,
                      {},
                      { defaultValue: d.defaultLabel },
                    )}
                    className={cm.cn(
                      cm.w(10),
                      cm.h(10),
                      cm.cornerRadius('full'),
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                      cm.transition('all'),
                      on
                        ? cm.cn(cm.textColor('on-primary'), cm.shadow('sm'))
                        : cm.cn(
                            cm.borderWidth(),
                            cm.borderColor('outline-variant'),
                            cm.textColor('on-surface-variant'),
                            cm.when({ on: 'hover' }).borderColor('primary'),
                          ),
                    )}
                    style={on ? { backgroundColor: 'var(--color-primary)' } : undefined}
                  >
                    {t(`newHabit.weekdayShort.${d.key}`, {}, { defaultValue: d.letter })}
                  </button>
                )
              })}
            </div>
          ) : null}
        </div>

        <div className={cm.flex({ align: 'center', justify: 'between' })}>
          <div>
            <label
              htmlFor="habit-time"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('newHabit.timeLabel', {}, { defaultValue: 'Reminder time' })}
            </label>
            <input
              type="time"
              id="habit-time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.sp('mt', 2),
                cm.textSize('base'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
                cm.bgColor('surface-container'),
                cm.cornerRadius('xl'),
                cm.borderWidth(2),
                cm.borderColor('transparent'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.transition('colors'),
              )}
            />
          </div>
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
              )}
            >
              {t('newHabit.remindersLabel', {}, { defaultValue: 'Remind me' })}
            </span>
            <Switch
              checked={reminders}
              onChange={(e) => setReminders((e.target as HTMLInputElement).checked)}
              aria-label={t('newHabit.remindersLabel', {}, { defaultValue: 'Remind me' })}
            />
          </div>
        </div>

        <div>
          <label
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('newHabit.accentLabel', {}, { defaultValue: 'Accent color' })}
          </label>
          <div className={cm.cn(cm.sp('mt', 3), cm.flex({ gap: 'sm' }), cm.flexWrap('wrap'))}>
            {ACCENT_SWATCHES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setAccent(c)}
                aria-label={t(
                  'newHabit.accentSwatch',
                  { color: c },
                  { defaultValue: 'Use color {{color}}' },
                )}
                className={cm.cn(
                  cm.w(10),
                  cm.h(10),
                  cm.cornerRadius('full'),
                  cm.transition('transform'),
                  cm.when({ on: 'hover' }).scale(110),
                )}
                style={{
                  backgroundColor: c,
                  boxShadow:
                    accent === c ? `0 0 0 3px var(--color-surface), 0 0 0 5px ${c}` : 'none',
                }}
              />
            ))}
          </div>
        </div>

        <div>
          <label
            htmlFor="habit-notes"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.notes', {}, { defaultValue: 'Notes' })}
          </label>
          <textarea
            id="habit-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t(
              'newHabit.notesPlaceholder',
              {},
              { defaultValue: 'Why this habit? Two sentences.' },
            )}
            rows={3}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.sp('mt', 2),
              cm.w('full'),
              cm.textSize('base'),
              cm.textColor('on-surface'),
              cm.bgColor('surface-container'),
              cm.cornerRadius('xl'),
              cm.borderWidth(2),
              cm.borderColor('transparent'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.transition('colors'),
              cm.resize('none'),
            )}
          />
        </div>

        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
            cm.sp('pt', 2),
          )}
        >
          <button
            type="button"
            onClick={() => navigate('/habits')}
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.borderWidth(2),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).borderColor('primary'),
              cm.textColor('on-surface'),
            )}
          >
            {t('common.cancel', {}, { defaultValue: 'Cancel' })}
          </button>
          <button
            type="submit"
            disabled={submitting || !name.trim()}
            className={cm.cn(
              cm.sp('px', 8),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.cornerRadius('full'),
              cm.textColor('on-primary'),
              cm.shadow('md'),
              cm.when({ on: 'hover' }).shadow('lg'),
              cm.transition('shadow'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
            style={{
              background:
                'linear-gradient(90deg, var(--color-gradient-hero-start), var(--color-gradient-hero-end))',
            }}
          >
            {submitting
              ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
              : t('newHabit.createButton', {}, { defaultValue: 'Create habit' })}
            <span className="material-symbols-outlined">arrow_forward</span>
          </button>
        </div>
        {error ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'), cm.sp('mt', 2))}>{error}</p>
        ) : null}
      </form>
    </div>
  )
}
