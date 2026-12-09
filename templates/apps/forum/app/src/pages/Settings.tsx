/**
 * Settings — /settings account + notifications + display preferences.
 *
 * Backed by `GET /api/users/:id` (read) and `PATCH /api/users/:id` (write).
 * Username/name/email round-trip through the molecule user-resource update
 * handler. Notification + display toggles persist through the server-side
 * `GET/PATCH /api/preferences` channel (a per-user jsonb bag in the
 * `user_preferences` table) — NOT through the user resource's `oauthData`,
 * which the platform user CRUD never returns on reads (values stored there
 * silently vanish on reload).
 *
 * Every primary control:
 *   - reads its initial value from the freshly-loaded record,
 *   - on change, writes the change to the API,
 *   - confirms the write by checking the response payload, and
 *   - surfaces an inline status (saved / saving… / failed) so a user knows
 *     whether their change took.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'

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

function readPrefs(stored: unknown): ForumPreferences {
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
  id: string
  label: string
  description?: string
  checked: boolean
  onChange: (next: boolean) => void
  disabled?: boolean
}

function Toggle({ id, label, description, checked, onChange, disabled }: ToggleProps) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 'md' }), cm.sp('py', 3))}
    >
      <label
        htmlFor={id}
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'xs' }),
          cm.cursor('pointer'),
          cm.flexFactor(1),
        )}
      >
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
      </label>
      {/* Shared a11y Switch (role=switch + aria-checked + 40×40 touch
          hit-area) — replaces the hand-rolled toggle. The change arrives
          through the hidden native checkbox, so read e.target.checked. */}
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        aria-label={label}
        data-mol-id={id}
        onChange={(e) => onChange((e.target as HTMLInputElement).checked)}
      />
    </div>
  )
}

const SECTIONS = [
  { id: 'account', icon: 'person', labelKey: 'settings.sectionAccount', defaultLabel: 'Account' },
  {
    id: 'notifications',
    icon: 'notifications',
    labelKey: 'settings.sectionNotifications',
    defaultLabel: 'Notifications',
  },
  {
    id: 'display',
    icon: 'view_compact',
    labelKey: 'settings.sectionDisplay',
    defaultLabel: 'Display',
  },
  {
    id: 'language',
    icon: 'language',
    labelKey: 'settings.sectionLanguage',
    defaultLabel: 'Language',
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
  const { user } = useAuth<{ id?: string }>()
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
      try {
        const prefRes = await http.get<{ prefs?: Record<string, unknown> }>('/api/preferences')
        setPrefs(readPrefs(prefRes?.data?.prefs))
      } catch (_error) {
        // Intentional noop: a failed preferences read is non-fatal — defaults apply.
      }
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
        // The preferences channel merges server-side, so a partial write
        // never clobbers unrelated stored keys.
        const res = await http.patch<{ prefs?: ForumPreferences; error?: string }>(
          '/api/preferences',
          next,
        )
        if (res?.data?.error) {
          setPrefsStatus('error')
          return
        }
        setPrefsStatus('saved')
        setTimeout(() => setPrefsStatus('idle'), 1500)
      } catch (error) {
        logError('settings.savePrefs', error)
        setPrefsStatus('error')
      }
    },
    [userId],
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
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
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
      </div>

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

          {/* min-w-0 — the 1fr grid track's `min-width:auto` otherwise
              grows to the widest child's min-content (the AuthSection
              password/2FA rows), pushing the whole grid past the viewport
              at md widths (794px scrollWidth at 768px viewport). */}
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'md' }),
              cm.sp('p', 6),
              cm.minW(0),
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
                    {t('settings.account', {}, { defaultValue: 'Account' })}
                  </h2>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'settings.accountSubtitle',
                      {},
                      { defaultValue: 'Update your username, email, and display name.' },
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
                        cm.w('full'),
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
                        cm.w('full'),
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
                        cm.w('full'),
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
                    {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
                  </h2>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'settings.notificationsSubtitle',
                      {},
                      { defaultValue: 'Decide what reaches your inbox vs your push device.' },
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
                    id="pref-email-replies"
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
                    id="pref-email-mentions"
                    label={t(
                      'settings.emailMentionsLabel',
                      {},
                      { defaultValue: 'Email me on mentions' },
                    )}
                    description={t(
                      'settings.emailMentionsDesc',
                      {},
                      { defaultValue: 'When someone @-mentions you in a thread or comment.' },
                    )}
                    checked={prefs.emailMentions}
                    onChange={(v) => togglePref('emailMentions', v)}
                    disabled={prefsStatus === 'saving' || !userId}
                  />
                  <Toggle
                    id="pref-email-digest"
                    label={t('settings.emailDigestLabel', {}, { defaultValue: 'Weekly digest' })}
                    description={t(
                      'settings.emailDigestDesc',
                      {},
                      {
                        defaultValue: 'Top threads from your subscribed communities every Monday.',
                      },
                    )}
                    checked={prefs.emailDigest}
                    onChange={(v) => togglePref('emailDigest', v)}
                    disabled={prefsStatus === 'saving' || !userId}
                  />
                  <Toggle
                    id="pref-push-replies"
                    label={t('settings.pushRepliesLabel', {}, { defaultValue: 'Push for replies' })}
                    checked={prefs.pushReplies}
                    onChange={(v) => togglePref('pushReplies', v)}
                    disabled={prefsStatus === 'saving' || !userId}
                  />
                  <Toggle
                    id="pref-push-votes"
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
                    {t('settings.displayTitle', {}, { defaultValue: 'Display' })}
                  </h2>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'settings.displaySubtitle',
                      {},
                      { defaultValue: 'Choose how dense feeds feel.' },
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
                    id="pref-show-flair"
                    label={t(
                      'settings.showFlair',
                      {},
                      { defaultValue: 'Show category flair on threads' },
                    )}
                    checked={prefs.showFlair}
                    onChange={(v) => togglePref('showFlair', v)}
                    disabled={prefsStatus === 'saving' || !userId}
                  />
                  <Toggle
                    id="pref-show-thumbnails"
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
          </div>
          <section
            className={cm.cn(
              cm.sp('p', 8),
              cm.minW(0),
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
