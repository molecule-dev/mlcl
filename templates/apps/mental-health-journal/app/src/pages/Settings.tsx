import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { applyThemeAttribute } from '../lib/theme.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface ToggleSetting {
  key: 'passcode' | 'encryption' | 'cloud_backup' | 'analytics'
  defaultLabel: string
  defaultDescription: string
  initial: boolean
}

const PRIVACY_TOGGLES: ToggleSetting[] = [
  {
    key: 'passcode',
    defaultLabel: 'App passcode lock',
    defaultDescription: 'Require Face ID, Touch ID, or a 4-digit passcode to open the app.',
    initial: true,
  },
  {
    key: 'encryption',
    defaultLabel: 'End-to-end encryption',
    defaultDescription: 'Your entries are encrypted on this device. Only you can read them.',
    initial: true,
  },
  {
    key: 'cloud_backup',
    defaultLabel: 'Encrypted cloud backup',
    defaultDescription: 'Sync entries across your devices, encrypted with a key only you know.',
    initial: false,
  },
  {
    key: 'analytics',
    defaultLabel: 'Anonymous product analytics',
    defaultDescription:
      'Help us improve {{appName}} by sharing crash and feature usage data — never your words.',
    initial: false,
  },
]

const REMINDER_TIMES = ['07:30', '12:00', '17:00', '21:00', '22:30']

const EXPORT_FORMATS = [
  {
    key: 'json',
    label: 'JSON',
    icon: 'data_object',
    mime: 'application/json',
    filename: 'lucid-journal.json',
  },
  {
    key: 'csv',
    label: 'CSV',
    icon: 'table_chart',
    mime: 'text/csv',
    filename: 'lucid-journal.csv',
  },
  {
    key: 'txt',
    label: 'Text',
    icon: 'description',
    mime: 'text/plain',
    filename: 'lucid-journal.txt',
  },
] as const

interface PreferencesPayload {
  privacy: Record<ToggleSetting['key'], boolean>
  reminder: { enabled: boolean; time: string }
  theme: 'system' | 'light' | 'dark'
  wellness: Record<string, number>
  favorite_prompts: string[]
}

