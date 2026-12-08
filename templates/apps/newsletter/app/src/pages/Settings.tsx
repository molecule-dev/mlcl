/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import SettingsAppearanceSection from '../components/SettingsAppearanceSection.js'
import SettingsDangerZoneSection from '../components/SettingsDangerZoneSection.js'
import SettingsDeliverabilitySection from '../components/SettingsDeliverabilitySection.js'
import SettingsFormFooter from '../components/SettingsFormFooter.js'
import SettingsNotificationsSection from '../components/SettingsNotificationsSection.js'
import SettingsPageHeader from '../components/SettingsPageHeader.js'
import SettingsPrivacySection from '../components/SettingsPrivacySection.js'
import SettingsProfileSection from '../components/SettingsProfileSection.js'
import SettingsPublicationSection from '../components/SettingsPublicationSection.js'

interface ProfileResponse {
  id: string
  name: string | null
  email: string | null
  preferences: {
    theme: 'light' | 'dark' | 'system'
    fontSize: 'small' | 'medium' | 'large'
    bio: string
    profileVisible: boolean
    showEmail: boolean
    newFollowers: boolean
    commentsNotif: boolean
    mentionsNotif: boolean
  }
}

function applyThemeAndFontSize(
  theme: 'light' | 'dark' | 'system',
  fontSize: 'small' | 'medium' | 'large',
) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  const resolvedTheme =
    theme === 'system'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : theme
  root.dataset.theme = resolvedTheme
  root.dataset.fontSize = fontSize
}

