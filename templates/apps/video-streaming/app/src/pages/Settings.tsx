/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useRef, useState } from 'react'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, Switch, ThemeToggle } from '@molecule/app-ui-react'

import { authClient } from '../bonds/index.js'
import { ACCENT_COLOR, APP_NAME, BRAND_COLOR } from '../branding.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface SettingsToggle {
  key: string
  defaultLabel: string
  defaultDescription: string
  icon: string
}

const ACCOUNT_TOGGLES: SettingsToggle[] = [
  {
    key: 'twoFactor',
    defaultLabel: 'Two-factor authentication',
    defaultDescription: 'Add a TOTP code on every new login.',
    icon: 'shield',
  },
  {
    key: 'loginAlerts',
    defaultLabel: 'Email me about new logins',
    defaultDescription: 'A heads-up email when a new device signs in.',
    icon: 'mail',
  },
]

const PLAYBACK_TOGGLES: SettingsToggle[] = [
  {
    key: 'autoplay',
    defaultLabel: 'Autoplay next video',
    defaultDescription: 'Queue the next recommendation when a video ends.',
    icon: 'skip_next',
  },
  {
    key: 'restrictedMode',
    defaultLabel: 'Restricted mode',
    defaultDescription: 'Hide videos with mature themes from this account.',
    icon: 'visibility_off',
  },
  {
    key: 'capQuality',
    defaultLabel: 'Cap streams at 1080p',
    defaultDescription: 'Useful on metered connections — 4K still loads on tap.',
    icon: 'high_quality',
  },
]

const NOTIFICATION_TOGGLES: SettingsToggle[] = [
  {
    key: 'newUploads',
    defaultLabel: 'New uploads from subscriptions',
    defaultDescription: 'Push when a channel you follow publishes.',
    icon: 'subscriptions',
  },
  {
    key: 'liveAlerts',
    defaultLabel: 'Live alerts',
    defaultDescription: 'Push when a subscribed channel goes live.',
    icon: 'sensors',
  },
  {
    key: 'commentReplies',
    defaultLabel: 'Replies to your comments',
    defaultDescription: 'Stay in the conversation, even after the video ends.',
    icon: 'chat_bubble',
  },
]

const PRIVACY_TOGGLES: SettingsToggle[] = [
  {
    key: 'historyOn',
    defaultLabel: 'Save watch history',
    defaultDescription: 'Powers your "Continue watching" rail.',
    icon: 'history',
  },
  {
    key: 'searchHistoryOn',
    defaultLabel: 'Save search history',
    defaultDescription: 'Used for instant search suggestions.',
    icon: 'search',
  },
  {
    key: 'personalizedAds',
    defaultLabel: 'Personalised ad relevance',
    defaultDescription: 'Off by default — {{appName}} is ad-free for paid plans regardless.',
    icon: 'ads_click',
  },
]

interface ToggleProps {
  toggle: SettingsToggle
  value: boolean
  onChange: (next: boolean) => void
}

function ToggleRow({ toggle, value, onChange }: ToggleProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const label = t(`settings.toggle.${toggle.key}.label`, {}, { defaultValue: toggle.defaultLabel })
  return (
    <li
      className={cm.cn(
        cm.display('flex'),
        cm.alignItems('start'),
        cm.gap(4),
        cm.sp('px', 5),
        cm.sp('py', 4),
        cm.when({ on: 'hover' }).bgColor('surface-container'),
        cm.transition('colors'),
      )}
    >
      <span
        className={cm.cn(
          cm.w(10),
          cm.h(10),
          cm.cornerRadius('full'),
          cm.bgColor('surface-container-low'),
          cm.textColor('on-surface-variant'),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.flexShrink(0),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }))} aria-hidden="true">
          {toggle.icon}
        </span>
      </span>
      <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
        <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {label}
        </p>
        <p
          className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'), cm.sp('mt', 0.5))}
        >
          {t(
            `settings.toggle.${toggle.key}.description`,
            { appName: APP_NAME },
            { defaultValue: toggle.defaultDescription },
          )}
        </p>
      </div>
      <Switch
        checked={value}
        onChange={(e) => onChange((e.target as HTMLInputElement).checked)}
        aria-label={label}
        className={cm.cn(cm.flexShrink(0), cm.sp('mt', 0.5))}
      />
    </li>
  )
}

