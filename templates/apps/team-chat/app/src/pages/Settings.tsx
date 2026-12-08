import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import {
  useAuth,
  useForm,
  useHttpClient,
  useStorageValue,
  useTheme,
  useTranslation,
} from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, Switch } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { ChatShell } from '../components/ChatShell.js'

interface AuthUser {
  id?: string
  email?: string
  name?: string
  bio?: string
}

interface NotificationPrefs {
  desktop: boolean
  email: boolean
  sound: boolean
  mention: boolean
}

const NOTIF_PREFS_KEY = 'team-chat:notification-prefs'

const DEFAULT_PREFS: NotificationPrefs = {
  desktop: true,
  email: false,
  sound: true,
  mention: true,
}

function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user, logout } = useAuth<AuthUser>()
  const { themeName, setTheme } = useTheme()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { value: prefs, setValue: setPrefs } = useStorageValue<NotificationPrefs>(NOTIF_PREFS_KEY, {
    defaultValue: DEFAULT_PREFS,
  })

  const [displayName, setDisplayName, fillDisplayName] = useForm({
    defaultValues: { value: user?.name ?? '' },
  }).asState('value')
  const [email, setEmail, fillEmail] = useForm({
    defaultValues: { value: user?.email ?? '' },
  }).asState('value')
  const [bio, setBio, fillBio] = useForm({ defaultValues: { value: user?.bio ?? '' } }).asState(
    'value',
  )
  const [savingProfile, setSavingProfile] = useState(false)
  const [savedNotice, setSavedNotice] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)

  // Re-hydrate the local form when user info finally streams in (auth init is async).
  useEffect(() => {
    if (user?.name && !displayName) fillDisplayName(user.name)
    if (user?.email && !email) fillEmail(user.email)
    if (user?.bio && !bio) fillBio(user.bio)
  }, [
    user?.name,
    user?.email,
    user?.bio,
    displayName,
    email,
    bio,
    fillDisplayName,
    fillEmail,
    fillBio,
  ])

  const userName =
    user?.name || user?.email || t('common.unknown', {}, { defaultValue: 'Unknown user' })
  const userInitial = (user?.name || user?.email || 'U').charAt(0).toUpperCase()

  const flashSaved = (msg: string) => {
    setSavedNotice(msg)
    window.setTimeout(() => setSavedNotice(null), 4000)
  }

  const handleSaveProfile = async () => {
    if (!user?.id) return
    setSavingProfile(true)
    setSaveError(null)
    try {
      await http.patch(`/api/users/${user.id}`, {
        name: displayName,
        email,
      })
      flashSaved(t('common.profileSavedPeriod', {}, { defaultValue: 'Profile saved.' }))
    } catch (_error) {
      // profile save failed — show the error banner to the user
      setSaveError(t('settings.saveError', {}, { defaultValue: 'Failed to save profile.' }))
    } finally {
      setSavingProfile(false)
    }
  }

  const handleLogout = async (e: React.MouseEvent) => {
    e.preventDefault()
    try {
      await logout()
    } finally {
      navigate('/login')
    }
  }

  const desktopNotifs = prefs?.desktop ?? DEFAULT_PREFS.desktop
  const emailNotifs = prefs?.email ?? DEFAULT_PREFS.email
  const soundAlerts = prefs?.sound ?? DEFAULT_PREFS.sound
  const mentionNotifs = prefs?.mention ?? DEFAULT_PREFS.mention

  return (
    <ChatShell
      className={cm.cn(cm.bgColor('surface'), cm.textColor('on-surface'))}
      contentClassName={cm.bgColor('surface')}
    >
      <header
        className={cm.cn(
          cm.h(16),
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.w('full'),
          cm.bgColor('background'),
          cm.when({ dark: true }).bgColor('slate-950'),
          cm.when({ dark: true }).textColor('slate-100'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.spaceBetween(8, 'horizontal'))}>
          <span
            className={cm.cn(cm.textSize('lg'), cm.fontWeight('black'), cm.fontFamily('headline'))}
          >
            {t('header.appName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
          </span>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.spaceBetween(3, 'horizontal'))}>
          <div
            className={cm.cn(
              cm.w(8),
              cm.h(8),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.roundedFull,
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
            )}
            aria-label={userName}
          >
            {userInitial}
          </div>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('slate-700'),
              cm.when({ dark: true }).textColor('slate-300'),
              cm.textTruncate,
              cm.maxW({ px: 160 }),
            )}
          >
            {userName}
          </span>
        </div>
      </header>

      {savedNotice && (
        <div
          data-mol-id="settings-saved-notice"
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.bgColor('emerald-50'),
            cm.textSize('sm'),
            cm.textColor('emerald-900'),
            cm.when({ dark: true }).bgColor('emerald-950', 40),
            cm.when({ dark: true }).textColor('emerald-100'),
          )}
        >
          {savedNotice}
        </div>
      )}
      {saveError && (
        <div
          data-mol-id="settings-save-error"
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.bgColor('rose-50'),
            cm.textSize('sm'),
            cm.textColor('rose-900'),
            cm.when({ dark: true }).bgColor('rose-950', 40),
            cm.when({ dark: true }).textColor('rose-100'),
          )}
          role="alert"
        >
          {saveError}
        </div>
      )}

      <div className={cm.cn(cm.maxW('4xl'), cm.mxAuto, cm.sp('py', 8), cm.sp('px', 6))}>
        <h2
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.sp('mb', 6),
            cm.textSize({ rem: 1.375 }),
            cm.fontFamily('headline'),
            cm.textColor('on-surface'),
          )}
        >
          {t('settings.title', {}, { defaultValue: 'Settings' })}
        </h2>

        <div className={cm.stack(6)}>
          <section
            data-mol-id="settings-section-profile"
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('xl'),
              'shadow-ambient',
              cm.sp('p', 6),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.spaceBetween(4, 'horizontal'),
                cm.sp('mb', 6),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('on-primary-container'))}
                data-icon="person"
              >
                person
              </span>
              <h3
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.fontWeight('bold'),
                  cm.textSize('lg'),
                  cm.textColor('primary'),
                )}
              >
                {t('nav.profile', {}, { defaultValue: 'Profile' })}
              </h3>
            </div>
            <div
              className={cm.cn(
                cm.grid({ gap: 'lg' }),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(12),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col', align: 'center' }),
                  cm.when({ from: 'md' }).columnSpan(3),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w(32),
                    cm.h(32),
                    cm.roundedFull,
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.textSize('4xl'),
                    cm.fontWeight('bold'),
                    cm.shadow('md'),
                  )}
                  aria-label={userName}
                >
                  {userInitial}
                </div>
              </div>
              <div className={cm.cn(cm.stack(6), cm.when({ from: 'md' }).columnSpan(9))}>
                <div className={cm.grid({ cols: 2, gap: 'lg' })}>
                  <div className={cm.stack(2)}>
                    <label
                      htmlFor="settings-display-name"
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.display('block'),
                        cm.textColor('on-surface-variant'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                      )}
                    >
                      {t('settings.labels.displayName', {}, { defaultValue: 'Display Name' })}
                    </label>
                    <input
                      id="settings-display-name"
                      data-mol-id="settings-display-name"
                      className={cm.cn(
                        cm.w('full'),
                        cm.textSize('sm'),
                        cm.bgColor('surface-container-low'),
                        cm.borderStyle('none'),
                        cm.cornerRadius('lg'),
                        cm.sp('p', { rem: 0.9 }),
                        cm.textColor('on-surface'),
                        'input-focus',
                      )}
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                  </div>
                  <div className={cm.stack(2)}>
                    <label
                      htmlFor="settings-email"
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.display('block'),
                        cm.textColor('on-surface-variant'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                      )}
                    >
                      {t('settings.labels.emailAddress', {}, { defaultValue: 'Email Address' })}
                    </label>
                    <input
                      id="settings-email"
                      data-mol-id="settings-email"
                      className={cm.cn(
                        cm.w('full'),
                        cm.textSize('sm'),
                        cm.bgColor('surface-container-low'),
                        cm.borderStyle('none'),
                        cm.cornerRadius('lg'),
                        cm.sp('p', { rem: 0.9 }),
                        cm.textColor('on-surface'),
                        'input-focus',
                      )}
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>
                <div className={cm.stack(2)}>
                  <label
                    htmlFor="settings-bio"
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.display('block'),
                      cm.textColor('on-surface-variant'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                    )}
                  >
                    {t('settings.labels.bio', {}, { defaultValue: 'Status / Bio' })}
                  </label>
                  <textarea
                    id="settings-bio"
                    data-mol-id="settings-bio"
                    className={cm.cn(
                      cm.w('full'),
                      cm.textSize('sm'),
                      cm.bgColor('surface-container-low'),
                      cm.borderStyle('none'),
                      cm.cornerRadius('lg'),
                      cm.sp('p', { rem: 0.9 }),
                      cm.textColor('on-surface'),
                      'input-focus',
                      cm.resize('none'),
                    )}
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                  />
                </div>
              </div>
            </div>
            <div className={cm.cn(cm.flex({ justify: 'end' }), cm.sp('mt', 6))}>
              <button
                type="button"
                data-mol-id="settings-save-profile"
                onClick={handleSaveProfile}
                disabled={savingProfile || !user?.id}
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 2),
                  cm.fontWeight('medium'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('lg'),
                  cm.when({ on: 'disabled' }).opacity(50),
                  cm.when({ on: 'disabled' }).cursor('not-allowed'),
                  cm.when({ on: 'hover' }).bgColor('primary', 90),
                  cm.transition('colors'),
                )}
              >
                {savingProfile
                  ? t('common.saving', {}, { defaultValue: 'Saving...' })
                  : t('settings.saveProfile', {}, { defaultValue: 'Save Profile' })}
              </button>
            </div>
          </section>

          <section
            data-mol-id="settings-section-notifications"
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('xl'),
              'shadow-ambient',
              cm.sp('p', 6),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.spaceBetween(4, 'horizontal'),
                cm.sp('mb', 6),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('on-primary-container'))}
                data-icon="notifications_active"
              >
                notifications_active
              </span>
              <h3
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.fontWeight('bold'),
                  cm.textSize('lg'),
                  cm.textColor('primary'),
                )}
              >
                {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
              </h3>
            </div>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.columnGap(8),
                cm.rowGap(6),
              )}
            >
              {(
                [
                  {
                    key: 'desktop',
                    value: desktopNotifs,
                    defaultTitle: 'Desktop notifications',
                    defaultDesc: 'Get native OS alerts for messages',
                  },
                  {
                    key: 'email',
                    value: emailNotifs,
                    defaultTitle: 'Email notifications',
                    defaultDesc: 'Daily digest of unread threads',
                  },
                  {
                    key: 'sound',
                    value: soundAlerts,
                    defaultTitle: 'Sound alerts',
                    defaultDesc: 'Play a chime for new activity',
                  },
                  {
                    key: 'mention',
                    value: mentionNotifs,
                    defaultTitle: '@mention notifications',
                    defaultDesc: 'Only alert when mentioned by name',
                  },
                ] as const
              ).map((row) => (
                <div
                  key={row.key}
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                  )}
                >
                  <div>
                    <h4
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {t(
                        `settings.notifications.${row.key}Title`,
                        {},
                        { defaultValue: row.defaultTitle },
                      )}
                    </h4>
                    <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(
                        `settings.notifications.${row.key}Description`,
                        {},
                        { defaultValue: row.defaultDesc },
                      )}
                    </p>
                  </div>
                  <Switch
                    checked={row.value}
                    onChange={(e) => {
                      const checked = (e.target as HTMLInputElement).checked
                      void setPrefs({ ...(prefs ?? DEFAULT_PREFS), [row.key]: checked })
                    }}
                    data-mol-id={`settings-toggle-${row.key}`}
                    aria-label={t(
                      `settings.notifications.${row.key}Title`,
                      {},
                      { defaultValue: row.defaultTitle },
                    )}
                  />
                </div>
              ))}
            </div>
          </section>

          <section
            data-mol-id="settings-section-appearance"
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('xl'),
              'shadow-ambient',
              cm.sp('p', 6),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.spaceBetween(4, 'horizontal'),
                cm.sp('mb', 6),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('on-primary-container'))}
                data-icon="palette"
              >
                palette
              </span>
              <h3
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.fontWeight('bold'),
                  cm.textSize('lg'),
                  cm.textColor('primary'),
                )}
              >
                {t('settings.sections.appearance', {}, { defaultValue: 'Appearance' })}
              </h3>
            </div>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.gap(8),
              )}
            >
              <div className={cm.stack(4)}>
                <label
                  className={cm.cn(
                    cm.display('block'),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                  )}
                >
                  {t('settings.appearance.themeSelector', {}, { defaultValue: 'Theme Selector' })}
                </label>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.sp('p', 1),
                    cm.bgColor('surface-container-low'),
                    cm.cornerRadius('lg'),
                  )}
                >
                  {(['light', 'dark'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      data-mol-id={`settings-theme-${mode}`}
                      onClick={() => setTheme(mode)}
                      className={cm.cn(
                        cm.flexFactor(1),
                        cm.sp('py', 2.5),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.cornerRadius('md'),
                        cm.transition('colors'),
                        themeName === mode
                          ? cm.cn(cm.textColor('primary'), cm.bgColor('white'), cm.shadow('sm'))
                          : cm.cn(
                              cm.textColor('on-surface-variant'),
                              cm.when({ on: 'hover' }).textColor('on-surface'),
                            ),
                      )}
                    >
                      {t(
                        `settings.appearance.theme${mode === 'light' ? 'Light' : 'Dark'}`,
                        {},
                        {
                          defaultValue: mode === 'light' ? 'Light' : 'Dark',
                        },
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section
            data-mol-id="settings-section-language"
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('xl'),
              'shadow-ambient',
              cm.sp('p', 6),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.spaceBetween(4, 'horizontal'),
                cm.sp('mb', 6),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('on-primary-container'))}
                data-icon="language"
              >
                language
              </span>
              <h3
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.fontWeight('bold'),
                  cm.textSize('lg'),
                  cm.textColor('primary'),
                )}
              >
                {t('footer.language', {}, { defaultValue: 'Language' })}
              </h3>
            </div>
            <p
              className={cm.cn(
                cm.textSize('sm'),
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
            data-mol-id="settings-section-security"
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('xl'),
              'shadow-ambient',
              cm.sp('p', 6),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center' }),
                cm.spaceBetween(4, 'horizontal'),
                cm.sp('mb', 6),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('on-primary-container'))}
                data-icon="lock"
              >
                lock
              </span>
              <h3
                className={cm.cn(
                  cm.fontFamily('headline'),
                  cm.fontWeight('bold'),
                  cm.textSize('lg'),
                  cm.textColor('primary'),
                )}
              >
                {t('settings.sections.accountSecurity', {}, { defaultValue: 'Account Security' })}
              </h3>
            </div>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.flexWrap('wrap'),
                cm.gap(4),
                cm.alignItems('center'),
              )}
            >
              <Link
                data-mol-id="settings-forgot-password"
                to="/forgot-password"
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 20),
                  cm.cornerRadius('lg'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  cm.transition('colors'),
                )}
              >
                {t('settings.changePassword', {}, { defaultValue: 'Reset password by email' })}
              </Link>
              <button
                type="button"
                data-mol-id="settings-logout"
                onClick={handleLogout}
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-error'),
                  cm.bgColor('error'),
                  cm.cornerRadius('lg'),
                  cm.shadow('md'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.when({ on: 'active' }).scale(95),
                  cm.transition('all'),
                )}
              >
                {t('settings.logOut', {}, { defaultValue: 'Log out' })}
              </button>
            </div>
          </section>
        </div>
      </div>

      <footer
        className={cm.cn(
          cm.sp('mt', 8),
          cm.sp('p', 6),
          cm.bgColor('surface-container-low'),
          cm.textAlign('center'),
        )}
      >
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.spaceBetween(2, 'horizontal'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            pulse_alert
          </span>
          <span
            className={cm.cn(
              cm.fontFamily('headline'),
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.letterSpacing('widest'),
              cm.textTransform('uppercase'),
            )}
          >
            {t(
              'settings.footer.pulseDesktop',
              { appName: APP_NAME },
              { defaultValue: '{{appName}} Desktop' },
            )}
          </span>
        </div>
      </footer>
    </ChatShell>
  )
}

export default Settings
export { Settings, Settings as SettingsPage }
