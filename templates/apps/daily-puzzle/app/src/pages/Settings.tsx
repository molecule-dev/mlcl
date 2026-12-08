import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'

interface UserShape {
  id: string
  name?: string
  email?: string
  username?: string
}

const PREFERENCES = [
  {
    key: 'haptics',
    title: 'Haptic feedback',
    body: 'A tiny pulse when a guess is accepted.',
    glyph: 'vibration',
    defaultEnabled: true,
  },
  {
    key: 'tileSounds',
    title: 'Tile sounds',
    body: 'A soft flip sound when tiles reveal.',
    glyph: 'graphic_eq',
    defaultEnabled: true,
  },
  {
    key: 'notifications',
    title: 'Email digests',
    body: 'Weekly recap of your streak and stats.',
    glyph: 'mail',
    defaultEnabled: false,
  },
  {
    key: 'showInLeaderboard',
    title: 'Public leaderboard',
    body: 'Appear on the public stats leaderboard.',
    glyph: 'leaderboard',
    defaultEnabled: true,
  },
] as const

const PREFS_KEY = 'lexlet:prefs:v1'

function loadPrefs(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (raw) return JSON.parse(raw) as Record<string, boolean>
  } catch (_error) {
    // Corrupted or unreadable localStorage entry; fall back to defaults
  }
  return Object.fromEntries(PREFERENCES.map((p) => [p.key, p.defaultEnabled]))
}

