import { useEffect, useState } from 'react'

import type { UserProfile } from '@molecule/app-auth'
import { error as logError } from '@molecule/app-logger'
import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { SiftLayout } from '../components/SiftLayout.js'

const TIMEZONES = [
  'UTC',
  'America/Los_Angeles',
  'America/New_York',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Tokyo',
  'Australia/Sydney',
]

const ROLES = ['Reviewer', 'Senior moderator', 'Admin'] as const

interface SettingsState {
  timezone: string
  role: (typeof ROLES)[number]
  notify: { email: boolean; push: boolean; slack: boolean }
}

const STORAGE_KEY = 'ai-content-moderator:profile-prefs'

function loadPrefs(): SettingsState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) throw new Error('empty')
    const parsed = JSON.parse(raw) as Partial<SettingsState>
    return {
      timezone: parsed.timezone ?? TIMEZONES[0],
      role: ROLES.includes(parsed.role as (typeof ROLES)[number])
        ? (parsed.role as (typeof ROLES)[number])
        : 'Reviewer',
      notify: {
        email: parsed.notify?.email ?? true,
        push: parsed.notify?.push ?? false,
        slack: parsed.notify?.slack ?? false,
      },
    }
  } catch (_error) {
    // localStorage unavailable or corrupted — fall back to default prefs
    return {
      timezone: TIMEZONES[0],
      role: 'Reviewer',
      notify: { email: true, push: false, slack: false },
    }
  }
}

