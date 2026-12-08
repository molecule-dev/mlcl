/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useRef, useState } from 'react'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, Switch, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface Toggle {
  key: string
  label: string
  description: string
  defaultValue: boolean
}

const NOTIFICATIONS: Toggle[] = [
  {
    key: 'jobMatches',
    label: 'New job matches',
    description: 'Email me when a role matching my saved searches is posted.',
    defaultValue: true,
  },
  {
    key: 'applicationUpdates',
    label: 'Application updates',
    description: 'Email me when an employer reviews, schedules, or decides on my application.',
    defaultValue: true,
  },
  {
    key: 'weeklyDigest',
    label: 'Weekly digest',
    description: 'Sunday-evening recap of the week\u2019s top roles and pipeline activity.',
    defaultValue: false,
  },
  {
    key: 'productUpdates',
    label: 'Product updates',
    description: 'Quarterly: new features, integrations, releases.',
    defaultValue: false,
  },
]

const PRIVACY: Toggle[] = [
  {
    key: 'profileVisible',
    label: 'Public profile',
    description: 'Show my profile to employers searching the talent pool.',
    defaultValue: true,
  },
  {
    key: 'salaryVisible',
    label: 'Salary expectations',
    description: 'Share my desired salary range with employers I apply to.',
    defaultValue: true,
  },
  {
    key: 'currentEmployerHidden',
    label: 'Hide from current employer',
    description: 'Block your current employer\u2019s domain from seeing your profile.',
    defaultValue: false,
  },
]

const DEFAULTS: Record<string, boolean> = (() => {
  const init: Record<string, boolean> = {}
  for (const tg of [...NOTIFICATIONS, ...PRIVACY]) init[tg.key] = tg.defaultValue
  return init
})()

interface UserMe {
  id: string
  name?: string | null
  email?: string | null
  oauthData?: { settings?: Record<string, boolean> } | null
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<UserProfile>()
  const http = useHttpClient()
  const userId = (user?.id as string | undefined) ?? ''

  const [values, setValues, fillValues] = useForm<Record<string, boolean>>({
    defaultValues: DEFAULTS as Record<string, boolean>,
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState()
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const lastPersisted = useRef<Record<string, boolean>>(DEFAULTS)
  const [name, setName, fillName] = useForm<{ value: string }>({
    defaultValues: { value: (user?.name as string) || (user?.email as string) || '' },
  }).asState('value')
  const [email, setEmail, fillEmail] = useForm<{ value: string }>({
    defaultValues: { value: (user?.email as string) || '' },
  }).asState('value')
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileSaved, setProfileSaved] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)