function Settings() {
  const navigate = useNavigate()
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user, logout } = useAuth()
  const http = useHttpClient()
  const userData = user as Record<string, unknown> | null

  const [name, setName, fillName] = useForm({
    defaultValues: { name: (userData?.name as string) || '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('name')
  const [email, setEmail, fillEmail] = useForm({
    defaultValues: { email: (userData?.email as string) || '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('email')
  const [bio, setBio, fillBio] = useForm({
    defaultValues: { bio: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('bio')
  const [profileVisible, setProfileVisible, fillProfileVisible] = useForm({
    defaultValues: { profileVisible: true },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('profileVisible')
  const [showEmail, setShowEmail, fillShowEmail] = useForm({
    defaultValues: { showEmail: false },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('showEmail')
  const [newFollowers, setNewFollowers, fillNewFollowers] = useForm({
    defaultValues: { newFollowers: true },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('newFollowers')
  const [commentsNotif, setCommentsNotif, fillCommentsNotif] = useForm({
    defaultValues: { commentsNotif: true },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('commentsNotif')
  const [mentionsNotif, setMentionsNotif, fillMentionsNotif] = useForm({
    defaultValues: { mentionsNotif: false },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('mentionsNotif')
  const [theme, setTheme, fillTheme] = useForm({
    defaultValues: { theme: 'system' as 'light' | 'dark' | 'system' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('theme')
  const [fontSize, setFontSize, fillFontSize] = useForm({
    defaultValues: { fontSize: 'medium' as 'small' | 'medium' | 'large' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('fontSize')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get<ProfileResponse>('/api/profile/me')
      .then((res) => {
        if (cancelled) return
        const payload = res.data
        if (!payload || !payload.id) return
        fillName(payload.name ?? '')
        if (payload.email) fillEmail(payload.email)
        const p = payload.preferences ?? null
        if (p) {
          fillBio(p.bio ?? '')
          fillProfileVisible(p.profileVisible)
          fillShowEmail(p.showEmail)
          fillNewFollowers(p.newFollowers)
          fillCommentsNotif(p.commentsNotif)
          fillMentionsNotif(p.mentionsNotif)
          fillTheme(p.theme)
          fillFontSize(p.fontSize)
          applyThemeAndFontSize(p.theme, p.fontSize)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [
    http,
    fillName,
    fillEmail,
    fillBio,
    fillProfileVisible,
    fillShowEmail,
    fillNewFollowers,
    fillCommentsNotif,
    fillMentionsNotif,
    fillTheme,
    fillFontSize,
  ])

  function handleThemeChange(next: 'light' | 'dark' | 'system') {
    setTheme(next)
    applyThemeAndFontSize(next, fontSize)
  }

  function handleFontSizeChange(next: 'small' | 'medium' | 'large') {
    setFontSize(next)
    applyThemeAndFontSize(theme, next)
  }

  async function handleSave() {
    if (!userData?.id) return
    setLoading(true)
    setMessage(null)
    try {
      const updates: Record<string, unknown> = {}
      if (name) updates.name = name
      if (email) updates.email = email
      // 1. Update profile name on the user resource. The molecule resource
      //    handlers expect the request body to be the patch object directly
      //    (NOT wrapped in `{ data: ... }`).
      if (Object.keys(updates).length > 0) {
        await http.patch(`/api/users/${userData.id}`, updates)
      }
      // 2. Persist UI preferences (theme/font/bio/etc) on oauthData via the per-app endpoint
      await http.patch('/api/profile/preferences', {
        theme,
        fontSize,
        bio,
        profileVisible,
        showEmail,
        newFollowers,
        commentsNotif,
        mentionsNotif,
      })
      applyThemeAndFontSize(theme, fontSize)
      setMessage({
        type: 'success',
        text: t('settings.saveSuccess', {}, { defaultValue: 'Settings saved successfully.' }),
      })
    } catch (e) {
      setMessage({
        type: 'error',
        text:
          e instanceof Error
            ? e.message
            : t('settings.saveError', {}, { defaultValue: 'Failed to save settings.' }),
      })
    } finally {
      setLoading(false)
    }
  }

  function handleCancel() {
    setMessage(null)
  }

  async function handleDeleteAccount() {
    try {
      await http.delete(`/api/users/${userData?.id}`)
      await logout()
      void navigate('/')
    } catch (e) {
      setMessage({
        type: 'error',
        text:
          e instanceof Error
            ? e.message
            : t(
                'settings.failedToDeleteAccount',
                {},
                { defaultValue: 'Failed to delete account.' },
              ),
      })
    }
  }

  return (
    // Chrome (sidebar/topbar/drawer) comes from StudioLayout; this is content
    // only — padding stays inside the page. The global Save action (formerly
    // the top nav's) lives here now, wired to the same handler and e2e id.
    <div
      className={cm.cn(
        cm.sp('px', 4),
        cm.when({ from: 'md' }).sp('px', 16),
        cm.maxW('4xl'),
        cm.sp('pt', 6),
        cm.when({ from: 'md' }).sp('pt', 10),
        cm.sp('pb', 16),
        cm.when({ from: 'md' }).sp('pb', 24),
      )}
    >
      <div className={cm.cn(cm.flex({ justify: 'end' }), cm.sp('mb', 4))}>
        <button
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 2),
            cm.roundedFull,
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.fontFamily('label'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.when({ on: 'hover' }).scale(95),
            cm.when({ on: 'active' }).scale(90),
            cm.transition('transform'),
          )}
          data-mol-id="save-settings-top"
          onClick={handleSave}
          disabled={loading || !userData?.id}
        >
          {loading
            ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
            : t('common.saveChanges', {}, { defaultValue: 'Save Changes' })}
        </button>
      </div>
      <SettingsPageHeader />
      {message && (
        <div
          data-mol-id="settings-message"
          className={cm.cn(
            cm.sp('mb', 8),
            cm.sp('p', 4),
            cm.cornerRadius('lg'),
            message.type === 'success'
              ? cm.cn(cm.bgColor('success-container'), cm.textColor('on-success-container'))
              : cm.cn(cm.bgColor('error-container'), cm.textColor('on-error-container')),
          )}
          role="alert"
        >
          {message.text}
        </div>
      )}
      <div className={cm.stack(10)}>
        <SettingsPublicationSection />
        <SettingsProfileSection
          name={name}
          bio={bio}
          setName={setName}
          setBio={setBio}
          email={email}
          setEmail={setEmail}
        />
        <SettingsAppearanceSection
          theme={theme === 'system' ? 'light' : theme}
          fontSize={fontSize}
          onThemeChange={(next) => handleThemeChange(next)}
          onFontSizeChange={(next) => handleFontSizeChange(next)}
        />
        <section
          data-mol-id="settings-language-section"
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'none' }),
            cm.when({ from: 'md' }).gridColumns(12),
            cm.alignItems('start'),
            cm.columnGap(10),
            cm.rowGap(6),
          )}
        >
          <div className={cm.cn(cm.when({ from: 'md' }).columnSpan(4))}>
            <h3
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('semibold'),
                cm.fontFamily('headline'),
              )}
            >
              {t('footer.language', {}, { defaultValue: 'Language' })}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 2),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('label'),
              )}
            >
              {t(
                'common.chooseTheLanguage',
                {},
                { defaultValue: 'Choose the language used throughout the app.' },
              )}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.sp('p', 8),
              cm.when({ from: 'md' }).columnSpan(8),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('xl'),
              'editorial-shadow',
            )}
          >
            <LanguagePicker />
          </div>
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
        <SettingsNotificationsSection
          newFollowers={newFollowers}
          commentsNotif={commentsNotif}
          mentionsNotif={mentionsNotif}
          onToggleNewFollowers={(checked) => setNewFollowers(checked)}
          onToggleComments={(checked) => setCommentsNotif(checked)}
          onToggleMentions={(checked) => setMentionsNotif(checked)}
        />
        <SettingsPrivacySection
          profileVisible={profileVisible}
          showEmail={showEmail}
          onToggleVisibility={(checked) => setProfileVisible(checked)}
          onToggleShowEmail={(checked) => setShowEmail(checked)}
        />
        <SettingsDeliverabilitySection />
        <SettingsDangerZoneSection onDelete={handleDeleteAccount} />
      </div>
      <SettingsFormFooter onSave={handleSave} loading={loading} onCancel={handleCancel} />
    </div>
  )
}

export default Settings
export { Settings, Settings as SettingsPage }
