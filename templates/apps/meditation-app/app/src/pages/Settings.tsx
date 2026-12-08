/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { StillpointTopBar } from '../components/StillpointTopBar.js'
import type { ApiUserPreferences } from '../lib/api.js'

const VOICES = [
  { key: 'maya', defaultLabel: 'Maya', tone: 'Soft alto' },
  { key: 'daichi', defaultLabel: 'Daichi', tone: 'Quiet baritone' },
  { key: 'lena', defaultLabel: 'Lena', tone: 'Warm mezzo' },
  { key: 'saoirse', defaultLabel: 'Saoirse', tone: 'Slow contralto' },
]

const DURATIONS = [3, 5, 10, 15, 20, 30]
const WEEKLY_GOALS = [60, 90, 120, 180, 240, 360]

const DEFAULT_PREFERENCES: ApiUserPreferences = {
  voice: 'maya',
  default_duration_minutes: 10,
  reminder_enabled: true,
  reminder_time: '07:30',
  autoplay_next: false,
  weekly_goal_minutes: 120,
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [prefs, setPrefs, fillPrefs] = useForm<ApiUserPreferences>({
    defaultValues: DEFAULT_PREFERENCES as ApiUserPreferences,
    resetOptions: { keepDirtyValues: true },
  }).asState()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<number>(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get<ApiUserPreferences>('/preferences')
      .then((res) => {
        if (cancelled) return
        fillPrefs({ ...DEFAULT_PREFERENCES, ...(res.data ?? {}) })
        setError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, fillPrefs])

  const persist = async (patch: Partial<ApiUserPreferences>) => {
    setSaving(true)
    setError(null)
    const next = { ...prefs, ...patch }
    setPrefs(next)
    try {
      const res = await http.put<ApiUserPreferences>('/preferences', patch)
      if (res.data) setPrefs({ ...DEFAULT_PREFERENCES, ...res.data })
      void track({
        name: 'preferences.updated',
        properties: { fields: Object.keys(patch).sort().join(',') },
      })
      setSaved(Date.now())
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <>
        <StillpointTopBar
          title={t('nav.settings', {}, { defaultValue: 'Settings' })}
          eyebrow={
            <span>
              {t('stillpoint.settings.eyebrow', {}, { defaultValue: 'Tune your daily practice.' })}
            </span>
          }
        />
        <div
          data-testid="settings-loading"
          className={cm.cn(cm.sp('p', 12), cm.textCenter, cm.textColor('on-surface-variant'))}
        >
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </div>
      </>
    )
  }

  return (
    <>
      <StillpointTopBar
        title={t('nav.settings', {}, { defaultValue: 'Settings' })}
        eyebrow={
          <span>
            {t('stillpoint.settings.eyebrow', {}, { defaultValue: 'Tune your daily practice.' })}
          </span>
        }
        actions={
          saving ? (
            <span
              data-testid="settings-saving"
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })}
            </span>
          ) : saved ? (
            <span
              data-testid="settings-saved"
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('primary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('common.saved', {}, { defaultValue: 'Saved' })}
            </span>
          ) : null
        }
      />

      {error ? (
        <div
          data-testid="settings-error"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('error'),
            cm.textColor('error'),
          )}
        >
          {error}
        </div>
      ) : null}

      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'md' }))}>
        <SettingsSection
          icon="mic"
          title={t('stillpoint.settings.voiceHeading', {}, { defaultValue: 'Default voice' })}
          body={t(
            'stillpoint.settings.voiceBody',
            {},
            { defaultValue: 'Pick the teacher who feels like home.' },
          )}
        >
          <div
            data-testid="settings-voice-grid"
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(4),
              cm.gap(2),
            )}
          >
            {VOICES.map((v) => {
              const active = prefs.voice === v.key
              return (
                <button
                  key={v.key}
                  type="button"
                  data-testid={`settings-voice-${v.key}`}
                  onClick={() => void persist({ voice: v.key })}
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'xs' }),
                    cm.sp('p', 4),
                    cm.cornerRadius('xl'),
                    cm.textAlign('left'),
                    cm.transition('colors'),
                    cm.borderWidth(),
                    active
                      ? cm.cn(
                          cm.bgColor('primary-container'),
                          cm.borderColor('primary', undefined, 40),
                          cm.textColor('on-primary-container'),
                        )
                      : cm.cn(
                          cm.bgColor('surface'),
                          cm.borderColor('outline'),
                          cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                        ),
                  )}
                >
                  <span className={cm.cn(cm.fontWeight('bold'), cm.textSize('base'))}>
                    {t(`stillpoint.settings.voice.${v.key}`, {}, { defaultValue: v.defaultLabel })}
                  </span>
                  <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {t(`stillpoint.settings.voiceTone.${v.key}`, {}, { defaultValue: v.tone })}
                  </span>
                </button>
              )
            })}
          </div>
        </SettingsSection>

        <SettingsSection
          icon="schedule"
          title={t(
            'stillpoint.settings.durationHeading',
            {},
            { defaultValue: 'Default session length' },
          )}
          body={t(
            'stillpoint.settings.durationBody',
            {},
            { defaultValue: 'Used when you tap "Begin" without choosing a duration.' },
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
            {DURATIONS.map((d) => {
              const active = prefs.default_duration_minutes === d
              return (
                <button
                  key={d}
                  type="button"
                  data-testid={`settings-duration-${d}`}
                  onClick={() => void persist({ default_duration_minutes: d })}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('full'),
                    cm.transition('colors'),
                    active
                      ? cm.cn(cm.bgColor('primary'), cm.textColor('white'), cm.shadow('sm'))
                      : cm.cn(
                          cm.bgColor('surface-container-low'),
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).bgColor('primary-container', 60),
                        ),
                  )}
                >
                  {t('common.minutesMin', { minutes: d }, { defaultValue: '{{minutes}} min' })}
                </button>
              )
            })}
          </div>
        </SettingsSection>

        <SettingsSection
          icon="flag"
          title={t('stillpoint.settings.weeklyGoalHeading', {}, { defaultValue: 'Weekly goal' })}
          body={t(
            'stillpoint.settings.weeklyGoalBody',
            {},
            { defaultValue: 'A target to nudge — not punish.' },
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
            {WEEKLY_GOALS.map((g) => {
              const active = prefs.weekly_goal_minutes === g
              return (
                <button
                  key={g}
                  type="button"
                  data-testid={`settings-weekly-goal-${g}`}
                  onClick={() => void persist({ weekly_goal_minutes: g })}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('full'),
                    cm.transition('colors'),
                    active
                      ? cm.cn(cm.bgColor('accent'), cm.textColor('on-accent'), cm.shadow('sm'))
                      : cm.cn(
                          cm.bgColor('surface-container-low'),
                          cm.textColor('on-surface-variant'),
                          'hover:bg-accent-container/60',
                        ),
                  )}
                >
                  {t(
                    'stillpoint.settings.weeklyGoal',
                    { minutes: g },
                    { defaultValue: '{{minutes}} min/wk' },
                  )}
                </button>
              )
            })}
          </div>
        </SettingsSection>

        <SettingsSection
          icon="notifications"
          title={t('stillpoint.settings.reminderHeading', {}, { defaultValue: 'Daily reminder' })}
          body={t(
            'stillpoint.settings.reminderBody',
            {},
            { defaultValue: 'A gentle nudge at the same time each day.' },
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.flexWrap('wrap'))}>
            <label className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.cursor('pointer'))}>
              <input
                type="checkbox"
                data-testid="settings-reminder-enabled"
                checked={prefs.reminder_enabled}
                onChange={(e) => void persist({ reminder_enabled: e.target.checked })}
                className={cm.cn(
                  cm.w(5),
                  cm.h(5),
                  cm.accentColor('primary'),
                  cm.cornerRadius('default'),
                )}
              />
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                )}
              >
                {t(
                  'stillpoint.settings.reminderEnable',
                  {},
                  { defaultValue: 'Send a daily reminder' },
                )}
              </span>
            </label>
            <input
              type="time"
              data-testid="settings-reminder-time"
              value={prefs.reminder_time}
              onChange={(e) => void persist({ reminder_time: e.target.value })}
              disabled={!prefs.reminder_enabled}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.bgColor('surface'),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.outline('none'),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            />
          </div>
        </SettingsSection>

        <SettingsSection
          icon="play_circle"
          title={t(
            'stillpoint.settings.autoplayHeading',
            {},
            { defaultValue: 'Auto-play next session' },
          )}
          body={t(
            'stillpoint.settings.autoplayBody',
            {},
            { defaultValue: 'Keep going automatically when a course session ends.' },
          )}
        >
          <label className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.cursor('pointer'))}>
            <input
              type="checkbox"
              data-testid="settings-autoplay"
              checked={prefs.autoplay_next}
              onChange={(e) => void persist({ autoplay_next: e.target.checked })}
              className={cm.cn(
                cm.w(5),
                cm.h(5),
                cm.accentColor('primary'),
                cm.cornerRadius('default'),
              )}
            />
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'stillpoint.settings.autoplayEnable',
                {},
                { defaultValue: 'Continue automatically' },
              )}
            </span>
          </label>
        </SettingsSection>

        <SettingsSection
          icon="translate"
          title={t('footer.language', {}, { defaultValue: 'Language' })}
          body={t(
            'common.chooseTheLanguage',
            {},
            { defaultValue: 'Choose the language used throughout the app.' },
          )}
        >
          <LanguagePicker />
        </SettingsSection>
        <SettingsSection
          icon="contrast"
          title={t('nav.appearance', {}, { defaultValue: 'Appearance' })}
          body={t(
            'common.toggleLightDark',
            {},
            { defaultValue: 'Toggle between light and dark mode.' },
          )}
        >
          <ThemeToggle />
        </SettingsSection>
      </div>
    </>
  )
}

interface SettingsSectionProps {
  icon: string
  title: string
  body: string
  children: React.ReactNode
}

function SettingsSection({ icon, title, body, children }: SettingsSectionProps) {
  const cm = getClassMap()
  return (
    <section
      className={cm.cn(
        cm.sp('p', 6),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline', undefined, 30),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'start', gap: 'md' }))}>
        <span
          aria-hidden="true"
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.iconGlyphFont,
            cm.textColor('primary'),
            cm.bgColor('primary-container'),
            cm.cornerRadius('xl'),
            cm.flexShrink(0),
          )}
          style={{ width: 44, height: 44, fontVariationSettings: "'FILL' 1" }}
        >
          {icon}
        </span>
        <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('lg'),
              cm.textColor('on-surface'),
              cm.letterSpacing('tight'),
            )}
          >
            {title}
          </h2>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 1))}
          >
            {body}
          </p>
          <div className={cm.cn(cm.sp('mt', 4))}>{children}</div>
        </div>
      </div>
    </section>
  )
}
