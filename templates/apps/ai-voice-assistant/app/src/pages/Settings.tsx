/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Switch, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'

interface ToggleRow {
  key: string
  defaultLabel: string
  defaultDescription: string
}

const PRIVACY_TOGGLES: ReadonlyArray<ToggleRow> = [
  {
    key: 'transcripts',
    defaultLabel: 'Save transcripts',
    defaultDescription: 'Keep a searchable history of every conversation.',
  },
  {
    key: 'training',
    defaultLabel: 'Improve voice models',
    defaultDescription: "Anonymous samples help {{appName}}'s models hear you better.",
  },
  {
    key: 'cloudBackup',
    defaultLabel: 'Cloud backup',
    defaultDescription: 'Encrypted backups across your signed-in devices.',
  },
]

const NOTIFICATION_TOGGLES: ReadonlyArray<ToggleRow> = [
  {
    key: 'reminders',
    defaultLabel: 'Daily check-in',
    defaultDescription: 'A short voice prompt to start the morning.',
  },
  {
    key: 'productUpdates',
    defaultLabel: 'Product updates',
    defaultDescription: 'Occasional emails about new agents and voices.',
  },
  {
    key: 'weeklyDigest',
    defaultLabel: 'Weekly recap',
    defaultDescription: 'A summary of how you talked this week.',
  },
]

interface VoiceOption {
  voiceId: string
  name: string
  provider?: string
}

const FALLBACK_VOICES: ReadonlyArray<VoiceOption> = [
  { voiceId: 'alloy', name: 'Alloy', provider: 'openai' },
  { voiceId: 'echo', name: 'Echo', provider: 'openai' },
  { voiceId: 'fable', name: 'Fable', provider: 'openai' },
  { voiceId: 'onyx', name: 'Onyx', provider: 'openai' },
  { voiceId: 'nova', name: 'Nova', provider: 'openai' },
  { voiceId: 'shimmer', name: 'Shimmer', provider: 'openai' },
]

interface Preferences {
  voice: string
  language: string
  privacy: Record<string, boolean>
  notifications: Record<string, boolean>
  voicePlaybackEnabled: boolean
}

const DEFAULT_PREFS: Preferences = {
  voice: 'alloy',
  language: 'en-US',
  privacy: { transcripts: true, training: false, cloudBackup: true },
  notifications: { reminders: true, productUpdates: false, weeklyDigest: true },
  voicePlaybackEnabled: true,
}