  // Load persisted preferences on mount.
  useEffect(() => {
    if (!userId) {
      setLoaded(true)
      return
    }
    let cancelled = false
    http
      .get(`/api/users/${userId}`)
      .then((res) => {
        if (cancelled) return
        const me = unwrapSingle<UserMe>(res)
        const persisted = me?.oauthData?.settings ?? {}
        const merged: Record<string, boolean> = { ...DEFAULTS }
        for (const k of Object.keys(persisted)) {
          if (k in DEFAULTS) merged[k] = !!persisted[k]
        }
        fillValues(merged)
        lastPersisted.current = merged
        const persistedName = (me?.name as string | null | undefined) ?? null
        if (persistedName !== null && persistedName !== undefined) {
          fillName(persistedName || (me?.email ?? '') || '')
        }
        const persistedEmail = (me?.email as string | null | undefined) ?? null
        if (persistedEmail) fillEmail(persistedEmail)
      })
      .catch(() => {
        // Use defaults on load error; user can still see and toggle.
      })
      .finally(() => {
        if (!cancelled) setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [fillEmail, fillName, http, userId, fillValues])

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault()
    if (!userId) return
    setProfileSaving(true)
    setProfileSaved(false)
    setProfileError(null)
    try {
      const updates: { name: string | null; email?: string } = { name: name.trim() || null }
      const trimmedEmail = email.trim()
      if (trimmedEmail) updates.email = trimmedEmail
      await http.patch(`/api/users/${userId}`, updates)
      setProfileSaved(true)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save'
      setProfileError(
        t(
          'settings.profileSaveError',
          {},
          { defaultValue: 'Could not save profile: {{message}}' },
        ).replace('{{message}}', message),
      )
    } finally {
      setProfileSaving(false)
    }
  }

  async function persist(next: Record<string, boolean>) {
    if (!userId) return
    setSaving(true)
    setError(null)
    setSaved(false)
    try {
      await http.patch(`/api/users/${userId}`, {
        oauthData: { settings: next },
      })
      lastPersisted.current = next
      setSaved(true)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save'
      setError(
        t('settings.saveError', {}, { defaultValue: 'Could not save: {{message}}' }).replace(
          '{{message}}',
          message,
        ),
      )
      setValues(lastPersisted.current)
    } finally {
      setSaving(false)
    }
  }

  function toggle(key: string, on: boolean) {
    const next = { ...values, [key]: on }
    setValues(next)
    void persist(next)
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('5xl'), cm.mxAuto, cm.stack(8))}>
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('settings.account', {}, { defaultValue: 'Account' })}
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
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
        <p
          className={cm.cn(
            cm.sp('mt', 1),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t(
            'settings.subheading',
            { app: APP_NAME },
            {
              defaultValue: 'Notifications, privacy, and how {{app}} talks to you.',
            },
          )}
        </p>
      </header>

      {saved ? (
        <p
          role="status"
          className={cm.cn(
            cm.sp('p', 3),
            cm.cornerRadius('xl'),
            cm.bgColor('success', 10),
            cm.textColor('success'),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
          )}
        >
          {t('settings.savedNotice', {}, { defaultValue: 'Preferences saved.' })}
        </p>
      ) : null}

      {error ? (
        <p
          role="alert"
          className={cm.cn(
            cm.sp('p', 3),
            cm.cornerRadius('xl'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
          )}
        >
          {error}
        </p>
      ) : null}

      {!loaded ? (
        <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('settings.loading', {}, { defaultValue: 'Loading\u2026' })}
        </p>
      ) : (
        <>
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
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('nav.profile', {}, { defaultValue: 'Profile' })}
            </h2>
            <form onSubmit={handleSaveProfile} className={cm.cn(cm.sp('mt', 4), cm.stack(4))}>
              <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(2))}>
                <label
                  htmlFor="settings-name"
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('form.displayName', {}, { defaultValue: 'Display name' })}
                </label>
                <input
                  id="settings-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value)
                    setProfileSaved(false)
                    setProfileError(null)
                  }}
                  placeholder={t(
                    'settings.displayNamePlaceholder',
                    {},
                    { defaultValue: 'Maya Chen' },
                  )}
                  className={cm.cn(
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.bgColor('surface-container-lowest'),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface'),
                    cm.outline('none'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 20),
                  )}
                />
              </div>
              <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(2))}>
                <label
                  htmlFor="settings-email"
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('settings.email', {}, { defaultValue: 'Email' })}
                </label>
                <input
                  id="settings-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    setProfileSaved(false)
                    setProfileError(null)
                  }}
                  autoComplete="email"
                  placeholder={t(
                    'settings.emailPlaceholder',
                    {},
                    { defaultValue: 'you@company.com' },
                  )}
                  className={cm.cn(
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.bgColor('surface-container-lowest'),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface'),
                    cm.outline('none'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 20),
                  )}
                />
              </div>
              {profileSaved ? (
                <p
                  role="status"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor('success'),
                  )}
                >
                  {t('settings.profileSaved', {}, { defaultValue: 'Profile updated.' })}
                </p>
              ) : null}
              {profileError ? (
                <p
                  role="alert"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor('error'),
                  )}
                >
                  {profileError}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={profileSaving || !userId}
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.alignSelf('start'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                {profileSaving
                  ? t('settings.saving', {}, { defaultValue: 'Saving\u2026' })
                  : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
              </button>
            </form>
          </section>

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
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('footer.language', {}, { defaultValue: 'Language' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 1),
                cm.sp('mb', 4),
                cm.textColor('on-surface-variant'),
              )}
            >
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
              {t('nav.appearance', {}, { defaultValue: 'Appearance' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 1),
                cm.sp('mb', 4),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'common.toggleLightDark',
                {},
                { defaultValue: 'Toggle between light and dark mode.' },
              )}
            </p>
            <ThemeToggle />
          </section>
          <ToggleSection
            title={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
            items={NOTIFICATIONS}
            keyPrefix="notifications"
            values={values}
            onToggle={toggle}
            disabled={saving}
          />
          <ToggleSection
            title={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
            items={PRIVACY}
            keyPrefix="privacy"
            values={values}
            onToggle={toggle}
            disabled={saving}
          />
        </>
      )}
    </div>
  )
}

function ToggleSection({
  title,
  items,
  keyPrefix,
  values,
  onToggle,
  disabled,
}: {
  title: string
  items: Toggle[]
  keyPrefix: string
  values: Record<string, boolean>
  onToggle: (key: string, on: boolean) => void
  disabled: boolean
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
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
      <h2
        className={cm.cn(
          cm.textSize('lg'),
          cm.fontWeight('extrabold'),
          cm.letterSpacing('tight'),
          cm.textColor('on-surface'),
        )}
      >
        {title}
      </h2>
      <ul
        className={cm.cn(cm.sp('mt', 4), cm.divider('y'), cm.dividerColor('outline-variant', 20))}
      >
        {items.map((item) => {
          const on = values[item.key]
          return (
            <li
              key={item.key}
              className={cm.cn(cm.sp('py', 4), cm.flex({ align: 'center', gap: 'md' }))}
            >
              <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(`settings.${keyPrefix}.${item.key}.label`, {}, { defaultValue: item.label })}
                </p>
                <p
                  className={cm.cn(
                    cm.sp('mt', 0.5),
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    `settings.${keyPrefix}.${item.key}.description`,
                    {},
                    { defaultValue: item.description },
                  )}
                </p>
              </div>
              <Switch
                checked={on}
                aria-label={item.label}
                disabled={disabled}
                onChange={(e) => onToggle(item.key, (e.target as HTMLInputElement).checked)}
              />
            </li>
          )
        })}
      </ul>
    </section>
  )
}