const DEFAULT_TOGGLES: Record<string, boolean> = {
  twoFactor: false,
  loginAlerts: true,
  autoplay: true,
  restrictedMode: false,
  capQuality: false,
  newUploads: true,
  liveAlerts: true,
  commentReplies: true,
  historyOn: true,
  searchHistoryOn: false,
  personalizedAds: false,
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<UserProfile & { oauthData?: Record<string, unknown> | null }>()
  const [toggles, setToggles, fillToggles] = useForm<Record<string, boolean>>({
    defaultValues: DEFAULT_TOGGLES as Record<string, boolean>,
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState()
  const [savedAt, setSavedAt] = useState<number | null>(null)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const initialisedRef = useRef(false)
  const [editingProfile, setEditingProfile] = useState(false)
  const [editName, setEditName] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)

  // Hydrate from GET /api/preferences — a server-side channel that reads
  // `oauthData.preferences` straight from the DB row. The platform user
  // resource NEVER returns `oauthData` on reads (sensitive-column strip), so
  // hydrating from `/api/users/me` would always show the defaults and a
  // reload would silently reset every saved toggle.
  useEffect(() => {
    if (initialisedRef.current) return
    let cancelled = false
    http
      .get('/api/preferences')
      .then((res) => {
        if (cancelled) return
        const env = unwrapSingle<Record<string, unknown>>(res.data) ?? {}
        const prefs = env.preferences
        if (prefs && typeof prefs === 'object') {
          fillToggles((prev) => ({ ...prev, ...(prefs as Record<string, boolean>) }))
        }
        initialisedRef.current = true
      })
      .catch(() => {
        initialisedRef.current = true
      })
    return () => {
      cancelled = true
    }
  }, [http, fillToggles])

  const persist = (next: Record<string, boolean>) => {
    if (!user?.id) return
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(async () => {
      try {
        // PATCH /api/preferences merges server-side into the EXISTING
        // oauthData bag — it can never clobber unrelated oauthData keys the
        // way a client-side read-merge against the oauthData-less user
        // snapshot would.
        await http.patch('/api/preferences', { preferences: next })
        setSavedAt(Date.now())
      } catch (_error) {
        // Settings page rolls back nothing on failure — a network blip
        // shouldn't lose the toggle the user just flipped. Next save attempt
        // sends the latest value anyway.
      }
    }, 400)
  }

  const setToggle = (key: string) => (next: boolean) =>
    setToggles((prev) => {
      const updated = { ...prev, [key]: next }
      persist(updated)
      return updated
    })

  const openEditProfile = () => {
    setEditName(user?.name ?? '')
    setProfileError(null)
    setEditingProfile(true)
  }

  const handleSaveProfile = async () => {
    if (!user?.id) return
    const trimmed = editName.trim()
    if (!trimmed) {
      setProfileError(
        t('settings.profileNameRequired', {}, { defaultValue: 'Display name is required.' }),
      )
      return
    }
    setSavingProfile(true)
    setProfileError(null)
    try {
      const res = await http.patch(`/api/users/${user.id}`, { name: trimmed })
      const patched = unwrapSingle<Record<string, unknown>>(res.data) ?? {}
      const merged = { ...(user as unknown as Record<string, unknown>), ...patched, name: trimmed }
      authClient.setUser(merged as unknown as UserProfile)
      setEditingProfile(false)
      setSavedAt(Date.now())
    } catch (err) {
      setProfileError(
        err instanceof Error
          ? err.message
          : t(
              'settings.profileSaveError',
              {},
              { defaultValue: 'Could not save — please try again.' },
            ),
      )
    } finally {
      setSavingProfile(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.spaceBetween(10, 'vertical'),
      )}
    >
      <header className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('settings.eyebrow', {}, { defaultValue: 'Account preferences' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.when({ from: 'md' }).textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.lineHeight({ ratio: 1.05 }),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
        <p
          className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}
        >
          {t(
            'settings.subheading',
            {},
            {
              defaultValue:
                'Tune playback, notifications, and privacy. Synced across every device you sign in on.',
            },
          )}
        </p>
        {savedAt && (
          <p
            className={cm.cn(cm.textSize('xs'), cm.textColor('success'), cm.fontWeight('bold'))}
            role="status"
            aria-live="polite"
          >
            {t('common.saved', {}, { defaultValue: 'Saved' })}
          </p>
        )}
      </header>

      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.sp('p', 6),
          cm.when({ from: 'md' }).sp('p', 7),
          cm.shadow('2xl'),
        )}
        style={{ background: `linear-gradient(135deg, ${BRAND_COLOR} 0%, ${ACCENT_COLOR} 100%)` }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -12),
            cm.offset('bottom', -12),
            cm.w(48),
            cm.h(48),
            cm.cornerRadius('full'),
            cm.bgColor('white', 15),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(5),
          )}
        >
          <div
            className={cm.cn(
              cm.w(16),
              cm.h(16),
              cm.cornerRadius('2xl'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.shadow('lg'),
              cm.flexShrink(0),
            )}
            style={{ background: 'rgba(255,255,255,0.18)', backdropFilter: 'blur(8px)' }}
            aria-hidden="true"
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 36 }), cm.textColor('white'))}
            >
              person
            </span>
          </div>
          <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 70),
              )}
            >
              {t('settings.profileEyebrow', {}, { defaultValue: 'Signed in as' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('xl'),
                cm.when({ from: 'md' }).textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textTruncate,
              )}
            >
              {user?.name ||
                user?.email ||
                t(
                  'settings.profilePlaceholder',
                  { appName: APP_NAME },
                  { defaultValue: '{{appName}} member' },
                )}
            </h2>
            {user?.email && (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 80), cm.textTruncate)}>
                {user.email}
              </p>
            )}
          </div>
          <button
            type="button"
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1.5),
              cm.sp('px', 5),
              cm.h(11),
              cm.cornerRadius('full'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('white', 20),
              cm.when({ on: 'hover' }).bgColor('white', 30),
              cm.backdropBlur('md'),
              cm.transition('colors'),
            )}
            onClick={openEditProfile}
          >
            {t('nav.editProfile', {}, { defaultValue: 'Edit profile' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
              arrow_forward
            </span>
          </button>
        </div>
        {/* Mobile-only path to the same editor — the inline card button is
            hidden below `sm`, so without this a phone has no way in. */}
        {!editingProfile && (
          <button
            type="button"
            className={cm.cn(
              cm.position('relative'),
              cm.zIndex(10),
              cm.hiddenFrom('sm'),
              cm.sp('mt', 4),
              cm.w('full'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.gap(1.5),
              cm.sp('px', 5),
              cm.h(11),
              cm.cornerRadius('full'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('white', 20),
              cm.when({ on: 'hover' }).bgColor('white', 30),
              cm.backdropBlur('md'),
              cm.transition('colors'),
            )}
            onClick={openEditProfile}
          >
            {t('nav.editProfile', {}, { defaultValue: 'Edit profile' })}
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
              arrow_forward
            </span>
          </button>
        )}
        {editingProfile && (
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.zIndex(10),
              cm.sp('mt', 5),
              cm.cornerRadius('2xl'),
              cm.bgColor('white', 95),
              cm.textColor('on-surface'),
              cm.sp('p', 5),
              cm.spaceBetween(3, 'vertical'),
              cm.shadow('2xl'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('settings.editProfileHeading', {}, { defaultValue: 'Edit display name' })}
            </p>
            <label
              htmlFor="settings-edit-name"
              className={cm.cn(
                cm.display('block'),
                cm.textSize({ px: 11 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('form.displayName', {}, { defaultValue: 'Display name' })}
            </label>
            <input
              id="settings-edit-name"
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.w('full'),
                cm.h(11),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.cornerRadius('xl'),
                cm.textSize('base'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 40),
                cm.when({ on: 'focus' }).borderColor('primary'),
              )}
            />
            {profileError && (
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('error'))} role="alert">
                {profileError}
              </p>
            )}
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(3),
                cm.sp('pt', 1),
              )}
            >
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.h(10),
                  cm.cornerRadius('full'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                  cm.transition('colors'),
                )}
              >
                {t('common.cancel', {}, { defaultValue: 'Cancel' })}
              </button>
              <button
                type="button"
                disabled={savingProfile || !user?.id}
                onClick={() => void handleSaveProfile()}
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('ml', 'auto'),
                  cm.sp('px', 6),
                  cm.h(10),
                  cm.cornerRadius('full'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white'),
                  cm.shadow(),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
                style={{ background: `linear-gradient(135deg, ${BRAND_COLOR}, ${ACCENT_COLOR})` }}
              >
                {savingProfile
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
              </button>
            </div>
          </div>
        )}
      </section>

      <SettingsCard
        title={t('settings.sectionAccount', {}, { defaultValue: 'Account & security' })}
        items={ACCOUNT_TOGGLES}
        toggles={toggles}
        setToggle={setToggle}
      />
      <SettingsCard
        title={t('settings.sectionPlayback', {}, { defaultValue: 'Playback' })}
        items={PLAYBACK_TOGGLES}
        toggles={toggles}
        setToggle={setToggle}
      />
      <SettingsCard
        title={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
        items={NOTIFICATION_TOGGLES}
        toggles={toggles}
        setToggle={setToggle}
      />
      <SettingsCard
        title={t('nav.privacy', {}, { defaultValue: 'Privacy' })}
        items={PRIVACY_TOGGLES}
        toggles={toggles}
        setToggle={setToggle}
      />

      <section className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
        <h2
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('footer.language', {}, { defaultValue: 'Language' })}
        </h2>
        <div
          className={cm.cn(
            cm.sp('p', 5),
            cm.stack(3),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
          )}
        >
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'common.chooseTheLanguage',
              {},
              { defaultValue: 'Choose the language used throughout the app.' },
            )}
          </p>
          <LanguagePicker />
        </div>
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
    </div>
  )
}

function SettingsCard({
  title,
  items,
  toggles,
  setToggle,
}: {
  title: string
  items: SettingsToggle[]
  toggles: Record<string, boolean>
  setToggle: (key: string) => (next: boolean) => void
}) {
  const cm = getClassMap()
  return (
    <section className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
      <h2
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {title}
      </h2>
      <ul
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.divider('y'),
          cm.dividerColor('outline-variant', 40),
          cm.overflow('hidden'),
        )}
      >
        {items.map((toggle) => (
          <ToggleRow
            key={toggle.key}
            toggle={toggle}
            value={!!toggles[toggle.key]}
            onChange={setToggle(toggle.key)}
          />
        ))}
      </ul>
    </section>
  )
}