function Settings() {
  const cm = getClassMap()
  const { t, locale, setLocale, locales } = useTranslation()
  const http = useHttpClient()
  const [voices, setVoices] = useState<VoiceOption[]>([...FALLBACK_VOICES])
  const [prefs, setPrefs, fillPrefs] = useForm<Preferences>({
    defaultValues: DEFAULT_PREFS as Preferences,
    resetOptions: { keepDirtyValues: true },
  }).asState()
  const [voicePickedAt, setVoicePickedAt] = useState<number | null>(null)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const [prefsRes, voicesRes] = await Promise.all([
          http.get<Partial<Preferences>>('/preferences'),
          http
            .get<{ voices?: VoiceOption[] }>('/speech/voices')
            .catch(() => ({ data: { voices: FALLBACK_VOICES } })),
        ])
        if (cancelled) return
        const list: VoiceOption[] = Array.isArray(voicesRes.data?.voices)
          ? [...(voicesRes.data?.voices ?? [])]
          : [...FALLBACK_VOICES]
        setVoices(list.length > 0 ? list : [...FALLBACK_VOICES])
        const merged: Preferences = {
          voice: prefsRes.data?.voice ?? DEFAULT_PREFS.voice,
          language: prefsRes.data?.language ?? DEFAULT_PREFS.language,
          privacy: { ...DEFAULT_PREFS.privacy, ...(prefsRes.data?.privacy ?? {}) },
          notifications: {
            ...DEFAULT_PREFS.notifications,
            ...(prefsRes.data?.notifications ?? {}),
          },
          voicePlaybackEnabled:
            prefsRes.data?.voicePlaybackEnabled ?? DEFAULT_PREFS.voicePlaybackEnabled,
        }
        fillPrefs(merged)
      } catch (e) {
        if (cancelled) return
        setError(
          e instanceof Error
            ? e.message
            : t('settings.loadError', {}, { defaultValue: 'Could not load settings.' }),
        )
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [http, t, fillPrefs])

  async function persist(next: Preferences) {
    setError(null)
    try {
      await http.put('/preferences', next)
      setSavedAt(Date.now())
      // Domain event: preferences committed (voice/language/privacy/notifications).
      track({
        name: 'settings.updated',
        properties: { voice: next.voice, language: next.language },
      })
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : t('settings.saveError', {}, { defaultValue: 'Could not save settings.' }),
      )
    }
  }

  function update(patch: Partial<Preferences>) {
    setPrefs((prev) => {
      const next: Preferences = {
        ...prev,
        ...patch,
        privacy: { ...prev.privacy, ...(patch.privacy ?? {}) },
        notifications: { ...prev.notifications, ...(patch.notifications ?? {}) },
      }
      void persist(next)
      return next
    })
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('foreground'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.sp('px', 6),
          cm.sp('py', 6),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('border'),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.textMuted,
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontWeight('semibold'),
          )}
        >
          {t('nav.workspace', {}, { defaultValue: 'Workspace' })}
        </span>
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
      </header>

      <main
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.stack(6),
          cm.sp('px', 6),
          cm.sp('py', 8),
          cm.mxAuto,
          cm.w('full'),
          cm.maxW({ px: 820 }),
        )}
      >
        {error ? (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('p', 3),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('error', 15),
              cm.textColor('error'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 30),
            )}
          >
            {error}
          </div>
        ) : null}

        {savedAt ? (
          <span className={cm.srOnly} data-mol-id="settings-saved-at" data-at={String(savedAt)}>
            saved
          </span>
        ) : null}

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('border'),
          )}
        >
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 4))}>
            {t('settings.voice', {}, { defaultValue: 'Default voice' })}
          </h2>
          <div className={cm.cn(cm.grid({ cols: 2, gap: 'md' }))}>
            {voicePickedAt ? (
              <span
                className={cm.srOnly}
                data-mol-id="settings-voice-picked-at"
                data-at={String(voicePickedAt)}
              >
                {prefs.voice}
              </span>
            ) : null}
            {(voices.length > 0 ? voices : FALLBACK_VOICES).map((v) => {
              const active = prefs.voice === v.voiceId
              return (
                <button
                  key={v.voiceId}
                  type="button"
                  data-mol-id={`settings-voice-${v.voiceId}`}
                  onClick={() => {
                    update({ voice: v.voiceId })
                    setVoicePickedAt(Date.now())
                  }}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('p', 4),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.transition('all'),
                    cm.textAlign('left'),
                    active
                      ? cm.cn(
                          cm.bgColor('primary', 15),
                          cm.borderColor('primary'),
                          cm.textColor('foreground'),
                        )
                      : cm.cn(
                          cm.bgColor('surface-secondary'),
                          cm.borderColor('border'),
                          cm.textColor('foreground'),
                          cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                        ),
                  )}
                  disabled={loading}
                >
                  {v.name}
                  {active ? (
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textColor('secondary'),
                        cm.textSize({ px: 18 }),
                      )}
                    >
                      check
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('border'),
          )}
        >
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 4))}>
            {t('footer.language', {}, { defaultValue: 'Language' })}
          </h2>
          <select
            data-mol-id="language-picker-select"
            value={locale}
            onChange={(e) => {
              const lang = e.target.value
              setLocale(lang)
              update({ language: lang })
            }}
            className={cm.cn(
              cm.w('full'),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-secondary'),
              cm.borderWidth(),
              cm.borderColor('border'),
              cm.textColor('foreground'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.outline('none'),
            )}
          >
            {[...locales]
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((l) => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
          </select>
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('border'),
          )}
        >
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 4))}>
            {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
          </h2>
          <ul className={cm.cn(cm.flex({ direction: 'col' }), cm.stack(4))}>
            {PRIVACY_TOGGLES.map((row) => (
              <li
                key={row.key}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                  cm.sp('py', 1),
                )}
              >
                <div className={cm.cn(cm.flex({ direction: 'col' }), cm.minW(0))}>
                  <span className={cm.cn(cm.fontWeight('semibold'), cm.textSize('sm'))}>
                    {t(`settings.privacy.${row.key}.label`, {}, { defaultValue: row.defaultLabel })}
                  </span>
                  <span className={cm.cn(cm.textMuted, cm.textSize('xs'))}>
                    {t(
                      `settings.privacy.${row.key}.desc`,
                      { appName: APP_NAME },
                      { defaultValue: row.defaultDescription },
                    )}
                  </span>
                </div>
                {/* Shared a11y Switch (role=switch + aria-checked + 40×40
                    touch hit-area) — replaces the hand-rolled toggle. */}
                <Switch
                  checked={!!prefs.privacy[row.key]}
                  onChange={(e) =>
                    update({ privacy: { [row.key]: (e.target as HTMLInputElement).checked } })
                  }
                  aria-label={t(
                    `settings.privacy.${row.key}.label`,
                    {},
                    { defaultValue: row.defaultLabel },
                  )}
                />
              </li>
            ))}
          </ul>
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('border'),
          )}
        >
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 4))}>
            {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
          </h2>
          <ul className={cm.cn(cm.flex({ direction: 'col' }), cm.stack(4))}>
            {NOTIFICATION_TOGGLES.map((row) => (
              <li
                key={row.key}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                  cm.sp('py', 1),
                )}
              >
                <div className={cm.cn(cm.flex({ direction: 'col' }), cm.minW(0))}>
                  <span className={cm.cn(cm.fontWeight('semibold'), cm.textSize('sm'))}>
                    {t(
                      `settings.notifications.${row.key}.label`,
                      {},
                      { defaultValue: row.defaultLabel },
                    )}
                  </span>
                  <span className={cm.cn(cm.textMuted, cm.textSize('xs'))}>
                    {t(
                      `settings.notifications.${row.key}.desc`,
                      {},
                      { defaultValue: row.defaultDescription },
                    )}
                  </span>
                </div>
                <Switch
                  checked={!!prefs.notifications[row.key]}
                  onChange={(e) =>
                    update({ notifications: { [row.key]: (e.target as HTMLInputElement).checked } })
                  }
                  aria-label={t(
                    `settings.notifications.${row.key}.label`,
                    {},
                    { defaultValue: row.defaultLabel },
                  )}
                />
              </li>
            ))}
          </ul>
        </section>
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('border'),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col' }), cm.sp('mb', 4))}>
            <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
              {t('settings.appearance.title', {}, { defaultValue: 'Appearance' })}
            </h2>
            <p className={cm.cn(cm.textMuted, cm.textSize('xs'))}>
              {t(
                'settings.appearance.description',
                {},
                { defaultValue: 'Toggle between light and dark mode.' },
              )}
            </p>
          </div>
          <ThemeToggle />
        </section>
      </main>
    </div>
  )
}

export default Settings
export { Settings, Settings as SettingsPage }
