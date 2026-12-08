/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { error as logError } from '@molecule/app-logger'
import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import SettingsAppearanceSection from '../components/SettingsAppearanceSection.js'
import SettingsDangerZone from '../components/SettingsDangerZone.js'
import SettingsNotificationsSection from '../components/SettingsNotificationsSection.js'
import SettingsPageHeader from '../components/SettingsPageHeader.js'
import SettingsProfileSection from '../components/SettingsProfileSection.js'
import SettingsSecuritySection from '../components/SettingsSecuritySection.js'
import SettingsTeamSection from '../components/SettingsTeamSection.js'
import SettingsTopBar from '../components/SettingsTopBar.js'
import SideNavBar from '../components/SideNavBar.js'
import { applyThemeAttribute } from '../lib/theme.js'

interface MeResponse {
  id: string
  email: string | null
  name: string | null
  profile?: {
    jobTitle?: string | null
    timezone?: string | null
  }
  notification_preferences?: {
    statusEmail?: boolean
    watchAreaEmail?: boolean
    confirmationsEmail?: boolean
    commentEmail?: boolean
    weeklyDigest?: boolean
    digestFrequency?: string
  }
  preferences?: {
    theme?: 'light' | 'dark' | 'system'
    language?: string
    compactMode?: boolean
  }
}

interface WatchAreaRow {
  id: string
  name: string
  radius: number
  derived_address: string
}

