/**
 * Settings — /settings account + notifications + display preferences.
 *
 * Backed by `GET /api/users/:id` (read) and `PATCH /api/users/:id` (write).
 * Username/name/email round-trip through the molecule user-resource update
 * handler. Notification + display toggles are persisted into the user's
 * `oauthData.feedbackPreferences` JSON bag — merged with whatever else lives
 * in `oauthData` so the OAuth tokens/state stored there by other flows are
 * preserved.
 *
 * Every primary control:
 *   - reads its initial value from the freshly-loaded user record,
 *   - on change, writes the change to the API,
 *   - confirms the write by checking the response payload, and
 *   - surfaces an inline status (saved / saving… / failed) so a user knows
 *     whether their change took.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { getClient as getHttpClient } from '@molecule/app-http'
import { error as logError } from '@molecule/app-logger'
import { useAuth, useTranslation } from '@molecule/app-react'
import { AuthSection } from '@molecule/app-settings-panel-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, Switch, ThemeToggle } from '@molecule/app-ui-react'

interface UserRecord {
  id: string
  name?: string | null
  email?: string | null
  username?: string | null
  oauthData?: Record<string, unknown> | null
}

interface ForumPreferences {
  emailReplies: boolean
  emailMentions: boolean
  emailDigest: boolean
  pushReplies: boolean
  pushVotes: boolean
  density: 'comfortable' | 'compact' | 'classic'
  showFlair: boolean
  showThumbnails: boolean
}

const DEFAULT_PREFS: ForumPreferences = {
  emailReplies: true,
  emailMentions: true,
  emailDigest: false,
  pushReplies: true,
  pushVotes: false,
  density: 'comfortable',
  showFlair: true,
  showThumbnails: true,
}

function readPrefs(user: UserRecord | null): ForumPreferences {
  const stored = (user?.oauthData as Record<string, unknown> | null | undefined)
    ?.feedbackPreferences
  if (!stored || typeof stored !== 'object') return { ...DEFAULT_PREFS }
  const obj = stored as Record<string, unknown>
  const pickBool = (key: keyof ForumPreferences, fallback: boolean): boolean =>
    typeof obj[key] === 'boolean' ? (obj[key] as boolean) : fallback
  const density =
    obj.density === 'compact' || obj.density === 'classic' ? obj.density : 'comfortable'
  return {
    emailReplies: pickBool('emailReplies', DEFAULT_PREFS.emailReplies),
    emailMentions: pickBool('emailMentions', DEFAULT_PREFS.emailMentions),
    emailDigest: pickBool('emailDigest', DEFAULT_PREFS.emailDigest),
    pushReplies: pickBool('pushReplies', DEFAULT_PREFS.pushReplies),
    pushVotes: pickBool('pushVotes', DEFAULT_PREFS.pushVotes),
    density: density as ForumPreferences['density'],
    showFlair: pickBool('showFlair', DEFAULT_PREFS.showFlair),
    showThumbnails: pickBool('showThumbnails', DEFAULT_PREFS.showThumbnails),
  }
}

interface ToggleProps {
  label: string
  description?: string
  checked: boolean
  onChange: (next: boolean) => void
  disabled?: boolean
}

function Toggle({ label, description, checked, onChange, disabled }: ToggleProps) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 'md' }), cm.sp('py', 3))}
    >
      <span className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.flexFactor(1))}>
        <span
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.textColor('on-surface'),
          )}
        >
          {label}
        </span>
        {description && (
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {description}
          </span>
        )}
      </span>
      {/* Shared accessible Switch (role=switch + aria-checked + 40×40 touch
          hit-area). The visible label text sits to the left, so the control
          gets its accessible name via aria-label. The shared Switch reports
          the new value through a real change event on its hidden checkbox —
          read it off `e.target.checked`. */}
      <Switch
        checked={checked}
        disabled={disabled}
        aria-label={label}
        onChange={(e) => onChange((e.target as HTMLInputElement).checked)}
      />
    </div>
  )
}

