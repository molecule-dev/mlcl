import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, Switch, ThemeToggle } from '@molecule/app-ui-react'

import { PageBody, PageHeader } from '../components/PageHeader.js'

const SECTIONS = [
  'preferences',
  'language',
  'reminders',
  'account',
  'profile',
  'notifications',
  'tutor',
  'privacy',
  'billing',
] as const
type Section = (typeof SECTIONS)[number]

const DIFFICULTIES = ['easy', 'medium', 'hard'] as const
type Difficulty = (typeof DIFFICULTIES)[number]

const STUDY_MODE_IDS = ['flashcards', 'quizzes', 'reading', 'tutor'] as const

const STORAGE_KEY = 'studybuddy:settings'

interface SettingsState {
  goal: number
  difficulty: Difficulty
  modes: string[]
  reminderTime: string
  streakFreeze: boolean
  weekendLeniency: boolean
}

const DEFAULT_SETTINGS: SettingsState = {
  goal: 45,
  difficulty: 'medium',
  modes: [...STUDY_MODE_IDS],
  reminderTime: '21:00',
  streakFreeze: true,
  weekendLeniency: true,
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [searchParams] = useSearchParams()
  const sectionRaw = searchParams.get('s') as Section | null
  const section: Section = SECTIONS.includes(sectionRaw as Section)
    ? (sectionRaw as Section)
    : 'preferences'
  const [saved, setSaved] = useState<SettingsState>(DEFAULT_SETTINGS)
  const [pending, setPending] = useState<SettingsState>(DEFAULT_SETTINGS)
  const [saving, setSaving] = useState(false)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Load saved settings from localStorage; profile fetch only confirms
  // session validity. Note: localStorage is intentional — settings are
  // device-local until a server-side preferences endpoint exists.
  useEffect(() => {
    let cancelled = false
    http.get('/api/profile').catch(() => {})
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY)
      if (stored && !cancelled) {
        const parsed = JSON.parse(stored) as Partial<SettingsState>
        const next = { ...DEFAULT_SETTINGS, ...parsed }
        setSaved(next)
        setPending(next)
      }
    } catch (_error) {
      /* ignore — localStorage may be unavailable or contain unparseable data; defaults are used */
    }
    return () => {
      cancelled = true
    }
  }, [http])

  const isDirty = JSON.stringify(saved) !== JSON.stringify(pending)

  const update = <K extends keyof SettingsState>(key: K, value: SettingsState[K]) => {
    setPending((p) => ({ ...p, [key]: value }))
    setStatusMsg(null)
  }

  const toggleMode = (id: string) => {
    setPending((p) => {
      const set = new Set(p.modes)
      if (set.has(id)) set.delete(id)
      else set.add(id)
      return { ...p, modes: Array.from(set) }
    })
    setStatusMsg(null)
  }

  const handleCancel = () => {
    setPending(saved)
    setStatusMsg(null)
  }

  const handleSave = async () => {
    setSaving(true)
    setError(null)
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(pending))
      setSaved(pending)
      setStatusMsg(t('common.settingsSavedPeriod', {}, { defaultValue: 'Settings saved.' }))
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('settings.saveError', {}, { defaultValue: 'Could not save settings.' }),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      data-mol-id="page-settings"
      className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.bgColor('background'))}
    >
      <PageHeader
        eyebrow={t('settings.eyebrow', {}, { defaultValue: 'Tune' })}
        title={t('nav.settings', {}, { defaultValue: 'Settings' })}
        subtitle={t(
          'settings.subtitle',
          {},
          { defaultValue: 'Tailor your study experience for optimal focus.' },
        )}
      />

      <PageBody>
        {error ? <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{error}</p> : null}
        {statusMsg ? (
          <p role="status" className={cm.cn(cm.textSize('sm'), cm.textColor('success'))}>
            {statusMsg}
          </p>
        ) : null}
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gap(8),
            cm.when({ from: 'lg' }).gridTemplate([{ px: 220 }, { fr: 1 }]),
          )}
          style={{ alignItems: 'start' }}
        >
          <aside>
            <nav className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
              {SECTIONS.map((s) => (
                <Link
                  key={s}
                  to={{ pathname: '/settings', search: `?s=${s}` }}
                  data-mol-id={`settings-nav-${s}`}
                  aria-pressed={section === s}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2.5),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('xl'),
                    cm.textAlign('left'),
                    section === s
                      ? cm.cn(cm.bgColor('primary-container', 15), cm.textColor('primary'))
                      : cm.cn(
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                          cm.when({ on: 'hover' }).textColor('on-surface'),
                        ),
                  )}
                  style={{ height: 40, width: 220, display: 'inline-flex', alignItems: 'center' }}
                >
                  {t(
                    `settings.section.${s}`,
                    {},
                    { defaultValue: s.charAt(0).toUpperCase() + s.slice(1) },
                  )}
                </Link>
              ))}
            </nav>
          </aside>

          <div
            className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}
            style={{ minHeight: 480 }}
          >
            <section
              key={section}
              data-mol-id={`settings-section-${section}`}
              className={cm.cn(
                cm.sp('p', 8),
                cm.cornerRadius('3xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
                'shadow-ambient',
              )}
              style={{ minHeight: 360 }}
            >
              <h3
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                  cm.sp('mb', 6),
                )}
              >
                {t(
                  `settings.${section}.title`,
                  {},
                  { defaultValue: section.charAt(0).toUpperCase() + section.slice(1) },
                )}
              </h3>
              {section === 'preferences' ? (
                <PreferencesPane pending={pending} toggleMode={toggleMode} update={update} />
              ) : section === 'reminders' ? (
                <RemindersPane pending={pending} update={update} />
              ) : section === 'language' ? (
                <LanguagePane />
              ) : (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    'serif-text',
                    cm.italic,
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    `settings.${section}.description`,
                    {},
                    {
                      defaultValue: 'This section is reserved for future configuration.',
                    },
                  )}
                </p>
              )}
            </section>

            <div className={cm.cn(cm.flex({ justify: 'end', gap: 'sm' }), cm.sp('py', 4))}>
              <button
                type="button"
                onClick={handleCancel}
                disabled={!isDirty || saving}
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2.5),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('xl'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                {t('common.cancel', {}, { defaultValue: 'Cancel' })}
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={!isDirty || saving}
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 2.5),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('xl'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.textColor('on-primary'),
                  'shadow-ambient',
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                {saving
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
              </button>
            </div>
          </div>
        </div>

        <section
          className={cm.cn(
            cm.sp('p', 8),
            cm.bgColor('surface-container-low'),
            cm.cornerRadius('xl'),
          )}
        >
          <div className={cm.sp('mb', 6)}>
            <h3
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.textColor('on-surface'),
              )}
            >
              {t('settings.appearance.title', {}, { defaultValue: 'Appearance' })}
            </h3>
            <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'settings.appearance.description',
                {},
                { defaultValue: 'Toggle between light and dark mode.' },
              )}
            </p>
          </div>
          <ThemeToggle />
        </section>
      </PageBody>
    </div>
  )
}