function savePrefs(prefs: Record<string, boolean>) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
  } catch (_error) {
    // localStorage may be unavailable (private mode, quota exceeded); prefs will not persist
  }
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user, logout } = useAuth<UserShape>()
  const http = useHttpClient()

  const [prefs, setPrefs] = useState<Record<string, boolean>>(() => loadPrefs())
  const [editing, setEditing] = useState(false)
  const [name, setName, fillName] = useForm({ defaultValues: { value: '' } }).asState('value')
  const [username, setUsername, fillUsername] = useForm({ defaultValues: { value: '' } }).asState(
    'value',
  )
  const [email, setEmail, fillEmail] = useForm({ defaultValues: { value: '' } }).asState('value')
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileMsg, setProfileMsg] = useState<string | null>(null)
  const [profileMsgError, setProfileMsgError] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!user) return
    fillName(user.name ?? '')
    fillUsername(user.username ?? '')
    fillEmail(user.email ?? '')
  }, [fillEmail, fillName, fillUsername, user])

  useEffect(() => {
    savePrefs(prefs)
  }, [prefs])

  const memberLabel = useMemo(() => {
    return user?.email
      ? `@${user.username ?? user.email.split('@')[0]}`
      : t('settings.guest', {}, { defaultValue: 'Guest' })
  }, [user, t])

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault()
    if (!user?.id) return
    setSavingProfile(true)
    setProfileMsg(null)
    setProfileMsgError(false)
    try {
      // Backend rejects an empty username/email; only send fields the user has set.
      const payload: Record<string, string> = {}
      if (name.trim()) payload.name = name.trim()
      if (username.trim()) payload.username = username.trim()
      if (email.trim()) payload.email = email.trim()
      if (Object.keys(payload).length === 0) {
        setProfileMsg(t('common.savedPeriod', {}, { defaultValue: 'Saved.' }))
        setEditing(false)
        return
      }
      await http.patch(`/api/users/${user.id}`, payload)
      setProfileMsg(t('common.savedPeriod', {}, { defaultValue: 'Saved.' }))
      setEditing(false)
    } catch (_error) {
      // Save failed; the message renders below in the error color.
      setProfileMsgError(true)
      setProfileMsg(
        t('common.couldNotSaveProfile', {}, { defaultValue: 'Could not save profile.' }),
      )
    } finally {
      setSavingProfile(false)
    }
  }

  async function handleDeleteAccount() {
    if (!user?.id) return
    setDeleting(true)
    try {
      await http.delete(`/api/users/${user.id}`)
      await logout().catch(() => undefined)
      navigate('/')
    } catch (_error) {
      // Delete failed; reset loading/confirm state so user can retry
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  return (
    <div className={cm.cn(cm.stack(8), cm.sp('py', 8))} data-testid="settings">
      <header>
        <span
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontWeight('black'),
            cm.textColor('primary'),
          )}
        >
          {t('settings.account', {}, { defaultValue: 'Account' })}
        </span>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mt', 1),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.sp('mt', 2),
            cm.maxW('lg'),
          )}
        >
          {t(
            'settings.subhead',
            {},
            { defaultValue: 'Tune your profile, sound, and how you appear on the leaderboard.' },
          )}
        </p>
      </header>

      <section
        className={cm.cn(
          cm.cornerRadius('3xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
          cm.overflow('hidden'),
        )}
      >
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.h(32),
            cm.gradientDirection('r'),
            cm.gradientFrom('primary'),
            cm.gradientVia('tertiary'),
            cm.gradientTo('amber-500'),
          )}
        >
          <span
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', -10),
              cm.offset('bottom', -10),
              cm.w(40),
              cm.h(40),
              cm.cornerRadius('full'),
              cm.bgColor('white', 20),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
        </div>
        <div className={cm.cn(cm.sp('p', 6), cm.sp('mt', -12), cm.position('relative'))}>
          <div
            className={cm.cn(
              cm.flex({ align: 'end', justify: 'between' }),
              cm.flexWrap('wrap'),
              cm.gap(4),
            )}
          >
            <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
              <div
                className={cm.cn(
                  cm.w(24),
                  cm.h(24),
                  cm.cornerRadius('3xl'),
                  cm.ring(4),
                  cm.ringColor('surface-container-lowest'),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('tertiary'),
                  cm.textColor('white'),
                  cm.fontWeight('extrabold'),
                  cm.textSize('3xl'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.shadow('lg'),
                )}
                aria-hidden="true"
              >
                {(name || user?.email || 'S').slice(0, 1).toUpperCase()}
              </div>
              <div>
                <p
                  className={cm.cn(
                    cm.fontWeight('extrabold'),
                    cm.textSize('xl'),
                    cm.letterSpacing('tight'),
                  )}
                  data-testid="profile-name"
                >
                  {name ||
                    t(
                      'settings.unnamed',
                      { appName: APP_NAME },
                      { defaultValue: '{{appName}} player' },
                    )}
                </p>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {memberLabel}
                </p>
                {user?.email ? (
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 1),
                    )}
                  >
                    {user.email}
                  </p>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEditing((v) => !v)}
              data-testid="edit-profile"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('xl'),
                cm.bgColor('primary'),
                cm.textColor('white'),
                cm.textSize('xs'),
                cm.fontWeight('extrabold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.shadow('md'),
                cm.shadowColor('primary', 20),
              )}
            >
              {editing
                ? t('common.cancel', {}, { defaultValue: 'Cancel' })
                : t('nav.editProfile', {}, { defaultValue: 'Edit profile' })}
            </button>
          </div>

          {editing ? (
            <form
              onSubmit={handleSaveProfile}
              data-testid="profile-form"
              className={cm.cn(
                cm.stack(3),
                cm.sp('mt', 6),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-low'),
                cm.sp('p', 4),
              )}
            >
              <label className={cm.cn(cm.display('block'))}>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.fontWeight('black'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('form.name', {}, { defaultValue: 'Name' })}
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  data-testid="profile-name-input"
                  className={cm.cn(
                    cm.sp('mt', 1),
                    cm.w('full'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 40),
                  )}
                />
              </label>
              <label className={cm.cn(cm.display('block'))}>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.fontWeight('black'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('auth.username', {}, { defaultValue: 'Username' })}
                </span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  data-testid="profile-username-input"
                  className={cm.cn(
                    cm.sp('mt', 1),
                    cm.w('full'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 40),
                  )}
                />
              </label>
              <label className={cm.cn(cm.display('block'))}>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.fontWeight('black'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('settings.email', {}, { defaultValue: 'Email' })}
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  data-testid="profile-email-input"
                  className={cm.cn(
                    cm.sp('mt', 1),
                    cm.w('full'),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 40),
                  )}
                />
              </label>
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'end', gap: 2 }))}>
                <button
                  type="submit"
                  disabled={savingProfile || !user?.id}
                  data-testid="profile-save"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.cornerRadius('xl'),
                    cm.bgColor('primary'),
                    cm.textColor('white'),
                    cm.textSize('xs'),
                    cm.fontWeight('extrabold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                >
                  {savingProfile
                    ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                    : t('common.saveProfile', {}, { defaultValue: 'Save profile' })}
                </button>
              </div>
            </form>
          ) : null}

          {profileMsg ? (
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('mt', 3),
                profileMsgError ? cm.textColor('error') : cm.textColor('success'),
              )}
              data-testid="profile-message"
              role="status"
            >
              {profileMsg}
            </p>
          ) : null}
        </div>
      </section>

      <section
        className={cm.cn(
          cm.cornerRadius('3xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
          cm.sp('p', 6),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mb', 4),
          )}
        >
          {t('nav.preferences', {}, { defaultValue: 'Preferences' })}
        </h2>
        <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 30))}>
          {PREFERENCES.map((pref) => {
            const enabled = prefs[pref.key] ?? false
            return (
              <li
                key={pref.key}
                className={cm.cn(cm.sp('py', 4), cm.flex({ align: 'center', gap: 4 }))}
              >
                <span
                  className={cm.cn(
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('xl'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.bgColor('primary-container', 40),
                    cm.textColor('primary'),
                  )}
                  aria-hidden="true"
                >
                  <span className="material-symbols-outlined">{pref.glyph}</span>
                </span>
                <div className={cm.flex1}>
                  <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'))}>
                    {t(`settings.preferences.${pref.key}.title`, {}, { defaultValue: pref.title })}
                  </p>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {t(`settings.preferences.${pref.key}.body`, {}, { defaultValue: pref.body })}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPrefs((p) => ({ ...p, [pref.key]: !p[pref.key] }))}
                  aria-pressed={enabled}
                  aria-label={t(
                    `settings.preferences.${pref.key}.title`,
                    {},
                    { defaultValue: pref.title },
                  )}
                  data-testid={`pref-${pref.key}`}
                  className={cm.cn(
                    cm.position('relative'),
                    cm.w(12),
                    cm.h(7),
                    cm.cornerRadius('full'),
                    cm.transition('colors'),
                    enabled ? cm.bgColor('primary') : cm.bgColor('surface-container-high'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 1),
                      cm.w(5),
                      cm.h(5),
                      cm.cornerRadius('full'),
                      cm.bgColor('white'),
                      cm.shadow(),
                      cm.transition('all'),
                      enabled ? cm.offset('left', 6) : cm.offset('left', 1),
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
          cm.cornerRadius('3xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
          cm.sp('p', 6),
        )}
      >
        <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 2))}>
          {t('settings.language.title', {}, { defaultValue: 'Language' })}
        </h2>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mb', 4), cm.textColor('on-surface-variant'))}>
          {t(
            'common.chooseTheLanguage',
            {},
            { defaultValue: 'Choose the language used throughout the app.' },
          )}
        </p>
        <LanguagePicker />
      </section>

      <section
        className={cm.cn(cm.sp('p', 8), cm.bgColor('surface-container-low'), cm.cornerRadius('xl'))}
      >
        <div className={cm.sp('mb', 6)}>
          <h3
            className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.textColor('on-surface'))}
          >
            {t('nav.appearance', {}, { defaultValue: 'Appearance' })}
          </h3>
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'common.toggleLightDark',
              {},
              { defaultValue: 'Toggle between light and dark mode.' },
            )}
          </p>
        </div>
        <ThemeToggle />
      </section>
      <section
        className={cm.cn(
          cm.cornerRadius('3xl'),
          cm.bgColor('rose-50'),
          cm.when({ dark: true }).bgColor('rose-500', 10),
          cm.borderWidth(),
          cm.borderColor('rose-200'),
          cm.when({ dark: true }).borderColor('rose-500', undefined, 30),
          cm.sp('p', 6),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('rose-700'),
            cm.when({ dark: true }).textColor('rose-300'),
            cm.sp('mb', 1),
          )}
        >
          {t('nav.dangerZone', {}, { defaultValue: 'Danger zone' })}
        </h2>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.textColor('rose-700', 80),
            cm.when({ dark: true }).textColor('rose-200', 80),
            cm.sp('mb', 4),
          )}
        >
          {t(
            'settings.danger.body',
            { appName: APP_NAME },
            {
              defaultValue: 'Permanently remove your {{appName}} account and all puzzle history.',
            },
          )}
        </p>
        {confirmDelete ? (
          <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
            <button
              type="button"
              onClick={handleDeleteAccount}
              disabled={deleting || !user?.id}
              data-testid="confirm-delete"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('xl'),
                cm.bgColor('rose-600'),
                cm.textColor('white'),
                cm.textSize('xs'),
                cm.fontWeight('extrabold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {deleting
                ? t('common.deletingEllipsis', {}, { defaultValue: 'Deleting…' })
                : t('settings.danger.confirm', {}, { defaultValue: 'Yes, delete forever' })}
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              data-testid="cancel-delete"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.textColor('on-surface-variant'),
                cm.textSize('xs'),
                cm.fontWeight('extrabold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            data-testid="delete-account"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('xl'),
              cm.bgColor('rose-600'),
              cm.textColor('white'),
              cm.textSize('xs'),
              cm.fontWeight('extrabold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t('settings.deleteAccount', {}, { defaultValue: 'Delete account' })}
          </button>
        )}
      </section>
    </div>
  )
}

export default Settings