function Settings() {
  const navigate = useNavigate()
  const cm = getClassMap()
  const { user, logout } = useAuth()
  const http = useHttpClient()
  const userData = user as Record<string, unknown> | null
  const { t } = useTranslation()

  const [email, setEmail, fillEmail] = useForm({
    defaultValues: { email: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('email')
  const [name, setName, fillName] = useForm({
    defaultValues: { name: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('name')
  const [jobTitle, setJobTitle, fillJobTitle] = useForm({
    defaultValues: { jobTitle: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('jobTitle')
  const [timezone, setTimezone, fillTimezone] = useForm({
    defaultValues: {
      timezone: t(
        'settings.defaultTimezone',
        {},
        { defaultValue: '(GMT-08:00) Pacific Time (US & Canada)' },
      ),
    },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('timezone')
  const [statusEmail, setStatusEmail, fillStatusEmail] = useForm({
    defaultValues: { statusEmail: true },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('statusEmail')
  const [watchAreaEmail, setWatchAreaEmail, fillWatchAreaEmail] = useForm({
    defaultValues: { watchAreaEmail: true },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('watchAreaEmail')
  const [confirmationsEmail, setConfirmationsEmail, fillConfirmationsEmail] = useForm({
    defaultValues: { confirmationsEmail: false },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('confirmationsEmail')
  const [commentEmail, setCommentEmail, fillCommentEmail] = useForm({
    defaultValues: { commentEmail: true },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('commentEmail')
  const [weeklyDigest, setWeeklyDigest, fillWeeklyDigest] = useForm({
    defaultValues: { weeklyDigest: true },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('weeklyDigest')
  const [digestFrequency, setDigestFrequency, fillDigestFrequency] = useForm({
    defaultValues: {
      digestFrequency: t('settings.defaultDigestFrequency', {}, { defaultValue: 'Every hour' }),
    },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('digestFrequency')
  const [theme, setThemeState, fillThemeState] = useForm({
    defaultValues: { theme: 'light' as 'light' | 'dark' | 'system' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('theme')
  const [language, setLanguage, fillLanguage] = useForm({
    defaultValues: {
      language: t('settings.defaultLanguage', {}, { defaultValue: 'English (US)' }),
    },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('language')
  const [compactMode, setCompactMode, fillCompactMode] = useForm({
    defaultValues: { compactMode: false },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('compactMode')
  const [saving, setSaving] = useState(false)
  const [deactivating, setDeactivating] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)
  const [savingNotifications, setSavingNotifications] = useState(false)
  const [savingAppearance, setSavingAppearance] = useState(false)
  const [zones, setZones] = useState<WatchAreaRow[]>([])
  const [zonesReady, setZonesReady] = useState(false)

  // Geofence presets summary (design: Geofence & Spatial Watch Presets) — a
  // read-only mirror of the caller's watch areas, managed on /watch-areas.
  useEffect(() => {
    setZonesReady(false)

    let cancelled = false
    async function loadZones() {
      try {
        const res = await http.get('/api/watch-areas')
        const raw: WatchAreaRow[] = Array.isArray(res)
          ? (res as WatchAreaRow[])
          : Array.isArray((res as { data?: unknown })?.data)
            ? (res as { data: WatchAreaRow[] }).data
            : []
        if (!cancelled) {
          setZones(raw)
          setZonesReady(true)
        }
      } catch (_error) {
        // Summary is a nice-to-have — settings save flows don't depend on it.
      }
    }
    void loadZones()
    return () => {
      cancelled = true
    }
  }, [http])

  // Theme picks immediately apply to <html data-theme>; persistence happens
  // when the user clicks Save. This preserves the design contract: the
  // page reflects the new theme the moment you click it, even before the
  // PUT round-trips.
  function setTheme(next: 'light' | 'dark' | 'system') {
    setThemeState(next)
    applyThemeAttribute(next)
  }

  // Hydrate from /api/users/me on mount so saved preferences round-trip
  // through reload. Falls back to the auth context for the basic email/name.
  useEffect(() => {
    let cancelled = false
    async function load() {
      if (userData) {
        fillEmail((userData.email as string) || '')
        fillName((userData.name as string) || '')
      }
      try {
        const res = await http.get<MeResponse>('/api/users/me')
        if (cancelled) return
        const me = (res as unknown as { data?: MeResponse })?.data ?? (res as unknown as MeResponse)
        if (!me) return
        if (me.email) fillEmail(me.email)
        if (me.name !== null && me.name !== undefined) fillName(me.name)
        if (me.profile?.jobTitle != null) fillJobTitle(me.profile.jobTitle)
        if (me.profile?.timezone != null) fillTimezone(me.profile.timezone)
        const np = me.notification_preferences ?? {}
        if (typeof np.statusEmail === 'boolean') fillStatusEmail(np.statusEmail)
        if (typeof np.watchAreaEmail === 'boolean') fillWatchAreaEmail(np.watchAreaEmail)
        if (typeof np.confirmationsEmail === 'boolean')
          fillConfirmationsEmail(np.confirmationsEmail)
        if (typeof np.commentEmail === 'boolean') fillCommentEmail(np.commentEmail)
        if (typeof np.weeklyDigest === 'boolean') fillWeeklyDigest(np.weeklyDigest)
        if (np.digestFrequency) fillDigestFrequency(np.digestFrequency)
        const pr = me.preferences ?? {}
        if (pr.theme) {
          fillThemeState(pr.theme)
          applyThemeAttribute(pr.theme)
        }
        if (pr.language) fillLanguage(pr.language)
        if (typeof pr.compactMode === 'boolean') fillCompactMode(pr.compactMode)
        // Hydration failure is safe to ignore — form fields stay at their defaults
      } catch (_error) {
        // intentional noop — UI defaults remain; user can still edit and save
      }
    }
    load()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    user,
    http,
    fillEmail,
    fillName,
    fillJobTitle,
    fillTimezone,
    fillStatusEmail,
    fillWatchAreaEmail,
    fillConfirmationsEmail,
    fillCommentEmail,
    fillWeeklyDigest,
    fillDigestFrequency,
    fillThemeState,
    fillLanguage,
    fillCompactMode,
  ]) // userData is derived from user — re-running on user change is sufficient

  async function handleProfileSave() {
    setSaving(true)
    setMessage(null)
    try {
      await http.put('/api/users/me', { name, jobTitle, timezone })
      // Email lives on the canonical user record, not the /me preferences
      // surface — persist it through the molecule user resource's
      // PATCH /api/users/:id (auth-self) endpoint.
      const userId = userData?.id as string | undefined
      if (userId && email) {
        await http.patch(`/api/users/${userId}`, { email })
      }
      setMessage({
        type: 'success',
        text: t(
          'settings.profileSaveSuccess',
          {},
          { defaultValue: 'Profile updated successfully.' },
        ),
      })
    } catch (error) {
      logError('settings.handleProfileSave', error)
      setMessage({
        type: 'error',
        text: t('settings.profileSaveError', {}, { defaultValue: 'Failed to update profile.' }),
      })
    } finally {
      setSaving(false)
    }
  }

  async function handleDeactivate() {
    setDeactivating(true)
    try {
      await http.put('/api/users/me/deactivate', {})
      await logout()
      void navigate('/login')
    } catch (error) {
      logError('settings.handleDeactivate', error)
      setMessage({
        type: 'error',
        text: t('settings.deactivateError', {}, { defaultValue: 'Failed to deactivate account.' }),
      })
      setDeactivating(false)
    }
  }

  async function handleNotificationsSave() {
    setSavingNotifications(true)
    setMessage(null)
    try {
      await http.put('/api/users/me/notification-preferences', {
        statusEmail,
        watchAreaEmail,
        confirmationsEmail,
        commentEmail,
        weeklyDigest,
        digestFrequency,
      })
      setMessage({
        type: 'success',
        text: t(
          'settings.notificationsSaveSuccess',
          {},
          { defaultValue: 'Notification preferences updated successfully.' },
        ),
      })
    } catch (error) {
      logError('settings.handleNotificationsSave', error)
      setMessage({
        type: 'error',
        text: t(
          'settings.notificationsSaveError',
          {},
          { defaultValue: 'Failed to update notification preferences.' },
        ),
      })
    } finally {
      setSavingNotifications(false)
    }
  }

  async function handleAppearanceSave() {
    setSavingAppearance(true)
    setMessage(null)
    try {
      await http.put('/api/users/me/preferences', { theme, language, compactMode })
      setMessage({
        type: 'success',
        text: t(
          'settings.appearanceSaveSuccess',
          {},
          { defaultValue: 'Appearance settings updated successfully.' },
        ),
      })
    } catch (error) {
      logError('settings.handleAppearanceSave', error)
      setMessage({
        type: 'error',
        text: t(
          'settings.appearanceSaveError',
          {},
          { defaultValue: 'Failed to update appearance settings.' },
        ),
      })
    } finally {
      setSavingAppearance(false)
    }
  }

  return (
    <div className={cm.cn(cm.surface, cm.when({ part: 'selection' }).bgColor('primary-fixed'))}>
      {/* Shell Layout — column on mobile (top bar stacks above content),
          sidebar row from md up. */}
      <div
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.when({ from: 'md' }).flexDirection('row'),
          cm.minH('screen'),
        )}
      >
        <SideNavBar>
          {/* Main Content Area */}
          <main className={cm.cn(cm.flex1, cm.minH('screen'), cm.bgColor('surface'))}>
            {/* TopAppBar */}
            <SettingsTopBar />
            <div
              className={cm.cn(
                cm.mxAuto,
                cm.sp('px', 8),
                cm.sp('py', 12),
                cm.maxW('4xl'),
                cm.stack(10),
              )}
            >
              <SettingsPageHeader />
              {message && (
                <div
                  data-mol-id="settings-message"
                  data-mol-message-type={message.type}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.cornerRadius('lg'),
                    message.type === 'success'
                      ? cm.cn(
                          cm.bgColor('tertiary-container'),
                          cm.textColor('on-tertiary-container'),
                        )
                      : cm.cn(cm.bgColor('error-container'), cm.textColor('on-error-container')),
                    cm.flex({ justify: 'between', align: 'center' }),
                  )}
                >
                  {message.text}
                  <button
                    onClick={() => setMessage(null)}
                    className={cm.cn(
                      cm.sp('ml', 4),
                      cm.textSize('xs'),
                      cm.textDecoration('underline'),
                      cm.opacity(80),
                      cm.when({ on: 'hover' }).opacity(100),
                    )}
                  >
                    {t('common.dismiss', {}, { defaultValue: 'Dismiss' })}
                  </button>
                </div>
              )}
              {/* 1. Profile Settings */}
              <SettingsProfileSection
                name={name}
                setName={setName}
                email={email}
                setEmail={setEmail}
                jobTitle={jobTitle}
                setJobTitle={setJobTitle}
                timezone={timezone}
                setTimezone={setTimezone}
                saving={saving}
                onSave={handleProfileSave}
              />
              {/* 2. Notification Preferences */}
              <SettingsNotificationsSection
                statusEmail={statusEmail}
                setStatusEmail={setStatusEmail}
                watchAreaEmail={watchAreaEmail}
                setWatchAreaEmail={setWatchAreaEmail}
                confirmationsEmail={confirmationsEmail}
                setConfirmationsEmail={setConfirmationsEmail}
                commentEmail={commentEmail}
                setCommentEmail={setCommentEmail}
                weeklyDigest={weeklyDigest}
                setWeeklyDigest={setWeeklyDigest}
                digestFrequency={digestFrequency}
                setDigestFrequency={setDigestFrequency}
                saving={savingNotifications}
                onSave={handleNotificationsSave}
              />
              {/* 3. Appearance */}
              <SettingsAppearanceSection
                theme={theme}
                setTheme={setTheme}
                language={language}
                setLanguage={setLanguage}
                compactMode={compactMode}
                setCompactMode={setCompactMode}
                saving={savingAppearance}
                onSave={handleAppearanceSave}
              />
              {/* 3b. Geofence & Spatial Watch Presets (design) — read-only
                mirror of the caller's watch areas; editing lives on
                /watch-areas so the geofence CRUD has one home. */}
              <section
                data-mol-id="settings-geofence-presets"
                className={cm.cn(
                  cm.stack(3),
                  cm.sp('p', 8),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('xl'),
                  cm.shadow('sm'),
                )}
              >
                <h3
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t(
                    'settings.geofenceTitle',
                    {},
                    { defaultValue: 'Geofence & Spatial Watch Presets' },
                  )}
                </h3>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'settings.geofenceBody',
                    {},
                    {
                      defaultValue:
                        'Named circles on the city grid that scope your dispatch telemetry. Create or edit them from the Watch Areas screen.',
                    },
                  )}
                </p>
                {zonesReady && zones.length === 0 ? (
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t('settings.geofenceEmpty', {}, { defaultValue: 'No geofence presets yet.' })}{' '}
                    <Link
                      data-mol-id="settings-geofence-link"
                      className={cm.cn(cm.textColor('primary'), cm.textDecoration('underline'))}
                      to="/watch-areas"
                    >
                      {t('settings.geofenceCta', {}, { defaultValue: 'Create a watch area' })}
                    </Link>
                  </p>
                ) : (
                  <ul className={cm.stack(2)}>
                    {zones.map((zone) => (
                      <li
                        key={zone.id}
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'between', gap: 3 }),
                          cm.sp('p', 3),
                          cm.cornerRadius('lg'),
                          cm.borderWidth(),
                          cm.borderColor('outline-variant', undefined, 40),
                          cm.bgColor('surface-container-low'),
                        )}
                      >
                        <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                          {zone.name}
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.textColor('on-surface-variant'),
                            cm.textTruncate,
                          )}
                        >
                          {zone.derived_address}
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.flexShrink(0),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t(
                            'settings.geofenceRadius',
                            { radius: zone.radius },
                            { defaultValue: '{{radius}} blocks' },
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              {/* 3c. Civic Transparency & Privacy Safeguards (design) — the
                public-record statements and the legal links. */}
              <section
                data-mol-id="settings-transparency"
                className={cm.cn(
                  cm.stack(3),
                  cm.sp('p', 8),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('xl'),
                  cm.shadow('sm'),
                )}
              >
                <h3
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t(
                    'settings.transparencyTitle',
                    {},
                    { defaultValue: 'Civic Transparency & Privacy Safeguards' },
                  )}
                </h3>
                <ul className={cm.stack(2)}>
                  {(
                    [
                      [
                        'settings.transparencyItem1',
                        'Public docket:',
                        ' your reports are part of the open municipal ledger; your identity is never shown on it.',
                      ],
                      [
                        'settings.transparencyItem2',
                        'PII redaction:',
                        ' phone numbers, emails, and precise home addresses are stripped from public exports.',
                      ],
                      [
                        'settings.transparencyItem3',
                        'No data sale:',
                        ' 311 telemetry is never sold, licensed to brokers, or used for ad targeting.',
                      ],
                    ] as const
                  ).map(([key, bold, rest]) => (
                    <li
                      key={key}
                      className={cm.cn(
                        cm.flex({ align: 'start', gap: 2 }),
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.sp('mt', 0.5),
                          cm.flexShrink(0),
                          cm.textSize({ px: 16 }),
                          cm.textColor('primary'),
                        )}
                        aria-hidden
                      >
                        verified_user
                      </span>
                      <span>
                        <strong className={cm.textColor('on-surface')}>
                          {t(`${key}.bold`, {}, { defaultValue: bold })}
                        </strong>
                        {t(key, {}, { defaultValue: rest })}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className={cm.flex({ gap: 3, wrap: 'wrap' })}>
                  <Link
                    data-mol-id="settings-privacy-link"
                    to="/privacy"
                    className={cnLegalLink(cm)}
                  >
                    {t(
                      'settings.privacyLink',
                      {},
                      { defaultValue: 'Privacy & Public Records Policy' },
                    )}
                  </Link>
                  <Link data-mol-id="settings-terms-link" to="/terms" className={cnLegalLink(cm)}>
                    {t('settings.termsLink', {}, { defaultValue: 'Terms of Service' })}
                  </Link>
                </div>
              </section>
              <SettingsSecuritySection />
              <SettingsTeamSection />
              {/* Danger Zone */}
              <SettingsDangerZone onDeactivate={handleDeactivate} deactivating={deactivating} />
            </div>
          </main>
        </SideNavBar>
      </div>
    </div>
  )
}

export default Settings
export { Settings, Settings as SettingsPage }

/** Legal link chip in the transparency section. */
const cnLegalLink = (cm: ReturnType<typeof getClassMap>): string =>
  cm.cn(
    cm.sp('px', 4),
    cm.sp('py', 2),
    cm.textSize('sm'),
    cm.fontWeight('medium'),
    cm.cornerRadius('lg'),
    cm.borderWidth(),
    cm.borderColor('outline-variant'),
    cm.textColor('on-surface'),
    cm.transition('colors'),
    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
  )
