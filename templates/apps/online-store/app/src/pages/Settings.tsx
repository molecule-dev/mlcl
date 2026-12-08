/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
// Phase 1 baseline — verbatim JSX of design-online-store-settings.html
// Do not hand-edit; Phase 2 will extract sections one at a time.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { NotificationsSection } from '@molecule/app-settings-panel-react/notifications'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import SettingsAnnouncementBar from '../components/SettingsAnnouncementBar.js'
import SettingsDangerZone from '../components/SettingsDangerZone.js'
import SettingsDevicesCard from '../components/SettingsDevicesCard.js'
import SettingsNotificationsCard from '../components/SettingsNotificationsCard.js'
import SettingsPageHeader from '../components/SettingsPageHeader.js'
import SettingsPasswordCard from '../components/SettingsPasswordCard.js'
import SettingsProfileCard from '../components/SettingsProfileCard.js'
import SettingsSideNav from '../components/SettingsSideNav.js'
import SettingsTopNavBar from '../components/SettingsTopNavBar.js'
import SettingsTwoFactorCard from '../components/SettingsTwoFactorCard.js'
import StoreFooter from '../components/StoreFooter.js'
function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  type StoreUser = {
    id?: string
    name?: string
    email?: string
    oauthData?: {
      phone?: string
      location?: string
      notifications?: {
        orderUpdates?: boolean
        promotions?: boolean
        priceDrops?: boolean
        newsletter?: boolean
      }
    }
  }
  const auth = useAuth<StoreUser>()
  const user = auth.user
  const http = useHttpClient()
  const navigate = useNavigate()
  const [signingOut, setSigningOut] = useState(false)
  const [activeSection, setActiveSection] = useState('profile')
  const [name, setName, fillName] = useForm({
    defaultValues: { name: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: user?.id,
  }).asState('name')
  const [email, setEmail, fillEmail] = useForm({
    defaultValues: { email: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: user?.id,
  }).asState('email')
  const [phone, setPhone, fillPhone] = useForm({
    defaultValues: { phone: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: user?.id,
  }).asState('phone')
  const [location, setLocation, fillLocation] = useForm({
    defaultValues: { location: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: user?.id,
  }).asState('location')
  const [profileSaving, setProfileSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [passwordSaving, setPasswordSaving] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [notifyOrderUpdates, setNotifyOrderUpdates, fillNotifyOrderUpdates] = useForm({
    defaultValues: { notifyOrderUpdates: true },
    resetOptions: { keepDirtyValues: true },
    resetKey: user?.id,
  }).asState('notifyOrderUpdates')
  const [notifyPromotions, setNotifyPromotions, fillNotifyPromotions] = useForm({
    defaultValues: { notifyPromotions: true },
    resetOptions: { keepDirtyValues: true },
    resetKey: user?.id,
  }).asState('notifyPromotions')
  const [notifyPriceDrops, setNotifyPriceDrops, fillNotifyPriceDrops] = useForm({
    defaultValues: { notifyPriceDrops: false },
    resetOptions: { keepDirtyValues: true },
    resetKey: user?.id,
  }).asState('notifyPriceDrops')
  const [notifyNewsletter, setNotifyNewsletter, fillNotifyNewsletter] = useForm({
    defaultValues: { notifyNewsletter: false },
    resetOptions: { keepDirtyValues: true },
    resetKey: user?.id,
  }).asState('notifyNewsletter')
  useEffect(() => {
    if (user) {
      fillName(user.name || '')
      fillEmail(user.email || '')
      const od = user.oauthData ?? {}
      fillPhone(od.phone || '')
      fillLocation(od.location || '')
      const n = od.notifications ?? {}
      if (typeof n.orderUpdates === 'boolean') fillNotifyOrderUpdates(n.orderUpdates)
      if (typeof n.promotions === 'boolean') fillNotifyPromotions(n.promotions)
      if (typeof n.priceDrops === 'boolean') fillNotifyPriceDrops(n.priceDrops)
      if (typeof n.newsletter === 'boolean') fillNotifyNewsletter(n.newsletter)
    }
  }, [
    user,
    fillName,
    fillEmail,
    fillPhone,
    fillLocation,
    fillNotifyOrderUpdates,
    fillNotifyPromotions,
    fillNotifyPriceDrops,
    fillNotifyNewsletter,
  ])
  // Server-truth hydration: the platform user resource never returns the
  // oauthData slice on reads, so the auth-client mirror above starts from
  // defaults on a fresh session. /api/settings is the read/merge channel
  // for that slice — overlay it once it arrives (mirrors what the user
  // actually persisted, on this device or any other).
  useEffect(() => {
    let cancelled = false
    http
      .get('/api/settings')
      .then((res: unknown) => {
        if (cancelled) return
        // Bonded http-client responses can arrive envelope-wrapped
        // ({ data: {...} }) — unwrap before reading the slice.
        const body = (res as { data?: unknown })?.data ?? res
        const s = (body ?? {}) as {
          phone?: string
          location?: string
          notifications?: Record<string, boolean>
        }
        if (typeof s.phone === 'string' && s.phone) fillPhone(s.phone)
        if (typeof s.location === 'string' && s.location) fillLocation(s.location)
        const n = s.notifications ?? {}
        if (typeof n.orderUpdates === 'boolean') fillNotifyOrderUpdates(n.orderUpdates)
        if (typeof n.promotions === 'boolean') fillNotifyPromotions(n.promotions)
        if (typeof n.priceDrops === 'boolean') fillNotifyPriceDrops(n.priceDrops)
        if (typeof n.newsletter === 'boolean') fillNotifyNewsletter(n.newsletter)
      })
      .catch(() => {
        // Mirrored values (if any) stay on screen; Save still works.
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    fillPhone,
    fillLocation,
    fillNotifyOrderUpdates,
    fillNotifyPromotions,
    fillNotifyPriceDrops,
    fillNotifyNewsletter,
    user?.id,
  ]) // Refill when the account owner changes.
  useEffect(() => {
    if (savedAt === null) return
    const timer = setTimeout(() => setSavedAt(null), 2500)
    return () => clearTimeout(timer)
  }, [savedAt])
  async function handleSave() {
    setProfileSaving(true)
    setSaveError(null)
    try {
      const settingsSlice = {
        phone,
        location,
        notifications: {
          orderUpdates: notifyOrderUpdates,
          promotions: notifyPromotions,
          priceDrops: notifyPriceDrops,
          newsletter: notifyNewsletter,
        },
      }
      // Profile fields ride the platform user resource; the personal
      // slice rides the server-side /api/settings channel (GET /api/users/me
      // strips oauthData, so that column is write-only from the client).
      await http.patch('/api/users/me', { name, email })
      await http.patch('/api/settings', settingsSlice)
      // Mirror the saved values into the auth client so a reload (which
      // reads user from storage) shows the values the user just saved.
      auth.setUser({ ...(user ?? {}), name, email, oauthData: settingsSlice })
      setSavedAt(Date.now())
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : t('settings.saveError', {}, { defaultValue: 'Failed to save settings' }),
      )
    } finally {
      setProfileSaving(false)
    }
  }
  function handleDiscard() {
    if (user) {
      setName(user.name || '')
      setEmail(user.email || '')
      const od = user.oauthData ?? {}
      setPhone(od.phone || '')
      setLocation(od.location || '')
      const n = od.notifications ?? {}
      setNotifyOrderUpdates(typeof n.orderUpdates === 'boolean' ? n.orderUpdates : true)
      setNotifyPromotions(typeof n.promotions === 'boolean' ? n.promotions : true)
      setNotifyPriceDrops(typeof n.priceDrops === 'boolean' ? n.priceDrops : false)
      setNotifyNewsletter(typeof n.newsletter === 'boolean' ? n.newsletter : false)
    }
    setCurrentPassword('')
    setNewPassword('')
  }
  async function handlePasswordSave() {
    setPasswordError(null)
    setPasswordSaving(true)
    try {
      await http.patch('/api/users/me/password', { currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
    } catch (err) {
      setPasswordError(
        err instanceof Error
          ? err.message
          : t('settings.changePasswordError', {}, { defaultValue: 'Failed to change password' }),
      )
    } finally {
      setPasswordSaving(false)
    }
  }
  async function handleSignOut() {
    setSigningOut(true)
    try {
      await auth.logout()
      navigate('/login')
    } finally {
      setSigningOut(false)
    }
  }
  return (
    <div
      className={cm.cn(
        cm.bgColor('surface-secondary'),
        cm.fontFamily('body'),
        cm.textColor('foreground'),
        cm.antialiased,
      )}
    >
      {/* Announcement Bar */}
      <SettingsAnnouncementBar />
      {/* TopNavBar (Shared Component) */}
      <SettingsTopNavBar />
      <main className={cm.cn(cm.maxW('[1280px]'), cm.mxAuto, cm.sp('px', 6), cm.sp('py', 12))}>
        <SettingsPageHeader
          onSave={handleSave}
          onDiscard={handleDiscard}
          saving={profileSaving}
          savedAt={savedAt}
        />
        {saveError && (
          <p
            className={cm.cn(cm.sp('mb', 4), cm.textSize('sm'), cm.textColor('error'))}
            role="alert"
            data-mol-id="settings-save-error"
          >
            {saveError}
          </p>
        )}
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'xl' }),
            cm.when({ from: 'lg' }).gridColumns(12),
            cm.alignItems('start'),
          )}
        >
          {/* Sidebar Navigation */}
          <SettingsSideNav activeSection={activeSection} setActiveSection={setActiveSection} />
          {/* Settings Content */}
          <div className={cm.cn(cm.stack(8), cm.when({ from: 'lg' }).columnSpan(9))}>
            {/* Profile Section */}
            <SettingsProfileCard
              name={name}
              setName={setName}
              email={email}
              setEmail={setEmail}
              phone={phone}
              setPhone={setPhone}
              location={location}
              setLocation={setLocation}
            />
            {/* Password Section */}
            <SettingsPasswordCard
              currentPassword={currentPassword}
              setCurrentPassword={setCurrentPassword}
              newPassword={newPassword}
              setNewPassword={setNewPassword}
              onSave={handlePasswordSave}
              saving={passwordSaving}
              error={passwordError}
            />
            {/* Two-Factor Section */}
            <SettingsTwoFactorCard />
            {/* Notifications Section */}
            <SettingsNotificationsCard
              orderUpdates={notifyOrderUpdates}
              setOrderUpdates={setNotifyOrderUpdates}
              promotions={notifyPromotions}
              setPromotions={setNotifyPromotions}
              priceDrops={notifyPriceDrops}
              setPriceDrops={setNotifyPriceDrops}
              newsletter={notifyNewsletter}
              setNewsletter={setNotifyNewsletter}
            />
            {/* Push Notifications (browser) */}
            <div
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface'),
                cm.cornerRadius('xl'),
                cm.shadow('sm'),
              )}
              data-mol-id="section-push-notifications"
            >
              <NotificationsSection />
            </div>
            {/* Devices Section */}
            <SettingsDevicesCard />
            {/* Language Section */}
            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.stack(6),
                cm.bgColor('surface'),
                cm.cornerRadius('xl'),
                cm.shadow('sm'),
              )}
              data-mol-id="section-language"
              id="language"
            >
              <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.sp('mb', 2))}>
                <span className={cm.cn(cm.iconGlyphFont, cm.textColor('green-600'))}>language</span>
                <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
                  {t('footer.language', {}, { defaultValue: 'Language' })}
                </h2>
              </div>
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
            {/* Sign Out */}
            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.flex({ align: 'center', justify: 'between', gap: 4 }),
                cm.bgColor('surface'),
                cm.cornerRadius('xl'),
                cm.shadow('sm'),
              )}
              data-mol-id="section-sign-out"
              id="sign-out"
            >
              <div>
                <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
                  {t('settings.signOutTitle', {}, { defaultValue: 'Sign Out' })}
                </h2>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'settings.signOutDescription',
                    {},
                    { defaultValue: 'Sign out of your account on this device.' },
                  )}
                </p>
              </div>
              <button
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.bgColor('surface-secondary'),
                  cm.textColor('foreground'),
                  cm.cornerRadius('md'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).bgColor('border'),
                  cm.transition('all'),
                )}
                data-mol-id="sign-out"
                onClick={handleSignOut}
                disabled={signingOut}
              >
                {signingOut
                  ? t('common.signingOutEllipsis', {}, { defaultValue: 'Signing out…' })
                  : t('common.signOut', {}, { defaultValue: 'Sign Out' })}
              </button>
            </section>
            {/* Danger Zone */}
            <SettingsDangerZone />
          </div>
        </div>
      </main>
      <StoreFooter />
    </div>
  )
}

export default Settings
export { Settings, Settings as SettingsPage }