interface PaneProps {
  pending: SettingsState
  update: <K extends keyof SettingsState>(key: K, value: SettingsState[K]) => void
  toggleMode?: (id: string) => void
}

function LanguagePane() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
      <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
        {t(
          'common.chooseTheLanguage',
          {},
          { defaultValue: 'Choose the language used throughout the app.' },
        )}
      </p>
      <LanguagePicker />
    </div>
  )
}

function PreferencesPane({ pending, update, toggleMode }: PaneProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
      <div>
        <div className={cm.cn(cm.flex({ justify: 'between', align: 'center' }), cm.sp('mb', 3))}>
          <label
            htmlFor="goal"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('settings.preferences.goal', {}, { defaultValue: 'Daily study goal' })}
          </label>
          <span
            className={cm.cn(
              cm.cornerRadius('md'),
              cm.bgColor('primary-container', 15),
              cm.sp('px', 2),
              cm.sp('py', 1),
              cm.fontFamily('mono'),
              cm.textSize('sm'),
              cm.textColor('primary'),
              cm.tabularNumbers,
            )}
          >
            {pending.goal} {t('settings.preferences.minutes', {}, { defaultValue: 'minutes/day' })}
          </span>
        </div>
        <input
          id="goal"
          type="range"
          min={15}
          max={120}
          value={pending.goal}
          onChange={(e) => update('goal', Number(e.target.value))}
          className={cm.cn(
            cm.w('full'),
            cm.h(2),
            cm.cursor('pointer'),
            cm.cornerRadius('lg'),
            cm.accentColor('primary'),
            cm.bgColor('surface-container-high'),
          )}
        />
        <div
          className={cm.cn(
            cm.flex({ justify: 'between' }),
            cm.textSize('xs'),
            cm.sp('mt', 2),
            cm.letterSpacing('wide'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span>15m</span>
          <span>2h</span>
        </div>
      </div>

      <fieldset>
        <legend
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
            cm.sp('mb', 3),
          )}
        >
          {t('settings.preferences.difficulty', {}, { defaultValue: 'Preferred difficulty' })}
        </legend>
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.gap(3),
            cm.when({ from: 'md' }).gridColumns(3),
          )}
        >
          {DIFFICULTIES.map((d) => {
            const selected = pending.difficulty === d
            return (
              <label
                key={d}
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.cursor('pointer'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(2),
                  selected
                    ? cm.cn(cm.borderColor('primary'), cm.bgColor('primary-container', 10))
                    : cm.cn(
                        cm.borderColor('outline-variant', undefined, 30),
                        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      ),
                )}
              >
                <input
                  type="radio"
                  name="difficulty"
                  value={d}
                  checked={selected}
                  onChange={() => update('difficulty', d)}
                  className={cm.cn(cm.h(4), cm.w(4), cm.accentColor('primary'))}
                />
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    selected && cm.cn(cm.fontWeight('semibold'), cm.textColor('primary')),
                  )}
                >
                  {t(
                    `settings.preferences.difficulty.${d}`,
                    {},
                    {
                      defaultValue:
                        d === 'easy'
                          ? 'Easy (guided)'
                          : d === 'medium'
                            ? 'Medium (balanced)'
                            : 'Hard (challenge)',
                    },
                  )}
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <div>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
            cm.sp('mb', 3),
          )}
        >
          {t('settings.preferences.modes', {}, { defaultValue: 'Study modes' })}
        </p>
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          {STUDY_MODE_IDS.map((mode) => (
            <label
              key={mode}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.cursor('pointer'),
                cm.textSize('sm'),
                cm.textColor('on-surface'),
              )}
            >
              <input
                type="checkbox"
                checked={pending.modes.includes(mode)}
                onChange={() => toggleMode?.(mode)}
                className={cm.cn(
                  cm.h(5),
                  cm.w(5),
                  cm.cornerRadius('default'),
                  cm.accentColor('primary'),
                )}
              />
              {t(
                `settings.preferences.mode.${mode}`,
                {},
                {
                  defaultValue:
                    mode === 'flashcards'
                      ? 'Flashcards'
                      : mode === 'quizzes'
                        ? 'Multiple choice quizzes'
                        : mode === 'reading'
                          ? 'Long-form reading'
                          : 'AI tutoring',
                },
              )}
            </label>
          ))}
        </div>
      </div>
    </div>
  )
}

