/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton, LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import AdminShell from '../components/AdminShell.js'
import SettingsBottomActionBar from '../components/SettingsBottomActionBar.js'
import SettingsPageHeader from '../components/SettingsPageHeader.js'
import SettingsProfileCard from '../components/SettingsProfileCard.js'
import SettingsTopAppBar from '../components/SettingsTopAppBar.js'

interface PropertyHubProfile {
  phone?: string
  bio?: string
  notifyEmail?: boolean
  notifySms?: boolean
  notifyNewLeads?: boolean
  notifyShowings?: boolean
}

interface UserRow {
  id?: string
  name?: string
  email?: string
  oauthData?: { propertyhub?: PropertyHubProfile } & Record<string, unknown>
}

function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<UserRow>()
  const http = useHttpClient()
  const navigate = useNavigate()

  const initialProfile = user?.oauthData?.propertyhub ?? {}
  const [firstName, setFirstName, fillFirstName] = useForm({
    defaultValues: { firstName: user?.name?.split(' ')[0] ?? '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('firstName')
  const [lastName, setLastName, fillLastName] = useForm({
    defaultValues: { lastName: user?.name?.split(' ').slice(1).join(' ') ?? '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('lastName')
  const [email, setEmail, fillEmail] = useForm({
    defaultValues: { email: user?.email ?? '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('email')
  const [phone, setPhone, fillPhone] = useForm({
    defaultValues: { phone: initialProfile.phone ?? '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('phone')
  const [bio, setBio, fillBio] = useForm({
    defaultValues: { bio: initialProfile.bio ?? '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('bio')

  // Last values the server confirmed — "Discard" reverts to these.
  const [loadedSettings, setLoadedSettings] = useState<PropertyHubProfile>(initialProfile)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [notifyEmail, setNotifyEmail, fillNotifyEmail] = useForm({
    defaultValues: { value: initialProfile.notifyEmail ?? true },
    resetKey: JSON.stringify([user?.id]),
  }).asState('value')
  const [notifySms, setNotifySms, fillNotifySms] = useForm({
    defaultValues: { value: initialProfile.notifySms ?? false },
    resetKey: JSON.stringify([user?.id]),
  }).asState('value')
  const [notifyNewLeads, setNotifyNewLeads, fillNotifyNewLeads] = useForm({
    defaultValues: { value: initialProfile.notifyNewLeads ?? true },
    resetKey: JSON.stringify([user?.id]),
  }).asState('value')
  const [notifyShowings, setNotifyShowings, fillNotifyShowings] = useForm({
    defaultValues: { value: initialProfile.notifyShowings ?? true },
    resetKey: JSON.stringify([user?.id]),
  }).asState('value')

  // Re-fetch the canonical user row + the server-side settings slice on
  // mount so the form reflects any server-side changes made since login
  // (defends against stale auth cache after an out-of-band update).
  useEffect(() => {
    if (!user?.id) return
    let cancelled = false
    http
      .get<UserRow | { props: UserRow }>(`/api/users/${user.id}`)
      .then((res) => {
        if (cancelled) return
        // The User resource wraps responses as { props: {...} }. The HTTP
        // client itself wraps as { data }. Walk both layers.
        const raw = res.data
        const body = raw && typeof raw === 'object' && 'props' in raw ? raw.props : raw
        if (!body || typeof body !== 'object') return
        fillFirstName(body.name?.split(' ')[0] ?? '')
        fillLastName(body.name?.split(' ').slice(1).join(' ') ?? '')
        fillEmail(body.email ?? '')
      })
      .catch((error: unknown) => {
        // Best-effort freshness refresh — the form already rendered from the
        // auth cache, so a failed re-fetch just means possibly-stale values.
        logError('settings.refreshUser', error)
      })
    // The phone/bio/preferences slice lives in the app-owned /api/settings
    // channel (server-merged into the app_settings table) — the platform
    // User resource never returns (or accepts) these fields on reads.
    http
      .get<{ data?: PropertyHubProfile } | PropertyHubProfile>('/api/settings')
      .then((res) => {
        if (cancelled) return
        const raw = res.data as PropertyHubProfile | { data?: PropertyHubProfile } | undefined
        const ph =
          raw && typeof raw === 'object' && 'data' in raw && raw.data
            ? (raw as { data: PropertyHubProfile }).data
            : (raw as PropertyHubProfile | undefined)
        if (!ph || typeof ph !== 'object') return
        setLoadedSettings(ph)
        if (ph.phone !== undefined) fillPhone(ph.phone)
        if (ph.bio !== undefined) fillBio(ph.bio)
        if (ph.notifyEmail !== undefined) fillNotifyEmail(ph.notifyEmail)
        if (ph.notifySms !== undefined) fillNotifySms(ph.notifySms)
        if (ph.notifyNewLeads !== undefined) fillNotifyNewLeads(ph.notifyNewLeads)
        if (ph.notifyShowings !== undefined) fillNotifyShowings(ph.notifyShowings)
      })
      .catch((error: unknown) => {
        // First-save users have no row yet; 401/500 surface here only on a
        // genuinely broken channel, and defaults keep the form usable.
        logError('settings.refreshSettings', error)
      })
    return () => {
      cancelled = true
    }
  }, [
    fillNotifyEmail,
    fillNotifyNewLeads,
    fillNotifyShowings,
    fillNotifySms,
    http,
    user?.id,
    fillFirstName,
    fillLastName,
    fillEmail,
    fillPhone,
    fillBio,
  ])

  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileSuccess, setProfileSuccess] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [passwordSuccess, setPasswordSuccess] = useState('')

  async function handleProfileSave() {
    setSavingProfile(true)
    setProfileSuccess('')
    setProfileError('')
    if (!user?.id) {
      setProfileError(t('settings.notSignedIn', {}, { defaultValue: 'You are not signed in.' }))
      setSavingProfile(false)
      return
    }
    try {
      // Name + email ride the platform User resource. Phone, bio, and
      // notification preferences go through the app-owned /api/settings
      // channel — the User resource drops `oauthData` on writes, so the
      // profile slice must be merged server-side into app_settings.
      await http.patch(`/api/users/${user.id}`, {
        name: `${firstName} ${lastName}`.trim(),
        email,
      })
      await http.patch('/api/settings', {
        phone,
        bio,
        notifyEmail,
        notifySms,
        notifyNewLeads,
        notifyShowings,
      })
      void track({ name: 'settings.profile_updated', properties: { user_id: user.id } })
      setProfileSuccess(
        t('settings.profileUpdateSuccess', {}, { defaultValue: 'Profile updated successfully.' }),
      )
    } catch (error) {
      logError('settings.profileSave', error)
      setProfileError(
        t('settings.profileUpdateError', {}, { defaultValue: 'Failed to update profile.' }),
      )
    } finally {
      setSavingProfile(false)
    }
  }

  function handleDiscard() {
    setFirstName(user?.name?.split(' ')[0] ?? '')
    setLastName(user?.name?.split(' ').slice(1).join(' ') ?? '')
    setEmail(user?.email ?? '')
    setPhone(loadedSettings.phone ?? '')
    setBio(loadedSettings.bio ?? '')
    setNotifyEmail(loadedSettings.notifyEmail ?? true)
    setNotifySms(loadedSettings.notifySms ?? false)
    setNotifyNewLeads(loadedSettings.notifyNewLeads ?? true)
    setNotifyShowings(loadedSettings.notifyShowings ?? true)
    setProfileSuccess('')
    setProfileError('')
  }

  async function handlePasswordChange() {
    if (newPassword !== confirmPassword) {
      setPasswordError(
        t('settings.passwordMismatchError', {}, { defaultValue: 'New passwords do not match.' }),
      )
      return
    }
    if (!user?.id) {
      setPasswordError(t('settings.notSignedIn', {}, { defaultValue: 'You are not signed in.' }))
      return
    }
    setSavingPassword(true)
    setPasswordSuccess('')
    setPasswordError('')
    try {
      await http.patch(`/api/users/${user.id}/password`, {
        currentPassword,
        newPassword,
      })
      setPasswordSuccess(
        t('settings.passwordChangeSuccess', {}, { defaultValue: 'Password changed successfully.' }),
      )
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (error) {
      logError('settings.passwordChange', error)
      setPasswordError(
        t('settings.changePasswordModal.error', {}, { defaultValue: 'Failed to change password.' }),
      )
    } finally {
      setSavingPassword(false)
    }
  }

  async function handleDeleteAccount() {
    if (!user?.id) {
      alert(t('settings.notSignedIn', {}, { defaultValue: 'You are not signed in.' }))
      return
    }
    try {
      await http.delete(`/api/users/${user.id}`)
      navigate('/login')
    } catch (error) {
      logError('settings.deleteAccount', error)
      alert(t('settings.failedToDeleteAccount', {}, { defaultValue: 'Failed to delete account.' }))
    }
  }

  return (
    <AdminShell className={cm.cn(cm.surface, cm.fontFamily('body'), cm.textColor('on-surface'))}>
      {/* Page top bar — desktop search/notifications chrome (fixed overlay) */}
      <SettingsTopAppBar />
      {/* Main Content Area */}
      <div
        className={cm.cn(
          cm.sp('px', 4),
          cm.when({ from: 'md' }).sp('px', 12),
          cm.sp('pt', 20),
          cm.when({ from: 'md' }).sp('pt', 32),
          cm.sp('pb', 24),
          cm.minH('screen'),
        )}
      >
        <div className={cm.cn(cm.mxAuto, cm.maxW('5xl'))}>
          <SettingsPageHeader />
          <div className={cm.grid({ cols: 12, gap: 'xl' })}>
            {/* Profile Section */}
            <section
              className={cm.cn(
                cm.stack(8),
                cm.columnSpan(12),
                cm.when({ from: 'lg' }).columnSpan(8),
              )}
            >
              <SettingsProfileCard
                firstName={firstName}
                onFirstNameChange={setFirstName}
                lastName={lastName}
                onLastNameChange={setLastName}
                email={email}
                onEmailChange={setEmail}
                phone={phone}
                onPhoneChange={setPhone}
                bio={bio}
                onBioChange={setBio}
              />
              {/* Password Section */}
              <div
                className={cm.cn(
                  cm.sp('p', 10),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('xl'),
                )}
              >
                <h3
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'md' }),
                    cm.fontWeight('bold'),
                    cm.textSize('2xl'),
                    cm.sp('mb', 6),
                    cm.fontFamily('headline'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textColor('primary-container'))}>
                    lock
                  </span>

                  {t('settings.securityTitle', {}, { defaultValue: 'Security & Password' })}
                </h3>
                <div
                  className={cm.cn(
                    cm.grid({ gap: 'lg' }),
                    cm.gridColumns(1),
                    cm.when({ from: 'md' }).gridColumns(2),
                  )}
                >
                  <div className={cm.cn(cm.columnSpan(2))}>
                    <label
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.sp('mb', 2),
                        cm.sp('ml', 4),
                        cm.display('block'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        cm.textColor('outline'),
                      )}
                    >
                      {t(
                        'settings.changePasswordModal.currentPassword',
                        {},
                        { defaultValue: 'Current Password' },
                      )}
                    </label>
                    <input
                      className={cm.cn(
                        cm.sp('px', 6),
                        cm.sp('py', 4),
                        cm.w('full'),
                        cm.bgColor('surface-container-lowest'),
                        'ghost-border',
                        cm.cornerRadius('xl'),
                        cm.when({ on: 'focus' }).ring(2),
                        cm.when({ on: 'focus' }).ringColor('surface-tint'),
                        cm.when({ on: 'focus' }).outline('none'),
                        cm.transition('all'),
                      )}
                      placeholder={t(
                        'common.passwordPlaceholder',
                        {},
                        { defaultValue: '••••••••••••' },
                      )}
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                    />
                  </div>
                  <div>
                    <label
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.sp('mb', 2),
                        cm.sp('ml', 4),
                        cm.display('block'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        cm.textColor('outline'),
                      )}
                    >
                      {t(
                        'settings.changePasswordModal.newPassword',
                        {},
                        { defaultValue: 'New Password' },
                      )}
                    </label>
                    <input
                      className={cm.cn(
                        cm.sp('px', 6),
                        cm.sp('py', 4),
                        cm.w('full'),
                        cm.bgColor('surface-container-lowest'),
                        'ghost-border',
                        cm.cornerRadius('xl'),
                        cm.when({ on: 'focus' }).ring(2),
                        cm.when({ on: 'focus' }).ringColor('surface-tint'),
                        cm.when({ on: 'focus' }).outline('none'),
                        cm.transition('all'),
                      )}
                      placeholder={t(
                        'common.passwordPlaceholder',
                        {},
                        { defaultValue: '••••••••••••' },
                      )}
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>
                  <div>
                    <label
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.sp('mb', 2),
                        cm.sp('ml', 4),
                        cm.display('block'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        cm.textColor('outline'),
                      )}
                    >
                      {t(
                        'settings.confirmPasswordLabel',
                        {},
                        { defaultValue: 'Confirm New Password' },
                      )}
                    </label>
                    <input
                      className={cm.cn(
                        cm.sp('px', 6),
                        cm.sp('py', 4),
                        cm.w('full'),
                        cm.bgColor('surface-container-lowest'),
                        'ghost-border',
                        cm.cornerRadius('xl'),
                        cm.when({ on: 'focus' }).ring(2),
                        cm.when({ on: 'focus' }).ringColor('surface-tint'),
                        cm.when({ on: 'focus' }).outline('none'),
                        cm.transition('all'),
                      )}
                      placeholder={t(
                        'common.passwordPlaceholder',
                        {},
                        { defaultValue: '••••••••••••' },
                      )}
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                  </div>
                </div>
                {passwordError && (
                  <p
                    role="alert"
                    className={cm.cn(cm.sp('mt', 4), cm.textSize('sm'), cm.textColor('error'))}
                  >
                    {passwordError}
                  </p>
                )}
                {passwordSuccess && (
                  <p
                    role="status"
                    className={cm.cn(cm.sp('mt', 4), cm.textSize('sm'), cm.textColor('success'))}
                  >
                    {passwordSuccess}
                  </p>
                )}
                <div className={cm.sp('mt', 8)}>
                  <button
                    className={cm.cn(
                      cm.sp('px', 8),
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                      cm.roundedFull,
                      cm.bgColor('surface-container-highest'),
                      cm.textColor('primary'),
                      cm.when({ on: 'hover' }).bgColor('surface-variant'),
                      cm.transition('colors'),
                    )}
                    onClick={handlePasswordChange}
                    disabled={savingPassword}
                  >
                    {savingPassword
                      ? t('common.updatingEllipsis', {}, { defaultValue: 'Updating…' })
                      : t('settings.updatePasswordButton', {}, { defaultValue: 'Update Password' })}
                  </button>
                </div>
              </div>
            </section>
            {/* Sidebar Content */}
            <aside
              className={cm.cn(
                cm.stack(8),
                cm.columnSpan(12),
                cm.when({ from: 'lg' }).columnSpan(4),
              )}
            >
              {/* Language Preference */}
              <section
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('xl'),
                )}
              >
                <h3
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('xl'),
                    cm.sp('mb', 2),
                    cm.fontFamily('headline'),
                  )}
                >
                  {t('footer.language', {}, { defaultValue: 'Language' })}
                </h3>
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
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('xl'),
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
              {/* Notification Preferences */}
              <div
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('xl'),
                )}
              >
                <h3
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('xl'),
                    cm.sp('mb', 4),
                    cm.fontFamily('headline'),
                  )}
                >
                  {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
                </h3>
                <div className={cm.stack(6)}>
                  <div className={cm.flex({ align: 'center', justify: 'between' })}>
                    <div>
                      <p className={cm.cn(cm.fontWeight('semibold'), cm.textSize('sm'))}>
                        {t(
                          'settings.emailNotificationsLabel',
                          {},
                          { defaultValue: 'Email Notifications' },
                        )}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {t(
                          'settings.emailNotificationsDescription',
                          {},
                          { defaultValue: 'Daily digest & activity' },
                        )}
                      </p>
                    </div>
                    <label
                      className={cm.cn(
                        cm.cursorPointer,
                        cm.position('relative'),
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                      )}
                    >
                      <input
                        checked={notifyEmail}
                        onChange={(e) => setNotifyEmail(e.target.checked)}
                        className={cm.cn(cm.srOnly, 'peer')}
                        type="checkbox"
                        aria-label={t(
                          'settings.emailNotificationsLabel',
                          {},
                          { defaultValue: 'Email Notifications' },
                        )}
                      />
                      <div
                        className={cm.cn(
                          cm.h(6),
                          cm.roundedFull,
                          cm.w(11),
                          cm.bgColor('outline-variant'),
                          cm.when({ peer: 'focus' }).outline('none'),
                          'peer',
                          cm.when({ peer: 'checked', part: 'after' }).translateX('full'),
                          cm.when({ peer: 'checked', part: 'after' }).borderColor('white'),
                          cm.when({ part: 'after' }).content(''),
                          cm.when({ part: 'after' }).position('absolute'),
                          cm.when({ part: 'after' }).offset('top', { px: 2 }),
                          cm.when({ part: 'after' }).offset('left', { px: 2 }),
                          cm.when({ part: 'after' }).bgColor('white'),
                          cm.when({ part: 'after' }).borderColor('gray-300'),
                          cm.when({ part: 'after' }).borderWidth(),
                          cm.when({ part: 'after' }).cornerRadius('full'),
                          cm.when({ part: 'after' }).h(5),
                          cm.when({ part: 'after' }).w(5),
                          cm.when({ part: 'after' }).transition('all'),
                          cm.when({ peer: 'checked' }).bgColor('primary-container'),
                        )}
                      ></div>
                    </label>
                  </div>
                  <div className={cm.flex({ align: 'center', justify: 'between' })}>
                    <div>
                      <p className={cm.cn(cm.fontWeight('semibold'), cm.textSize('sm'))}>
                        {t('settings.smsAlertsLabel', {}, { defaultValue: 'SMS Alerts' })}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {t(
                          'settings.smsAlertsDescription',
                          {},
                          { defaultValue: 'Critical platform updates' },
                        )}
                      </p>
                    </div>
                    <label
                      className={cm.cn(
                        cm.cursorPointer,
                        cm.position('relative'),
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                      )}
                    >
                      <input
                        checked={notifySms}
                        onChange={(e) => setNotifySms(e.target.checked)}
                        className={cm.cn(cm.srOnly, 'peer')}
                        type="checkbox"
                        aria-label={t(
                          'settings.smsAlertsLabel',
                          {},
                          { defaultValue: 'SMS Alerts' },
                        )}
                      />
                      <div
                        className={cm.cn(
                          cm.h(6),
                          cm.roundedFull,
                          cm.w(11),
                          cm.bgColor('outline-variant'),
                          cm.when({ peer: 'focus' }).outline('none'),
                          'peer',
                          cm.when({ peer: 'checked', part: 'after' }).translateX('full'),
                          cm.when({ peer: 'checked', part: 'after' }).borderColor('white'),
                          cm.when({ part: 'after' }).content(''),
                          cm.when({ part: 'after' }).position('absolute'),
                          cm.when({ part: 'after' }).offset('top', { px: 2 }),
                          cm.when({ part: 'after' }).offset('left', { px: 2 }),
                          cm.when({ part: 'after' }).bgColor('white'),
                          cm.when({ part: 'after' }).borderColor('gray-300'),
                          cm.when({ part: 'after' }).borderWidth(),
                          cm.when({ part: 'after' }).cornerRadius('full'),
                          cm.when({ part: 'after' }).h(5),
                          cm.when({ part: 'after' }).w(5),
                          cm.when({ part: 'after' }).transition('all'),
                          cm.when({ peer: 'checked' }).bgColor('primary-container'),
                        )}
                      ></div>
                    </label>
                  </div>
                  <div className={cm.flex({ align: 'center', justify: 'between' })}>
                    <div>
                      <p className={cm.cn(cm.fontWeight('semibold'), cm.textSize('sm'))}>
                        {t('settings.newLeadAlertsLabel', {}, { defaultValue: 'New Lead Alerts' })}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {t(
                          'settings.newLeadAlertsDescription',
                          {},
                          { defaultValue: 'Instant push notifications' },
                        )}
                      </p>
                    </div>
                    <label
                      className={cm.cn(
                        cm.cursorPointer,
                        cm.position('relative'),
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                      )}
                    >
                      <input
                        checked={notifyNewLeads}
                        onChange={(e) => setNotifyNewLeads(e.target.checked)}
                        className={cm.cn(cm.srOnly, 'peer')}
                        type="checkbox"
                        aria-label={t(
                          'settings.newLeadAlertsLabel',
                          {},
                          { defaultValue: 'New Lead Alerts' },
                        )}
                      />
                      <div
                        className={cm.cn(
                          cm.w(11),
                          cm.h(6),
                          cm.bgColor('outline-variant'),
                          cm.when({ peer: 'focus' }).outline('none'),
                          cm.cornerRadius('full'),
                          'peer',
                          cm.when({ peer: 'checked', part: 'after' }).translateX('full'),
                          cm.when({ peer: 'checked', part: 'after' }).borderColor('white'),
                          cm.when({ part: 'after' }).content(''),
                          cm.when({ part: 'after' }).position('absolute'),
                          cm.when({ part: 'after' }).offset('top', { px: 2 }),
                          cm.when({ part: 'after' }).offset('left', { px: 2 }),
                          cm.when({ part: 'after' }).bgColor('white'),
                          cm.when({ part: 'after' }).borderColor('gray-300'),
                          cm.when({ part: 'after' }).borderWidth(),
                          cm.when({ part: 'after' }).cornerRadius('full'),
                          cm.when({ part: 'after' }).h(5),
                          cm.when({ part: 'after' }).w(5),
                          cm.when({ part: 'after' }).transition('all'),
                          cm.when({ peer: 'checked' }).bgColor('primary-container'),
                        )}
                      ></div>
                    </label>
                  </div>
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                    )}
                  >
                    <div>
                      <p className={cm.cn(cm.fontWeight('semibold'), cm.textSize('sm'))}>
                        {t(
                          'settings.showingRemindersLabel',
                          {},
                          { defaultValue: 'Showing Reminders' },
                        )}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {t(
                          'settings.showingRemindersDescription',
                          {},
                          { defaultValue: 'Calendar sync notifications' },
                        )}
                      </p>
                    </div>
                    <label
                      className={cm.cn(
                        cm.position('relative'),
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.cursor('pointer'),
                      )}
                    >
                      <input
                        checked={notifyShowings}
                        onChange={(e) => setNotifyShowings(e.target.checked)}
                        className={cm.cn(cm.srOnly, 'peer')}
                        type="checkbox"
                        aria-label={t(
                          'settings.showingRemindersLabel',
                          {},
                          { defaultValue: 'Showing Reminders' },
                        )}
                      />
                      <div
                        className={cm.cn(
                          cm.w(11),
                          cm.h(6),
                          cm.bgColor('outline-variant'),
                          cm.when({ peer: 'focus' }).outline('none'),
                          cm.cornerRadius('full'),
                          'peer',
                          cm.when({ peer: 'checked', part: 'after' }).translateX('full'),
                          cm.when({ peer: 'checked', part: 'after' }).borderColor('white'),
                          cm.when({ part: 'after' }).content(''),
                          cm.when({ part: 'after' }).position('absolute'),
                          cm.when({ part: 'after' }).offset('top', { px: 2 }),
                          cm.when({ part: 'after' }).offset('left', { px: 2 }),
                          cm.when({ part: 'after' }).bgColor('white'),
                          cm.when({ part: 'after' }).borderColor('gray-300'),
                          cm.when({ part: 'after' }).borderWidth(),
                          cm.when({ part: 'after' }).cornerRadius('full'),
                          cm.when({ part: 'after' }).h(5),
                          cm.when({ part: 'after' }).w(5),
                          cm.when({ part: 'after' }).transition('all'),
                          cm.when({ peer: 'checked' }).bgColor('primary-container'),
                        )}
                      ></div>
                    </label>
                  </div>
                </div>
              </div>
              {/* Danger Zone */}
              <div
                className={cm.cn(
                  cm.bgColor('error-container', 20),
                  cm.cornerRadius('xl'),
                  cm.sp('p', 8),
                )}
              >
                <h3
                  className={cm.cn(
                    cm.fontFamily('headline'),
                    cm.fontWeight('bold'),
                    cm.textSize('xl'),
                    cm.textColor('error'),
                    cm.sp('mb', 4),
                  )}
                >
                  {t('settings.dangerZoneTitle', {}, { defaultValue: 'Danger Zone' })}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 6),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'settings.deleteAccountWarning',
                    {},
                    {
                      defaultValue:
                        'Deleting your account is permanent. All your listing data, lead history, and analytical reports will be erased from our servers immediately.',
                    },
                  )}
                </p>
                <ConfirmButton
                  label={t('settings.deleteAccountButton', {}, { defaultValue: 'Delete Account' })}
                  confirmLabel={t(
                    'settings.deleteAccountConfirmation',
                    {},
                    {
                      defaultValue:
                        'Are you sure you want to permanently delete your account? This action cannot be undone.',
                    },
                  )}
                  pendingLabel={t('settings.deletingEllipsis', {}, { defaultValue: 'Deleting…' })}
                  onConfirm={handleDeleteAccount}
                  color="error"
                  size="sm"
                  disarmSeconds={6}
                  className={cm.w('full')}
                />
              </div>
              {/* Ad Placement / Branding (Editorial touch) */}
              <div
                className={cm.cn(
                  cm.position('relative'),
                  cm.h(64),
                  cm.cornerRadius('xl'),
                  cm.overflow('hidden'),
                  'group',
                )}
              >
                <img
                  alt={t(
                    'property.demoListing.luxuryEstate',
                    {},
                    { defaultValue: 'Luxury Estate' },
                  )}
                  className={cm.cn(
                    cm.w('full'),
                    cm.h('full'),
                    cm.objectFit('cover'),
                    cm.transition('transform'),
                    cm.duration(700),
                    cm.when({ group: 'hover' }).scale(110),
                  )}
                  data-alt="Modern architectural mansion with floor-to-ceiling glass windows at sunset, soft warm interior glow, luxury real estate photography"
                  src="https://picsum.photos/seed/Settings-1/1200/800"
                />
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0),
                    cm.gradientDirection('t'),
                    cm.gradientFrom('primary', 80),
                    cm.gradientTo('transparent'),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                    cm.justifyContent('end'),
                    cm.sp('p', 6),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textColor('primary-fixed'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.fontWeight('bold'),
                      cm.letterSpacing({ em: 0.2 }),
                      cm.sp('mb', 1),
                    )}
                  >
                    {t('settings.featuredAssetLabel', {}, { defaultValue: 'Featured Asset' })}
                  </span>
                  <p
                    className={cm.cn(
                      cm.textColor('on-primary'),
                      cm.fontFamily('headline'),
                      cm.fontWeight('bold'),
                    )}
                  >
                    {t('settings.featuredAssetName', {}, { defaultValue: 'The Obsidian Villa' })}
                  </p>
                  <p className={cm.cn(cm.textColor('on-primary', 60), cm.textSize('xs'))}>
                    {t('settings.featuredAssetLocation', {}, { defaultValue: 'Bel Air, CA' })}
                  </p>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
      {/* Bottom Action Bar */}
      <SettingsBottomActionBar
        onSave={handleProfileSave}
        onDiscard={handleDiscard}
        saving={savingProfile}
        successMessage={profileSuccess}
        errorMessage={profileError}
      />
    </AdminShell>
  )
}

export default Settings
export { Settings, Settings as SettingsPage }