export function Profile() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user, refresh } = useAuth<UserProfile>()

  const [name, setName, fillName] = useForm({ defaultValues: { value: user?.name ?? '' } }).asState(
    'value',
  )
  const [email, setEmail, fillEmail] = useForm({
    defaultValues: { value: user?.email ?? '' },
  }).asState('value')
  const [prefs, setPrefs] = useState<SettingsState>(() => loadPrefs())
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fillName(user?.name ?? '')
    fillEmail(user?.email ?? '')
  }, [fillEmail, fillName, user])

  function persistPrefs(next: SettingsState) {
    setPrefs(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch (_error) {
      // storage may be unavailable (private mode) — prefs survive in React state for this session
    }
  }

  function avatarInitials(): string {
    const source = name || email || ''
    return source
      .split(/[\s@]/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('')
  }

  async function saveProfile() {
    if (!user?.id) return
    setSaving(true)
    setError(null)
    setFeedback(null)
    try {
      await http.patch(`/api/users/${user.id}`, { name, email })
      // The auth client caches the user object in localStorage and rehydrates
      // from it on next page load. `refresh()` only refreshes the JWT, not the
      // user record, so we mirror the just-saved values back into the cache so
      // a reload sees the new name/email immediately.
      try {
        const key = 'molecule:auth:user'
        const stored = window.localStorage.getItem(key)
        if (stored) {
          const merged = { ...(JSON.parse(stored) as Record<string, unknown>), name, email }
          window.localStorage.setItem(key, JSON.stringify(merged))
        }
      } catch (_error) {
        // localStorage may be unavailable (private mode); reload will refetch from server.
      }
      try {
        await refresh?.()
      } catch (_error) {
        // refresh failures are non-fatal — the save itself already succeeded.
      }
      setFeedback(t('common.profileSavedPeriod', {}, { defaultValue: 'Profile saved.' }))
    } catch (error) {
      logError('profile.saveProfile', error)
      setError(t('common.couldNotSaveProfile', {}, { defaultValue: 'Could not save profile.' }))
    } finally {
      setSaving(false)
    }
  }

  function resetForm() {
    setName(user?.name ?? '')
    setEmail(user?.email ?? '')
    setFeedback(t('profile.reset', {}, { defaultValue: 'Reverted to saved values.' }))
    setError(null)
  }

  function uploadAvatar() {
    setFeedback(
      t(
        'profile.avatarHint',
        {},
        { defaultValue: 'Avatar uploads run through your S3 bucket — wire it in api/.env.' },
      ),
    )
  }

  return (
    <SiftLayout>
      <header>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.fontFamily('headline'),
            cm.textColor('on-surface'),
            cm.sp('mb', 2),
          )}
        >
          {t('profile.heading', {}, { defaultValue: 'Your profile' })}
        </h1>
        <p className={cm.cn(cm.textColor('on-surface-variant'))}>
          {t(
            'profile.subheading',
            { appName: APP_NAME },
            { defaultValue: 'Update how {{appName}} reaches you and how the console behaves.' },
          )}
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.accentCard({ tone: 'error' }),
            cm.cornerRadius('lg'),
            cm.bgColor('error-light'),
            cm.sp('pr', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.textColor('error'),
          )}
        >
          {error}
        </div>
      )}
      {feedback && (
        <div
          role="status"
          className={cm.cn(
            cm.accentCard({ tone: 'success' }),
            cm.cornerRadius('lg'),
            cm.bgColor('success-light'),
            cm.sp('pr', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.textColor('success'),
          )}
        >
          {feedback}
        </div>
      )}

      <section className={cm.cn(cm.grid({ cols: 12, gap: 6 }))}>
        <article
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(8),
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.sp('p', 6),
            cm.spaceBetween(6, 'vertical'),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(5))}>
            <span
              className={cm.cn(
                cm.w(20),
                cm.h(20),
                cm.cornerRadius('full'),
                cm.bgColor('primary', 10),
                cm.textColor('primary'),
                cm.fontWeight('bold'),
                cm.textSize('2xl'),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              )}
            >
              {avatarInitials() || '?'}
            </span>
            <div>
              <p
                className={cm.cn(
                  cm.textSize('base'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                )}
              >
                {name || t('profile.unnamed', {}, { defaultValue: 'Unnamed reviewer' })}
              </p>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {email || t('profile.noEmail', {}, { defaultValue: 'No email on file' })}
              </p>
              <button
                type="button"
                onClick={uploadAvatar}
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.textColor('primary'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('profile.changeAvatar', {}, { defaultValue: 'Upload new avatar' })}
              </button>
            </div>
          </div>

          <div className={cm.cn(cm.grid({ cols: 2, gap: 4 }))}>
            <Field id="profile-name" label={t('form.fullName', {}, { defaultValue: 'Full name' })}>
              <input
                id="profile-name"
                data-mol-id="profile-name"
                type="text"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={cm.cn(
                  cm.w('full'),
                  cm.bgColor('surface-container-low'),
                  cm.borderWidth(0),
                  cm.borderWidth(2, 'bottom'),
                  cm.borderColor('transparent'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.textColor('on-surface'),
                  cm.textSize('base'),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('lg'),
                  cm.transition('colors'),
                )}
              />
            </Field>
            <Field
              id="profile-email"
              label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
            >
              <input
                id="profile-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className={cm.cn(
                  cm.w('full'),
                  cm.bgColor('surface-container-low'),
                  cm.borderWidth(0),
                  cm.borderWidth(2, 'bottom'),
                  cm.borderColor('transparent'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.textColor('on-surface'),
                  cm.textSize('base'),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('lg'),
                  cm.transition('colors'),
                )}
              />
            </Field>
            <Field id="profile-role" label={t('form.role', {}, { defaultValue: 'Role' })}>
              <select
                id="profile-role"
                value={prefs.role}
                onChange={(event) =>
                  persistPrefs({ ...prefs, role: event.target.value as (typeof ROLES)[number] })
                }
                className={cm.cn(
                  cm.w('full'),
                  cm.bgColor('surface-container-low'),
                  cm.borderWidth(),
                  cm.borderColor('surface-container'),
                  cm.cornerRadius('lg'),
                  cm.sp('px', 3),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).outline('none'),
                )}
              >
                {ROLES.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </Field>
            <Field id="profile-tz" label={t('form.timezone', {}, { defaultValue: 'Timezone' })}>
              <select
                id="profile-tz"
                value={prefs.timezone}
                onChange={(event) => persistPrefs({ ...prefs, timezone: event.target.value })}
                className={cm.cn(
                  cm.w('full'),
                  cm.bgColor('surface-container-low'),
                  cm.borderWidth(),
                  cm.borderColor('surface-container'),
                  cm.cornerRadius('lg'),
                  cm.sp('px', 3),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).outline('none'),
                )}
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz}>{tz}</option>
                ))}
              </select>
            </Field>
          </div>

          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('end'),
              cm.gap(3),
              cm.sp('pt', 4),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('surface-container'),
            )}
          >
            <button
              type="button"
              onClick={resetForm}
              disabled={saving}
              className={cm.cn(
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.textColor('on-surface'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wide'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
            <button
              type="button"
              onClick={saveProfile}
              disabled={saving || !user?.id}
              data-mol-id="save-profile"
              className={cm.cn(
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.textColor('white'),
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wide'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.when({ on: 'hover' }).shadow('md'),
                cm.transition('shadow'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {saving
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
            </button>
          </div>
        </article>

        <aside
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(4),
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.sp('p', 6),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('nav.notificationPreferences', {}, { defaultValue: 'Notification preferences' })}
          </h2>
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'profile.notificationsBody',
              { appName: APP_NAME },
              {
                defaultValue: 'Choose where {{appName}} should ping you when items need attention.',
              },
            )}
          </p>
          {(['email', 'push', 'slack'] as const).map((channel) => (
            <label
              key={channel}
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.gap(3),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('surface-container'),
                cm.bgColor('surface-container-low', 40),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.cursor('pointer'),
              )}
            >
              <span>
                <span
                  className={cm.cn(
                    cm.display('block'),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface'),
                    cm.textTransform('capitalize'),
                  )}
                >
                  {t(`profile.channel.${channel}`, {}, { defaultValue: channel })}
                </span>
                <span
                  className={cm.cn(
                    cm.display('block'),
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mt', 0.5),
                  )}
                >
                  {channel === 'email'
                    ? t(
                        'profile.channelDesc.email',
                        {},
                        { defaultValue: 'Daily digest at 9am in your timezone' },
                      )
                    : channel === 'push'
                      ? t(
                          'profile.channelDesc.push',
                          {},
                          { defaultValue: 'Real-time, only for urgent escalations' },
                        )
                      : t(
                          'profile.channelDesc.slack',
                          {},
                          { defaultValue: 'Direct messages from #moderation-bot' },
                        )}
                </span>
              </span>
              <input
                type="checkbox"
                checked={prefs.notify[channel]}
                onChange={(event) =>
                  persistPrefs({
                    ...prefs,
                    notify: { ...prefs.notify, [channel]: event.target.checked },
                  })
                }
                className={cm.cn(
                  cm.w(5),
                  cm.h(5),
                  cm.cornerRadius('default'),
                  cm.textColor('primary'),
                )}
              />
            </label>
          ))}
        </aside>
      </section>
    </SiftLayout>
  )
}

function Field({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  const cm = getClassMap()
  return (
    <div>
      <label
        htmlFor={id}
        className={cm.cn(
          cm.display('block'),
          cm.textSize({ px: 10 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
          cm.fontFamily('label'),
          cm.sp('mb', 2),
        )}
      >
        {label}
      </label>
      {children}
    </div>
  )
}

export default Profile