function RemindersPane({ pending, update }: PaneProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'center', gap: 'md' }))}>
        <div>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('settings.reminders.time', {}, { defaultValue: 'Daily reminder time' })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              'serif-text',
              cm.italic,
              cm.textColor('on-surface-variant'),
              cm.sp('mt', 1),
            )}
          >
            {t('settings.reminders.timeHelp', {}, { defaultValue: 'When should we nudge you?' })}
          </p>
        </div>
        <input
          type="time"
          value={pending.reminderTime}
          onChange={(e) => update('reminderTime', e.target.value)}
          className={cm.cn(
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.bgColor('surface-container-low'),
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.textSize('sm'),
          )}
        />
      </div>

      <Toggle
        molId="settings-toggle-streak-freeze"
        label={t('settings.reminders.freeze', {}, { defaultValue: 'Streak freeze available' })}
        help={t(
          'settings.reminders.freezeHelp',
          {},
          { defaultValue: 'Automatically use a freeze to save your streak.' },
        )}
        checked={pending.streakFreeze}
        onChange={(v) => update('streakFreeze', v)}
      />
      <Toggle
        molId="settings-toggle-weekend-leniency"
        label={t('settings.reminders.weekend', {}, { defaultValue: 'Weekend leniency' })}
        help={t(
          'settings.reminders.weekendHelp',
          {},
          { defaultValue: 'Lower daily goal on Saturday & Sunday.' },
        )}
        checked={pending.weekendLeniency}
        onChange={(v) => update('weekendLeniency', v)}
      />
    </div>
  )
}

interface ToggleProps {
  label: string
  help?: string
  checked: boolean
  onChange: (next: boolean) => void
  molId: string
}

function Toggle({ label, help, checked, onChange, molId }: ToggleProps) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center', gap: 'md' }),
        cm.sp('pt', 4),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('outline-variant', undefined, 15),
      )}
    >
      <div>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
          )}
        >
          {label}
        </p>
        {help ? (
          <p
            className={cm.cn(
              cm.textSize('xs'),
              'serif-text',
              cm.italic,
              cm.textColor('on-surface-variant'),
              cm.sp('mt', 1),
            )}
          >
            {help}
          </p>
        ) : null}
      </div>
      {/* Shared accessible switch (role=switch + aria-checked + 40x40 touch
          hit-area). `aria-label` carries the accessible name because the
          visible text sits left of the control, outside the shared
          <Switch>'s own <label> wrapper. The change event is a native
          checkbox Event — read `(e.target as HTMLInputElement).checked`. */}
      <Switch
        checked={checked}
        onChange={(e) => onChange((e.target as HTMLInputElement).checked)}
        aria-label={label}
        data-mol-id={molId}
      />
    </div>
  )
}