const DEFAULTS: PreferencesPayload = {
  privacy: { passcode: true, encryption: true, cloud_backup: false, analytics: false },
  reminder: { enabled: true, time: '21:00' },
  theme: 'system',
  wellness: {},
  favorite_prompts: [],
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { user, logout } = useAuth<UserProfile>()

  const [prefs, setPrefs] = useState<PreferencesPayload>(DEFAULTS)
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let cancelled = false
    http
      .get('/api/journal/preferences')
      .then((res) => {
        if (cancelled) return
        const data = unwrapSingle<PreferencesPayload>(res)
        if (data) {
          const merged: PreferencesPayload = {
            ...DEFAULTS,
            ...data,
            privacy: { ...DEFAULTS.privacy, ...(data.privacy ?? {}) },
            reminder: { ...DEFAULTS.reminder, ...(data.reminder ?? {}) },
            wellness: { ...DEFAULTS.wellness, ...(data.wellness ?? {}) },
          }
          setPrefs(merged)
          applyThemeAttribute(merged.theme)
        }
      })
      .finally(() => {
        if (!cancelled) setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const persist = async (label: string, patch: Partial<PreferencesPayload>) => {
    setSaving(label)
    setFeedback(null)
    try {
      const res = await http.put('/api/journal/preferences', patch)
      const data = unwrapSingle<PreferencesPayload>(res)
      if (data) {
        const merged: PreferencesPayload = {
          ...DEFAULTS,
          ...data,
          privacy: { ...DEFAULTS.privacy, ...(data.privacy ?? {}) },
          reminder: { ...DEFAULTS.reminder, ...(data.reminder ?? {}) },
          wellness: { ...DEFAULTS.wellness, ...(data.wellness ?? {}) },
        }
        setPrefs(merged)
        if (patch.theme) applyThemeAttribute(merged.theme)
      }
      // Domain event at the commit point (no-op without a provider bonded).
      void track({ name: 'settings.updated', properties: { section: label } })
      setFeedback(t('common.savedPeriod', {}, { defaultValue: 'Saved.' }))
    } catch (err) {
      setFeedback(
        err instanceof Error
          ? err.message
          : t('settings.saveError', {}, { defaultValue: 'Could not save.' }),
      )
    } finally {
      setSaving(null)
    }
  }

  const togglePrivacy = (key: ToggleSetting['key']) => {
    const next = !prefs.privacy[key]
    setPrefs((prev) => ({ ...prev, privacy: { ...prev.privacy, [key]: next } }))
    void persist('privacy', { privacy: { ...prefs.privacy, [key]: next } })
  }

  const setReminderEnabled = (enabled: boolean) => {
    setPrefs((prev) => ({ ...prev, reminder: { ...prev.reminder, enabled } }))
    void persist('reminder', { reminder: { ...prefs.reminder, enabled } })
  }

  const setReminderTime = (time: string) => {
    setPrefs((prev) => ({ ...prev, reminder: { ...prev.reminder, time } }))
    void persist('reminder', { reminder: { ...prefs.reminder, time } })
  }

  const setTheme = (theme: 'system' | 'light' | 'dark') => {
    setPrefs((prev) => ({ ...prev, theme }))
    applyThemeAttribute(theme)
    void persist('theme', { theme })
  }

  const exportData = async (format: (typeof EXPORT_FORMATS)[number]) => {
    setExportError(null)
    setSaving(`export-${format.key}`)
    try {
      const url = `/api/journal/export/${format.key}`
      const response = await fetch(url, { credentials: 'include' })
      if (!response.ok) throw new Error(`Export failed (${response.status})`)
      const blob = await response.blob()
      const objUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = objUrl
      a.download = format.filename
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(objUrl)
      // Domain event at the commit point (no-op without a provider bonded).
      void track({ name: 'export.downloaded', properties: { format: format.key } })
      setFeedback(
        t(
          'settings.exportDone',
          { format: format.label },
          { defaultValue: 'Exported {{format}}.' },
        ),
      )
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : t('settings.exportError', {}, { defaultValue: 'Export failed.' }),
      )
    } finally {
      setSaving(null)
    }
  }

  const deleteAccount = async () => {
    if (!user?.id) return
    setDeleting(true)
    setFeedback(null)
    try {
      await http.delete(`/api/users/${user.id}`)
      // Domain event at the commit point (no-op without a provider bonded).
      void track({ name: 'account.deleted', properties: { user_id: user.id } })
      await logout()
      navigate('/', { replace: true })
    } catch (err) {
      setFeedback(
        err instanceof Error
          ? err.message
          : t('settings.deleteError', {}, { defaultValue: 'Could not delete account.' }),
      )
    } finally {
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 6),
        cm.sp('py', 8),
        cm.maxW('4xl'),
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
          {t('settings.eyebrow', {}, { defaultValue: 'Your space, your rules' })}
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
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
      </header>

      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className={cm.cn(
            cm.sp('p', 3),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('primary-container'),
            cm.textColor('on-primary-container'),
          )}
        >
          {feedback}
        </div>
      ) : null}

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.spaceBetween(4, 'vertical'),
        )}
      >
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('settings.privacyHeading', {}, { defaultValue: 'Privacy & encryption' })}
        </h2>
        <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant'))}>
          {PRIVACY_TOGGLES.map((setting) => {
            const on = !!prefs.privacy[setting.key]
            return (
              <li
                key={setting.key}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                  cm.sp('py', 4),
                )}
              >
                <div className={cm.flex1}>
                  <p
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(
                      `settings.toggle.${setting.key}.label`,
                      {},
                      { defaultValue: setting.defaultLabel },
                    )}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.sp('mt', 1),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      `settings.toggle.${setting.key}.description`,
                      { appName: APP_NAME },
                      { defaultValue: setting.defaultDescription },
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => togglePrivacy(setting.key)}
                  aria-pressed={on}
                  data-testid={`privacy-toggle-${setting.key}`}
                  aria-label={t(
                    'settings.toggleAria',
                    {
                      label: t(
                        `settings.toggle.${setting.key}.label`,
                        {},
                        { defaultValue: setting.defaultLabel },
                      ),
                    },
                    { defaultValue: 'Toggle {{label}}' },
                  )}
                  disabled={!loaded}
                  className={cm.cn(
                    cm.position('relative'),
                    cm.w(14),
                    cm.h(8),
                    cm.cornerRadius('full'),
                    cm.transition('colors'),
                    cm.flexShrink(0),
                    cm.when({ on: 'disabled' }).opacity(50),
                    on ? cm.shadow('md') : cm.bgColor('surface-container'),
                  )}
                  style={
                    on
                      ? {
                          background:
                            'linear-gradient(90deg, var(--mol-color-primary), var(--mol-color-secondary))',
                        }
                      : undefined
                  }
                >
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('left', 1),
                      cm.offset('top', 1),
                      cm.w(6),
                      cm.h(6),
                      cm.cornerRadius('full'),
                      cm.bgColor('white'),
                      cm.shadow('sm'),
                      cm.transition('transform'),
                      on ? cm.translateX(6) : '',
                    )}
                  />
                </button>
              </li>
            )
          })}
        </ul>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.spaceBetween(4, 'vertical'),
        )}
      >
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('settings.remindersHeading', {}, { defaultValue: 'Daily reminder' })}
        </h2>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
            cm.flexWrap('wrap'),
          )}
        >
          <div>
            <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
              {t('settings.reminderToggleLabel', {}, { defaultValue: 'Send a gentle nudge' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 1),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'settings.reminderToggleDescription',
                {},
                {
                  defaultValue:
                    'A single calm reminder at the time you choose. No badges or streak guilt.',
                },
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setReminderEnabled(!prefs.reminder.enabled)}
            aria-pressed={prefs.reminder.enabled}
            aria-label={t(
              'settings.reminderToggleAria',
              {},
              { defaultValue: 'Toggle daily reminder' },
            )}
            data-testid="reminder-toggle"
            disabled={!loaded}
            className={cm.cn(
              cm.position('relative'),
              cm.w(14),
              cm.h(8),
              cm.cornerRadius('full'),
              cm.transition('colors'),
              cm.flexShrink(0),
              cm.when({ on: 'disabled' }).opacity(50),
              prefs.reminder.enabled ? cm.shadow('md') : cm.bgColor('surface-container'),
            )}
            style={
              prefs.reminder.enabled
                ? {
                    background:
                      'linear-gradient(90deg, var(--mol-color-primary), var(--mol-color-secondary))',
                  }
                : undefined
            }
          >
            <span
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('left', 1),
                cm.offset('top', 1),
                cm.w(6),
                cm.h(6),
                cm.cornerRadius('full'),
                cm.bgColor('white'),
                cm.shadow('sm'),
                cm.transition('transform'),
                prefs.reminder.enabled ? cm.translateX(6) : '',
              )}
            />
          </button>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}>
          {REMINDER_TIMES.map((time) => (
            <button
              key={time}
              type="button"
              onClick={() => setReminderTime(time)}
              disabled={!prefs.reminder.enabled || !loaded}
              data-testid={`reminder-time-${time}`}
              aria-pressed={prefs.reminder.time === time}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('bold'),
                cm.cornerRadius('full'),
                cm.textSize('sm'),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(40),
                cm.when({ on: 'disabled' }).cursor('not-allowed'),
                prefs.reminder.time === time
                  ? cm.cn(cm.textColor('white'), cm.shadow('sm'))
                  : cm.cn(
                      cm.bgColor('surface-container'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                    ),
              )}
              style={
                prefs.reminder.time === time
                  ? {
                      background:
                        'linear-gradient(90deg, var(--mol-color-primary), var(--mol-color-secondary))',
                    }
                  : undefined
              }
            >
              {time}
            </button>
          ))}
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.spaceBetween(4, 'vertical'),
        )}
      >
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('nav.appearance', {}, { defaultValue: 'Appearance' })}
        </h2>
        <div className={cm.cn(cm.grid({ gap: 'sm' }), cm.gridColumns(3))}>
          {(['system', 'light', 'dark'] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setTheme(opt)}
              data-testid={`theme-${opt}`}
              aria-pressed={prefs.theme === opt}
              disabled={!loaded}
              className={cm.cn(
                cm.sp('p', 4),
                cm.fontWeight('bold'),
                cm.cornerRadius('2xl'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.gap(2),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(50),
                prefs.theme === opt
                  ? cm.cn(cm.textColor('white'), cm.shadow('md'))
                  : cm.cn(
                      cm.bgColor('surface-container'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                    ),
              )}
              style={
                prefs.theme === opt
                  ? {
                      background:
                        'linear-gradient(90deg, var(--mol-color-primary), var(--mol-color-secondary))',
                    }
                  : undefined
              }
            >
              <span className="material-symbols-outlined">
                {opt === 'system'
                  ? 'settings_brightness'
                  : opt === 'light'
                    ? 'light_mode'
                    : 'dark_mode'}
              </span>
              {t(
                `settings.theme.${opt}`,
                {},
                { defaultValue: opt[0].toUpperCase() + opt.slice(1) },
              )}
            </button>
          ))}
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.spaceBetween(4, 'vertical'),
        )}
      >
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('settings.languageHeading', {}, { defaultValue: 'Language' })}
        </h2>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'common.chooseTheLanguage',
            {},
            { defaultValue: 'Choose the language used throughout the app.' },
          )}
        </p>
        <LanguagePicker />
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.spaceBetween(4, 'vertical'),
        )}
      >
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('settings.exportHeading', {}, { defaultValue: 'Export your reflections' })}
        </h2>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'settings.exportDescription',
            {},
            { defaultValue: 'Your words always belong to you. Download a copy any time.' },
          )}
        </p>
        {exportError ? (
          <p role="alert" className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>
            {exportError}
          </p>
        ) : null}
        <div className={cm.cn(cm.grid({ gap: 'sm' }), cm.gridColumns(3))}>
          {EXPORT_FORMATS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => exportData(f)}
              disabled={saving === `export-${f.key}`}
              data-testid={`export-${f.key}`}
              className={cm.cn(
                cm.sp('p', 4),
                cm.fontWeight('bold'),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container'),
                cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                cm.textColor('on-surface'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.gap(2),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(50),
                cm.when({ on: 'disabled' }).cursor('wait'),
              )}
            >
              <span
                className="material-symbols-outlined"
                style={{ color: 'var(--mol-color-primary)' }}
              >
                {f.icon}
              </span>
              {saving === `export-${f.key}`
                ? t('settings.exportLoading', {}, { defaultValue: 'Preparing…' })
                : t(`settings.export.${f.key}`, {}, { defaultValue: f.label })}
            </button>
          ))}
        </div>
      </section>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.spaceBetween(3, 'vertical'),
          cm.borderWidth(2),
          cm.borderColor('error', undefined, 30),
        )}
      >
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('error'),
          )}
        >
          {t('settings.dangerHeading', {}, { defaultValue: 'Danger zone' })}
        </h2>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'settings.dangerDescription',
            {},
            {
              defaultValue:
                'Permanently delete your account and every reflection. This cannot be undone.',
            },
          )}
        </p>
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            data-testid="delete-account-open"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
              cm.when({ on: 'hover' }).bgColor('error'),
              cm.when({ on: 'hover' }).textColor('on-error'),
              cm.transition('colors'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
            )}
          >
            <span className="material-symbols-outlined">delete_forever</span>
            {t('settings.deleteAccount', {}, { defaultValue: 'Delete account' })}
          </button>
        ) : (
          <div
            className={cm.cn(
              cm.sp('p', 4),
              cm.cornerRadius('xl'),
              cm.bgColor('error-container'),
              cm.spaceBetween(3, 'vertical'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textColor('on-error-container'),
              )}
            >
              {t(
                'settings.deleteConfirm',
                {},
                {
                  defaultValue:
                    'Are you absolutely sure? This permanently deletes your account and every reflection.',
                },
              )}
            </p>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
              <button
                type="button"
                onClick={deleteAccount}
                disabled={deleting || !user?.id}
                data-testid="delete-account-confirm"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('full'),
                  cm.bgColor('error'),
                  cm.textColor('on-error'),
                  cm.when({ on: 'hover' }).bgColor('error', 90),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                {deleting
                  ? t('common.deletingEllipsis', {}, { defaultValue: 'Deleting…' })
                  : t(
                      'settings.deleteAccountConfirmCta',
                      {},
                      { defaultValue: 'Yes, delete forever' },
                    )}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('full'),
                  cm.borderWidth(2),
                  cm.borderColor('outline-variant'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                {t('common.cancel', {}, { defaultValue: 'Cancel' })}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
