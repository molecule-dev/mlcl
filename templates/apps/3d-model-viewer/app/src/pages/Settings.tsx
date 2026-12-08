/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
// Phase 1 baseline — verbatim JSX of design-3d-model-viewer-settings.html
// Do not hand-edit; Phase 2 will extract sections one at a time.
import { useEffect, useState } from 'react'

import { error as logError } from '@molecule/app-logger'
import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import AvatarSection from '../components/AvatarSection.js'
import ProfileFormActions from '../components/ProfileFormActions.js'
import ProfileFormFields from '../components/ProfileFormFields.js'
import SettingsSubNav from '../components/SettingsSubNav.js'
import { UserMenu } from '../components/UserMenu.js'

interface SettingsUser {
  id?: string
  email?: string
  name?: string
  username?: string
  bio?: string
}

function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<SettingsUser>()
  const http = useHttpClient()
  const [firstName, setFirstName, fillFirstName] = useForm({
    defaultValues: { firstName: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('firstName')
  const [lastName, setLastName, fillLastName] = useForm({
    defaultValues: { lastName: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('lastName')
  const [username, setUsername, fillUsername] = useForm({
    defaultValues: { username: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('username')
  const [bio, setBio, fillBio] = useForm({
    defaultValues: { bio: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('bio')
  const [email, setEmail, fillEmail] = useForm({
    defaultValues: { email: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('email')
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState<number | null>(null)

  // Re-fetch the user from the API on mount so we don't show stale fields
  // sourced from the auth client's cached profile (which is captured at
  // login/signup and doesn't auto-refresh).
  useEffect(() => {
    if (!user?.id) return
    let cancelled = false
    const apply = (props: SettingsUser | undefined) => {
      if (cancelled || !props) return
      const parts = (props.name || '').split(' ')
      fillFirstName(parts[0] || '')
      fillLastName(parts.slice(1).join(' ') || '')
      fillUsername(props.username || '')
      fillBio(props.bio || '')
      fillEmail(props.email || '')
    }
    // Seed from the cached user immediately so the form has values.
    apply(user)
    http
      .get<{ props?: SettingsUser } | SettingsUser>(`/api/users/${user.id}`)
      .then((res) => {
        const body =
          res && typeof res === 'object' && 'data' in res
            ? (res as { data?: { props?: SettingsUser } | SettingsUser }).data
            : (res as { props?: SettingsUser } | SettingsUser | undefined)
        const props =
          body && 'props' in (body as object)
            ? (body as { props?: SettingsUser }).props
            : (body as SettingsUser | undefined)
        apply(props)
      })
      .catch((error: unknown) => {
        // Best-effort freshness refresh — the form was already seeded from
        // the cached auth profile above, so just log the failed re-fetch.
        logError('settings.refreshUser', error)
      })
    return () => {
      cancelled = true
    }
  }, [user, http, fillFirstName, fillLastName, fillUsername, fillBio, fillEmail])

  useEffect(() => {
    if (savedAt === null) return
    const timer = setTimeout(() => setSavedAt(null), 2500)
    return () => clearTimeout(timer)
  }, [savedAt])

  async function handleSave() {
    if (!user?.id) return
    setSaving(true)
    try {
      const payload: Record<string, unknown> = {
        name: [firstName, lastName].filter(Boolean).join(' '),
      }
      // Only send username when it's a non-empty value the user explicitly
      // typed. Sending `null` would be coerced server-side to the literal
      // string "null" by the molecule update handler and clash with anyone
      // else who left it blank.
      const trimmedUsername = (username || '').trim()
      if (trimmedUsername) {
        payload.username = trimmedUsername
      }
      // Only send a non-empty email; the update handler treats email as a
      // unique field, so blanking it would be rejected server-side.
      const trimmedEmail = (email || '').trim()
      if (trimmedEmail) {
        payload.email = trimmedEmail
      }
      await http.patch(`/api/users/${user.id}`, payload)
      setSavedAt(Date.now())
    } finally {
      setSaving(false)
    }
  }

  function handleDiscard() {
    if (user) {
      const parts = (user.name || '').split(' ')
      setFirstName(parts[0] || '')
      setLastName(parts.slice(1).join(' ') || '')
      setUsername(user.username || '')
      setBio(user.bio || '')
      setEmail(user.email || '')
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.h('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.overflow('hidden'),
        cm.when({ part: 'selection' }).bgColor('primary-container'),
        cm.when({ part: 'selection' }).textColor('on-primary-container'),
      )}
    >
      {/* Page top bar — md+ chrome riding inside the shell's Content (the
          shell's mobile TopBar replaces it below the breakpoint). */}
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.w('full'),
          cm.h(16),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('flex'),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(20),
          cm.bgColor('surface-container-lowest', 80),
          cm.backdropBlur('xl'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 2 }),
            cm.fontWeight('bold'),
            cm.textSize('lg'),
            cm.textColor('on-surface-variant'),
            cm.fontFamily('headline'),
          )}
        >
          <span className={cm.textColor('primary')}>
            {t('nav.settings', {}, { defaultValue: 'Settings' })}
          </span>
          <span className={cm.cn(cm.textSize('sm'), cm.iconGlyphFont, cm.textColor('outline'))}>
            chevron_right
          </span>
          <span className={cm.textColor('on-surface')}>
            {t('nav.profile', {}, { defaultValue: 'Profile' })}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 4 }),
            cm.textColor('on-surface-variant'),
          )}
        >
          <UserMenu />
        </div>
      </header>
      {/* Toast */}
      {savedAt && (
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 3 }),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.position('fixed'),
            cm.offset('top', 20),
            cm.offset('right', 8),
            cm.bgColor('surface-container-highest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 15),
            cm.cornerRadius('lg'),
            cm.shadow({
              x: 0,
              y: 20,
              blur: 40,
              spread: -5,
              color: { rgb: [17, 17, 37], alpha: 0.3 },
            }),
            cm.zIndex(50),
            'animate-fade-in',
            cm.backdropBlur('xl'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(6),
              cm.h(6),
              cm.roundedFull,
              cm.bgColor('primary-container', 20),
              cm.textColor('primary'),
            )}
          >
            <span
              className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              check_circle
            </span>
          </div>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface'),
            )}
          >
            {t('settings.preferencesSaved', {}, { defaultValue: 'Preferences saved' })}
          </span>
        </div>
      )}
      {/* Content Area: Two Pane */}
      <div className={cm.cn(cm.flex({}), cm.flex1, cm.minH(0), cm.overflow('hidden'))}>
        {/* Left Pane: Settings Sub-nav */}
        <SettingsSubNav />
        {/* Right Pane: Form Area */}
        <div
          className={cm.cn(
            cm.flex1,
            cm.sp('px', 8),
            cm.sp('py', 10),
            cm.overflow('auto', 'y'),
            cm.when({ from: 'lg' }).sp('px', 12),
          )}
        >
          <div className={cm.cn(cm.maxW('[720px]'), cm.mxAuto, cm.sp('pb', 24))}>
            <div className={cm.sp('mb', 10)}>
              <h1
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 2),
                  cm.fontFamily('headline'),
                  cm.textColor('on-surface'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('nav.profile', {}, { defaultValue: 'Profile' })}
              </h1>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.textColor('on-surface-variant'),
                  cm.fontFamily('body'),
                )}
              >
                {t(
                  'settings.profileSubtitle',
                  {},
                  { defaultValue: 'Manage your public presence and renderer preferences.' },
                )}
              </p>
            </div>
            {/* Avatar Section */}
            <AvatarSection />
            {/* Form Grid */}
            <ProfileFormFields
              firstName={firstName}
              setFirstName={setFirstName}
              lastName={lastName}
              setLastName={setLastName}
              username={username}
              setUsername={setUsername}
              bio={bio}
              setBio={setBio}
              email={email}
              setEmail={setEmail}
            />
            {/* Actions */}
            <ProfileFormActions onSave={handleSave} onDiscard={handleDiscard} saving={saving} />
            {/* Language */}
            <section
              className={cm.cn(
                cm.sp('mt', 10),
                cm.sp('p', 6),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
                cm.cornerRadius('2xl'),
              )}
            >
              <h2
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.sp('mb', 2),
                  cm.fontFamily('headline'),
                  cm.textColor('on-surface'),
                  cm.letterSpacing('tight'),
                )}
              >
                {t('footer.language', {}, { defaultValue: 'Language' })}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mb', 4),
                  cm.textColor('on-surface-variant'),
                  cm.fontFamily('body'),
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
          </div>
        </div>
      </div>
    </div>
  )
}

export default Settings
export { Settings, Settings as SettingsPage }