const SECTIONS = [
  {
    id: 'account',
    icon: 'person',
    labelKey: 'settings.sectionAccount',
    defaultLabel: 'Profile & Account',
  },
  {
    id: 'notifications',
    icon: 'notifications',
    labelKey: 'settings.sectionNotifications',
    defaultLabel: 'Notification Delivery & Digests',
  },
  {
    id: 'display',
    icon: 'view_compact',
    labelKey: 'settings.sectionDisplay',
    defaultLabel: 'Appearance & Interface',
  },
  {
    id: 'language',
    icon: 'language',
    labelKey: 'settings.sectionLanguage',
    defaultLabel: 'Language',
  },
  {
    id: 'sso',
    icon: 'key',
    labelKey: 'settings.sectionSso',
    defaultLabel: 'Enterprise SSO & Connected Accounts',
  },
  {
    id: 'danger',
    icon: 'warning',
    labelKey: 'settings.sectionDanger',
    defaultLabel: 'Danger Zone',
  },
] as const

const DENSITY_OPTIONS = [
  { id: 'comfortable', labelKey: 'settings.densityComfortable', defaultLabel: 'Comfortable' },
  { id: 'compact', labelKey: 'settings.densityCompact', defaultLabel: 'Compact' },
  { id: 'classic', labelKey: 'settings.densityClassic', defaultLabel: 'Classic' },
] as const

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user, logout } = useAuth<{ id?: string }>()
  const userId = user?.id ?? null

  const [section, setSection] = useState<(typeof SECTIONS)[number]['id']>('account')
  const [record, setRecord] = useState<UserRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  // Account form (controlled, save on click).
  const [username, setUsername] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [accountStatus, setAccountStatus] = useState<SaveStatus>('idle')
  const [accountError, setAccountError] = useState<string | null>(null)

  // Preferences (auto-save on toggle).
  const [prefs, setPrefs] = useState<ForumPreferences>(DEFAULT_PREFS)
  const [prefsStatus, setPrefsStatus] = useState<SaveStatus>('idle')

  const refresh = useCallback(async () => {
    if (!userId) return
    setLoading(true)
    setLoadError(null)
    try {
      const http = getHttpClient()
      const res = await http.get<{ props: UserRecord }>(`/api/users/${userId}`)
      const props = res?.data?.props as UserRecord | undefined
      if (!props) {
        setLoadError(t('settings.loadError', {}, { defaultValue: 'Could not load your account.' }))
        return
      }
      setRecord(props)
      setUsername(props.username ?? '')
      setName(props.name ?? '')
      setEmail(props.email ?? '')
      setPrefs(readPrefs(props))
    } catch (e) {
      setLoadError(
        e instanceof Error
          ? e.message
          : t('settings.loadError', {}, { defaultValue: 'Could not load your account.' }),
      )
    } finally {
      setLoading(false)
    }
  }, [userId, t])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const saveAccount = useCallback(async () => {
    if (!userId) return
    setAccountStatus('saving')
    setAccountError(null)
    try {
      const http = getHttpClient()
      const body: Record<string, string> = {}
      // Send each field that's non-empty / changed; the molecule user
      // resource handler validates and returns the updated row.
      if (username.trim()) body.username = username.trim()
      if (name.trim() !== (record?.name ?? '').trim()) body.name = name.trim()
      if (email.trim() !== (record?.email ?? '').trim()) body.email = email.trim()
      if (Object.keys(body).length === 0) {
        setAccountStatus('saved')
        setTimeout(() => setAccountStatus('idle'), 2000)
        return
      }
      const res = await http.patch<{ props?: UserRecord; error?: string }>(
        `/api/users/${userId}`,
        body,
      )
      const data = res?.data
      if (data?.error) {
        setAccountError(data.error)
        setAccountStatus('error')
        return
      }
      setRecord((prev) =>
        prev ? { ...prev, ...(data?.props ?? {}) } : ((data?.props as UserRecord) ?? prev),
      )
      setAccountStatus('saved')
      setTimeout(() => setAccountStatus('idle'), 2000)
    } catch (e) {
      setAccountError(
        e instanceof Error
          ? e.message
          : t('common.saveFailed', {}, { defaultValue: 'Save failed.' }),
      )
      setAccountStatus('error')
    }
  }, [userId, username, name, email, record, t])

  const savePrefs = useCallback(
    async (next: ForumPreferences) => {
      if (!userId) return
      setPrefs(next)
      setPrefsStatus('saving')
      try {
        const http = getHttpClient()
        // Merge preferences into the existing oauthData bag — never
        // clobber unrelated keys (oauth provider state, etc.).
        const currentOauthData =
          (record?.oauthData as Record<string, unknown> | null | undefined) ?? {}
        const mergedOauthData = { ...currentOauthData, feedbackPreferences: next }
        const res = await http.patch<{ props?: UserRecord; error?: string }>(
          `/api/users/${userId}`,
          { oauthData: mergedOauthData },
        )
        if (res?.data?.error) {
          setPrefsStatus('error')
          return
        }
        const props = res?.data?.props
        if (props) {
          setRecord((prev) => (prev ? { ...prev, ...props } : props))
        }
        setPrefsStatus('saved')
        setTimeout(() => setPrefsStatus('idle'), 1500)
      } catch (error) {
        logError('settings.savePrefs', error)
        setPrefsStatus('error')
      }
    },
    [userId, record],
  )

  const togglePref = (key: keyof ForumPreferences, value: ForumPreferences[typeof key]) => {
    void savePrefs({ ...prefs, [key]: value } as ForumPreferences)
  }

  const accountStatusLabel = useMemo(() => {
    switch (accountStatus) {
      case 'saving':
        return t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
      case 'saved':
        return t('common.savedPeriod', {}, { defaultValue: 'Saved.' })
      case 'error':
        return accountError ?? t('common.saveFailed', {}, { defaultValue: 'Save failed.' })
      default:
        return ''
    }
  }, [accountStatus, accountError, t])

  const prefsStatusLabel = useMemo(() => {
    switch (prefsStatus) {
      case 'saving':
        return t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
      case 'saved':
        return t('common.savedPeriod', {}, { defaultValue: 'Saved.' })
      case 'error':
        return t('common.saveFailed', {}, { defaultValue: 'Save failed.' })
      default:
        return ''
    }
  }, [prefsStatus, t])

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
      <header className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 11 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('settings.account', {}, { defaultValue: 'Account' })}
        </span>
        <h1
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('3xl'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
      </header>

      {loading && (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('settings.loading', {}, { defaultValue: 'Loading your settings…' })}
        </p>
      )}
      {loadError && (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))} role="alert">
          {loadError}
        </p>
      )}

      {!loading && !loadError && (
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gap(6),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridTemplate([{ px: 220 }, { fr: 1 }]),
          )}
        >
          <nav className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            {SECTIONS.map((s) => {
              const isActive = s.id === section
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSection(s.id)}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(4, 'left'),
                    cm.transition('colors'),
                    isActive
                      ? cm.cn(
                          cm.borderColor('primary'),
                          cm.bgColor('primary-container', 20),
                          cm.textColor('primary'),
                        )
                      : cm.cn(
                          cm.borderColor('transparent'),
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).bgColor('surface-container-low', 50),
                          cm.when({ on: 'hover' }).textColor('on-surface'),
                        ),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>{s.icon}</span>
                  {t(s.labelKey, {}, { defaultValue: s.defaultLabel })}
                </button>
              )
            })}
          </nav>

          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'md' }),
              cm.sp('p', 6),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface'),
            )}
          >
            {section === 'account' && (
              <>
                <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                  <h2
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('lg'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t('settings.profileAccountTitle', {}, { defaultValue: 'Profile & Account' })}
                  </h2>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'settings.accountSubtitle',
                      {},
                      {
                        defaultValue:
                          'Manage your identity and public contributor profile — username, email, and display name.',
                      },
                    )}
                  </p>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    void saveAccount()
                  }}
                  className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}
                >
                  <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                    <label
                      htmlFor="settings-username"
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('auth.username', {}, { defaultValue: 'Username' })}
                    </label>
                    <input
                      id="settings-username"
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      autoComplete="username"
                      placeholder={t(
                        'settings.usernamePlaceholder',
                        {},
                        { defaultValue: 'Choose a handle' },
                      )}
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.cornerRadius('lg'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 60),
                        cm.bgColor('surface'),
                        cm.textColor('on-surface'),
                        cm.when({ on: 'focus' }).outline('none'),
                        cm.when({ on: 'focus' }).ring(2),
                        cm.when({ on: 'focus' }).ringColor('primary', 30),
                      )}
                    />
                  </div>
                  <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                    <label
                      htmlFor="settings-displayName"
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('form.displayName', {}, { defaultValue: 'Display name' })}
                    </label>
                    <input
                      id="settings-displayName"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="name"
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.cornerRadius('lg'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 60),
                        cm.bgColor('surface'),
                        cm.textColor('on-surface'),
                        cm.when({ on: 'focus' }).outline('none'),
                        cm.when({ on: 'focus' }).ring(2),
                        cm.when({ on: 'focus' }).ringColor('primary', 30),
                      )}
                    />
                  </div>
                  <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                    <label
                      htmlFor="settings-email"
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                    </label>
                    <input
                      id="settings-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="email"
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.cornerRadius('lg'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 60),
                        cm.bgColor('surface'),
                        cm.textColor('on-surface'),
                        cm.when({ on: 'focus' }).outline('none'),
                        cm.when({ on: 'focus' }).ring(2),
                        cm.when({ on: 'focus' }).ringColor('primary', 30),
                      )}
                    />
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                      cm.sp('mt', 2),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        accountStatus === 'error'
                          ? cm.textColor('error')
                          : cm.textColor('on-surface-variant'),
                      )}
                      role={accountStatus === 'error' ? 'alert' : 'status'}
                      aria-live="polite"
                    >
                      {accountStatusLabel}
                    </span>
                    <button
                      type="submit"
                      disabled={accountStatus === 'saving' || !userId}
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize('sm'),
                        cm.sp('px', 5),
                        cm.sp('py', 2),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.when({ on: 'disabled' }).opacity(50),
                        cm.when({ on: 'hover' }).bgColor('primary-active'),
                        cm.transition('colors'),
                      )}
                    >
                      {t('settings.saveAccount', {}, { defaultValue: 'Save account' })}
                    </button>
                  </div>
                </form>
                {/* Password change + real TOTP two-factor enroll/disable —
                    PATCHes /users/me/password and POSTs /users/:id/verify-two-factor. */}
                <div
                  className={cm.cn(
                    cm.sp('pt', 4),
                    cm.sp('mt', 2),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('outline-variant', undefined, 30),
                  )}
                >
                  <AuthSection />
                </div>
              </>
            )}

            {section === 'notifications' && (
              <>
                <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                  <h2
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('lg'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(
                      'settings.notificationDeliveryTitle',
                      {},
                      { defaultValue: 'Notification Delivery & Digests' },
                    )}
                  </h2>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'settings.notificationsSubtitle',
                      {},
                      {
                        defaultValue:
                          'Control how the app alerts you when requests you upvoted or submitted change state.',
                      },
                    )}
                  </p>
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ direction: 'col' }),
                    cm.divider('y'),
                    cm.dividerColor('outline-variant', 30),
                  )}
                >
                  <Toggle
                    label={t(
                      'settings.emailRepliesLabel',
                      {},
                      { defaultValue: 'Email me on replies' },
                    )}
                    description={t(
                      'settings.emailRepliesDesc',
                      {},
                      { defaultValue: 'Threads you started or replied to.' },
                    )}
                    checked={prefs.emailReplies}
                    onChange={(v) => togglePref('emailReplies', v)}
                    disabled={prefsStatus === 'saving' || !userId}
                  />
                  <Toggle
                    label={t(
                      'settings.emailMentionsLabel',
                      {},
                      { defaultValue: 'Email me on mentions' },
                    )}
                    description={t(
                      'settings.emailMentionsDesc',
                      {},
                      { defaultValue: 'When someone replies to a post you follow.' },
                    )}
                    checked={prefs.emailMentions}
                    onChange={(v) => togglePref('emailMentions', v)}
                    disabled={prefsStatus === 'saving' || !userId}
                  />
                  <Toggle
                    label={t('settings.emailDigestLabel', {}, { defaultValue: 'Weekly digest' })}
                    description={t(
                      'settings.emailDigestDesc',
                      {},
                      {
                        defaultValue: 'The top-voted open requests every Monday.',
                      },
                    )}
                    checked={prefs.emailDigest}
                    onChange={(v) => togglePref('emailDigest', v)}
                    disabled={prefsStatus === 'saving' || !userId}
                  />
                  <Toggle
                    label={t('settings.pushRepliesLabel', {}, { defaultValue: 'Push for replies' })}
                    checked={prefs.pushReplies}
                    onChange={(v) => togglePref('pushReplies', v)}
                    disabled={prefsStatus === 'saving' || !userId}
                  />
                  <Toggle
                    label={t(
                      'settings.pushVotesLabel',
                      {},
                      { defaultValue: 'Push for upvote milestones' },
                    )}
                    description={t(
                      'settings.pushVotesDesc',
                      {},
                      { defaultValue: 'Threshold ping at 100, 500, 1000.' },
                    )}
                    checked={prefs.pushVotes}
                    onChange={(v) => togglePref('pushVotes', v)}
                    disabled={prefsStatus === 'saving' || !userId}
                  />
                </div>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    prefsStatus === 'error'
                      ? cm.textColor('error')
                      : cm.textColor('on-surface-variant'),
                  )}
                  role="status"
                  aria-live="polite"
                >
                  {prefsStatusLabel}
                </span>
              </>
            )}

            {section === 'display' && (
              <>
                <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                  <h2
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('lg'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(
                      'settings.appearanceInterfaceTitle',
                      {},
                      { defaultValue: 'Appearance & Interface' },
                    )}
                  </h2>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'settings.displaySubtitle',
                      {},
                      { defaultValue: 'Customize theme contrast and how dense feeds feel.' },
                    )}
                  </p>
                </div>
                <div
                  className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}
                >
                  {DENSITY_OPTIONS.map((option) => {
                    const isActive = option.id === prefs.density
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => togglePref('density', option.id)}
                        disabled={prefsStatus === 'saving' || !userId}
                        aria-pressed={isActive}
                        data-testid={`density-${option.id}`}
                        className={cm.cn(
                          cm.fontWeight('semibold'),
                          cm.textSize('sm'),
                          cm.sp('px', 4),
                          cm.sp('py', 2),
                          cm.cornerRadius('full'),
                          cm.borderWidth(),
                          cm.transition('colors'),
                          isActive
                            ? cm.cn(
                                cm.borderColor('primary'),
                                cm.bgColor('primary-container', 30),
                                cm.textColor('primary'),
                              )
                            : cm.cn(
                                cm.borderColor('outline-variant', undefined, 40),
                                cm.textColor('on-surface-variant'),
                                cm.when({ on: 'hover' }).bgColor('surface-container-low', 50),
                              ),
                        )}
                      >
                        {t(option.labelKey, {}, { defaultValue: option.defaultLabel })}
                      </button>
                    )
                  })}
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ direction: 'col' }),
                    cm.divider('y'),
                    cm.dividerColor('outline-variant', 30),
                  )}
                >
                  <Toggle
                    label={t(
                      'settings.showFlair',
                      {},
                      { defaultValue: 'Show board chips on posts' },
                    )}
                    checked={prefs.showFlair}
                    onChange={(v) => togglePref('showFlair', v)}
                    disabled={prefsStatus === 'saving' || !userId}
                  />
                  <Toggle
                    label={t(
                      'settings.showThumbnails',
                      {},
                      { defaultValue: 'Show link/image thumbnails' },
                    )}
                    checked={prefs.showThumbnails}
                    onChange={(v) => togglePref('showThumbnails', v)}
                    disabled={prefsStatus === 'saving' || !userId}
                  />
                </div>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    prefsStatus === 'error'
                      ? cm.textColor('error')
                      : cm.textColor('on-surface-variant'),
                  )}
                  role="status"
                  aria-live="polite"
                >
                  {prefsStatusLabel}
                </span>
              </>
            )}

            {section === 'language' && (
              <>
                <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                  <h2
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('lg'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t('footer.language', {}, { defaultValue: 'Language' })}
                  </h2>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'common.chooseTheLanguage',
                      {},
                      { defaultValue: 'Choose the language used throughout the app.' },
                    )}
                  </p>
                </div>
                <LanguagePicker />
              </>
            )}

            {section === 'sso' && (
              <>
                <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                  <h2
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('lg'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {t(
                      'settings.ssoTitle',
                      {},
                      { defaultValue: 'Enterprise SSO & Connected Accounts' },
                    )}
                  </h2>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'settings.ssoSubtitle',
                      {},
                      {
                        defaultValue:
                          'Manage single-sign-on credentials and integrated development workflows.',
                      },
                    )}
                  </p>
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ direction: 'col' }),
                    cm.divider('y'),
                    cm.dividerColor('outline-variant', 30),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                      cm.sp('py', 3),
                    )}
                  >
                    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('medium'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {t('settings.ssoSaml', {}, { defaultValue: 'SAML single sign-on' })}
                      </span>
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        {t(
                          'settings.ssoSamlDesc',
                          {},
                          {
                            defaultValue:
                              'Workspace members sign in through your identity provider when SSO is enabled on the plan.',
                          },
                        )}
                      </span>
                    </div>
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.cornerRadius('full'),
                        cm.borderWidth(),
                        cm.whiteSpace('nowrap'),
                      )}
                      style={{ borderColor: 'var(--color-outline-variant)' }}
                    >
                      {t('settings.ssoSamlState', {}, { defaultValue: 'Password sign-in' })}
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                      cm.sp('py', 3),
                    )}
                  >
                    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('medium'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {t(
                          'settings.ssoIntegrations',
                          {},
                          { defaultValue: 'Connected integrations' },
                        )}
                      </span>
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        {t(
                          'settings.ssoIntegrationsDesc',
                          {},
                          {
                            defaultValue:
                              'Trackers, chat, and warehouse connections are managed per workspace by your administrators.',
                          },
                        )}
                      </span>
                    </div>
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.cornerRadius('full'),
                        cm.borderWidth(),
                        cm.whiteSpace('nowrap'),
                      )}
                      style={{ borderColor: 'var(--color-outline-variant)' }}
                    >
                      {t('settings.ssoIntegrationsState', {}, { defaultValue: 'Admin-managed' })}
                    </span>
                  </div>
                </div>
              </>
            )}

            {section === 'danger' && (
              <>
                <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                  <h2
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('lg'),
                      cm.textColor('error'),
                    )}
                  >
                    {t('settings.dangerTitle', {}, { defaultValue: 'Danger Zone' })}
                  </h2>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'settings.dangerSubtitle',
                      {},
                      {
                        defaultValue:
                          'Destructive session actions. Handle with care — these apply immediately.',
                      },
                    )}
                  </p>
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                    cm.sp('p', 4),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                  )}
                  style={{ borderColor: 'var(--color-error)' }}
                >
                  <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {t('settings.dangerSignOut', {}, { defaultValue: 'Sign out of this device' })}
                    </span>
                    <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(
                        'settings.dangerSignOutDesc',
                        {},
                        {
                          defaultValue:
                            'Clears your session immediately and returns you to the public portal.',
                        },
                      )}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-mol-id="settings-sign-out"
                    onClick={() => {
                      void logout().then(() => navigate('/boards'))
                    }}
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.cornerRadius('full'),
                      cm.borderWidth(),
                      cm.whiteSpace('nowrap'),
                      cm.when({ on: 'hover' }).bgColor('error-container', 40),
                      cm.transition('colors'),
                    )}
                    style={{ borderColor: 'var(--color-error)', color: 'var(--color-error)' }}
                  >
                    {t('settings.dangerSignOutCta', {}, { defaultValue: 'Sign out' })}
                  </button>
                </div>
              </>
            )}
          </div>
          <section
            className={cm.cn(
              cm.sp('p', 8),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('xl'),
              cm.when({ from: 'md' }).columnSpan(2),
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
        </div>
      )}
    </div>
  )
}

export default Settings
