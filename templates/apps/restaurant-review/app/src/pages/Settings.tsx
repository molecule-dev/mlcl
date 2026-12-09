import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useAuth, useForm, useHttpClient, useTranslation, useUser } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton, LanguagePicker, Switch, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface AuthUser {
  id: string
  name?: string
  username?: string
  email?: string | null
}

const DIETARY_PREFS = [
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'gluten_free', label: 'Gluten-free' },
  { value: 'pescatarian', label: 'Pescatarian' },
  { value: 'halal', label: 'Halal' },
  { value: 'kosher', label: 'Kosher' },
] as const

const NOTIFICATION_PREFS = [
  { key: 'helpful_votes', label: 'Helpful votes on my reviews', defaultOn: true },
  { key: 'replies', label: 'Replies to my reviews', defaultOn: true },
  { key: 'mentions', label: 'Mentions', defaultOn: true },
  { key: 'follows', label: 'New followers', defaultOn: false },
  { key: 'restaurant_updates', label: 'Updates from places I’ve saved', defaultOn: false },
  { key: 'weekly_digest', label: `Weekly ${APP_NAME} digest`, defaultOn: true },
] as const

const PREFS_STORAGE_KEY = 'morsel:userPreferences'

interface MorselPreferences {
  bio: string
  dietary: string[]
  notifications: Record<string, boolean>
  spiceTolerance?: number
}

function readLocalPrefs(): MorselPreferences | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as MorselPreferences
    if (parsed && typeof parsed === 'object') return parsed
    return null
  } catch (_error) {
    // JSON.parse or localStorage access failed; return null so defaults are used
    return null
  }
}

function writeLocalPrefs(prefs: MorselPreferences): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs))
  } catch (_error) {
    // localStorage quota exceeded or unavailable; preferences will not persist this session
  }
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const user = useUser<AuthUser>()
  const { logout, refresh } = useAuth<AuthUser>()

  const [name, setName, fillName] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([user?.id]),
  }).asState('value')
  const [email, setEmail, fillEmail] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([user?.id]),
  }).asState('value')
  const [bio, setBio, fillBio] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([user?.id]),
  }).asState('value')
  const [diet, setDiet] = useState<Set<string>>(new Set())
  const [spice, setSpice, fillSpice] = useForm({
    defaultValues: { value: 3 },
    resetKey: JSON.stringify([user?.id]),
  }).asState('value')
  const [notif, setNotif, fillNotif] = useForm<Record<string, boolean>>({
    defaultValues: useMemo(
      () => Object.fromEntries(NOTIFICATION_PREFS.map((p) => [p.key, p.defaultOn])),
      [],
    ),
    resetKey: JSON.stringify([user?.id]),
  }).asState()
  const [saving, setSaving] = useState(false)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // Hydrate from the User record (name, email come from /users/:id) and the
  // local preference blob (bio + diet + notifications). The User table on
  // the server doesn't have a `bio` column in this scaffold, so we keep
  // these UX-only preferences in localStorage and persist name+email via the
  // standard PATCH /api/users/:id flow.
  //
  // We hydrate eagerly from the cached `useUser()` so the inputs are never
  // empty during the initial paint, then refetch /api/users/me so a hard
  // reload picks up server-side edits made in another tab (or by another
  // device) — `useUser` only reflects whatever the auth bond cached at
  // login time and is not invalidated on PATCH /users from elsewhere.
  useEffect(() => {
    if (!user?.id) return
    fillName((cur) => cur || user.name || user.username || '')
    fillEmail((cur) => cur || user.email || '')
    const prefs = readLocalPrefs()
    if (prefs) {
      fillBio(prefs.bio ?? '')
      setDiet(new Set(prefs.dietary ?? []))
      fillSpice(typeof prefs.spiceTolerance === 'number' ? prefs.spiceTolerance : 3)
      fillNotif((cur) => ({ ...cur, ...(prefs.notifications ?? {}) }))
    }
  }, [
    user?.id,
    user?.name,
    user?.username,
    user?.email,
    fillName,
    fillEmail,
    fillBio,
    fillSpice,
    fillNotif,
  ])

  useEffect(() => {
    let cancelled = false
    http
      .get('/api/users/me')
      .then((res) => {
        if (cancelled) return
        const envelope = unwrapSingle<{ props?: AuthUser } & AuthUser>(res)
        const me = envelope?.props ?? envelope
        if (!me) return
        if (me.name || me.username) fillName(me.name ?? me.username ?? '')
        if (me.email !== undefined && me.email !== null) fillEmail(me.email)
      })
      .catch(() => {
        /* tolerate — useUser cache is the fallback */
      })
    return () => {
      cancelled = true
    }
  }, [fillEmail, fillName, http])

  const toggleDiet = (v: string) => {
    setDiet((prev) => {
      const next = new Set(prev)
      if (next.has(v)) next.delete(v)
      else next.add(v)
      return next
    })
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user?.id) return
    setSaving(true)
    setSavedMessage(null)
    setError(null)
    try {
      const patch: Record<string, unknown> = {}
      if (name && name !== user.name) patch.name = name
      if (email && email !== (user.email ?? '')) patch.email = email
      if (Object.keys(patch).length > 0) {
        const res = await http.patch(`/api/users/${user.id}`, patch)
        const updated = unwrapSingle<AuthUser>(res)
        if (!updated) throw new Error('Empty response from PATCH /users')
        // Refresh the auth user so the header avatar etc. picks up the new name.
        await refresh().catch(() => undefined)
      }
      writeLocalPrefs({
        bio,
        dietary: Array.from(diet),
        notifications: notif,
        spiceTolerance: spice,
      })
      void track({
        name: 'settings.updated',
        properties: { user_id: user.id, fields: Object.keys(patch) },
      })
      setSavedMessage(t('common.settingsSavedPeriod', {}, { defaultValue: 'Settings saved.' }))
    } catch (err) {
      console.error('[Settings] save failed', err)
      setError(t('settings.error', {}, { defaultValue: 'Could not save your settings.' }))
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteAccount() {
    if (!user?.id) return
    try {
      await http.delete(`/api/users/${user.id}`)
      await logout().catch(() => undefined)
      navigate('/', { replace: true })
    } catch (err) {
      console.error('[Settings] delete account failed', err)
      setError(t('settings.danger.error', {}, { defaultValue: 'Could not delete account.' }))
    }
  }

  return (
    <main className={cm.cn(cm.maxW('2xl'), cm.sp('px', 6), cm.sp('py', 10), cm.mxAuto)}>
      <header className={cm.cn(cm.sp('mb', 8))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.3 }),
            cm.textColor('primary'),
          )}
        >
          {t('nav.yourAccount', {}, { defaultValue: 'Your account' })}
        </p>
        <h1
          className={cm.cn(cm.textSize('5xl'), cm.sp('mt', 2), cm.lineHeight('tight'))}
          style={{ fontFamily: '"DM Serif Display", Georgia, serif', fontWeight: 400 }}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
      </header>

      <form onSubmit={handleSave} className={cm.flex({ direction: 'col', gap: 'lg' })}>
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('nav.profile', {}, { defaultValue: 'Profile' })}
          </h2>

          <div className={cm.cn(cm.sp('mt', 5), cm.flex({ direction: 'col', gap: 'md' }))}>
            <label className={cm.flex({ direction: 'col', gap: 'xs' })}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('form.displayName', {}, { defaultValue: 'Display name' })}
              </span>
              <input
                type="text"
                value={name}
                data-testid="settings-name"
                onChange={(e) => setName(e.target.value)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.fontWeight('semibold'),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 20),
                  cm.outline('none'),
                  cm.transition('colors'),
                )}
              />
            </label>
            <label className={cm.flex({ direction: 'col', gap: 'xs' })}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
              </span>
              <input
                type="email"
                value={email}
                data-testid="settings-email"
                onChange={(e) => setEmail(e.target.value)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.fontWeight('semibold'),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 20),
                  cm.outline('none'),
                  cm.transition('colors'),
                )}
              />
            </label>
            <label className={cm.flex({ direction: 'col', gap: 'xs' })}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('form.bio', {}, { defaultValue: 'Bio' })}
              </span>
              <textarea
                value={bio}
                data-testid="settings-bio"
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.bgColor('surface-container-low'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 20),
                  cm.outline('none'),
                  cm.transition('colors'),
                  cm.lineHeight('relaxed'),
                )}
                style={{ fontFamily: '"Lora", Georgia, serif' }}
              />
            </label>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('footer.language', {}, { defaultValue: 'Language' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 2),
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
            cm.sp('p', 6),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('nav.appearance', {}, { defaultValue: 'Appearance' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 2),
              cm.sp('mb', 4),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'common.toggleLightDark',
              {},
              { defaultValue: 'Toggle between light and dark mode.' },
            )}
          </p>
          <ThemeToggle />
        </section>
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('settings.diet.heading', {}, { defaultValue: 'Dietary preferences' })}
          </h2>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}
          >
            {t(
              'settings.diet.body',
              {},
              { defaultValue: 'We’ll prioritize spots that match your preferences in Discover.' },
            )}
          </p>
          <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'xs' }), cm.sp('mt', 4))}>
            {DIETARY_PREFS.map((p) => {
              const active = diet.has(p.value)
              return (
                <button
                  key={p.value}
                  type="button"
                  data-testid={`settings-diet-${p.value}`}
                  aria-pressed={active}
                  onClick={() => toggleDiet(p.value)}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('full'),
                    cm.transition('colors'),
                    active
                      ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.shadow('sm'))
                      : cm.cn(
                          cm.bgColor('surface-container-low'),
                          cm.textColor('on-surface'),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                        ),
                  )}
                >
                  {t(`settings.diet.${p.value}`, {}, { defaultValue: p.label })}
                </button>
              )
            })}
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('settings.spice.heading', {}, { defaultValue: 'Spice tolerance' })}
          </h2>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}
          >
            {t(
              'settings.spice.body',
              {},
              {
                defaultValue:
                  'We’ll steer recommendations toward dishes you can actually finish — from gentle to incendiary.',
              },
            )}
          </p>
          <div className={cm.cn(cm.sp('mt', 5), cm.sp('px', 1))}>
            <input
              type="range"
              min={1}
              max={5}
              step={1}
              value={spice}
              data-testid="settings-spice"
              aria-label={t('settings.spice.heading', {}, { defaultValue: 'Spice tolerance' })}
              aria-valuetext={t(
                `settings.spice.level.${spice}`,
                {},
                { defaultValue: ['Mild', 'Mild', 'Medium', 'Hot', 'Fiery'][spice - 1] ?? 'Medium' },
              )}
              onChange={(e) => setSpice(Number(e.target.value))}
              className={cm.cn(
                cm.w('full'),
                cm.h(2),
                cm.cornerRadius('lg'),
                cm.appearance,
                cm.cursor('pointer'),
                cm.accentColor('primary'),
                cm.bgColor('surface-container-high'),
              )}
            />
            <div
              className={cm.cn(
                cm.flex({ justify: 'between' }),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.sp('mt', 3),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span>{t('settings.spice.mild', {}, { defaultValue: 'Mild' })}</span>
              <span>{t('settings.spice.medium', {}, { defaultValue: 'Medium' })}</span>
              <span>{t('settings.spice.fiery', {}, { defaultValue: 'Fiery' })}</span>
            </div>
          </div>
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('settings.notifications.heading', {}, { defaultValue: 'Notifications' })}
          </h2>
          <ul
            className={cm.cn(
              cm.sp('mt', 4),
              cm.divider('y'),
              cm.dividerColor('outline-variant', 40),
            )}
          >
            {NOTIFICATION_PREFS.map((p) => (
              <li
                key={p.key}
                className={cm.cn(
                  cm.sp('py', 3),
                  cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                )}
              >
                <span className={cm.cn(cm.fontWeight('semibold'), cm.textSize('sm'))}>
                  {t(`settings.notifications.${p.key}`, {}, { defaultValue: p.label })}
                </span>
                <Switch
                  checked={notif[p.key]}
                  onChange={(e) =>
                    setNotif((prev) => ({
                      ...prev,
                      [p.key]: (e.target as HTMLInputElement).checked,
                    }))
                  }
                  data-testid={`settings-notif-${p.key}`}
                  aria-label={p.label}
                />
              </li>
            ))}
          </ul>
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('error', 5),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('error'),
            )}
          >
            {t('settings.danger.heading', {}, { defaultValue: 'Danger zone' })}
          </h2>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}
          >
            {t(
              'settings.danger.body',
              {},
              {
                defaultValue:
                  'Deleting your account removes your reviews, lists, and follows. This cannot be undone.',
              },
            )}
          </p>
          <ConfirmButton
            label={t('settings.deleteAccount', {}, { defaultValue: 'Delete account' })}
            confirmLabel={t(
              'settings.danger.confirm',
              {},
              { defaultValue: 'Permanently delete your account, reviews, and lists?' },
            )}
            pendingLabel={t('common.deletingEllipsis', {}, { defaultValue: 'Deleting…' })}
            onConfirm={handleDeleteAccount}
            disarmSeconds={6}
            color="error"
            className={cm.sp('mt', 4)}
            data-testid="settings-delete"
          />
        </section>

        {error ? (
          <p
            data-testid="settings-error"
            className={cm.cn(cm.textColor('error'), cm.textSize('sm'))}
          >
            {error}
          </p>
        ) : null}
        {savedMessage ? (
          <p
            data-testid="settings-saved"
            className={cm.cn(cm.textColor('success'), cm.textSize('sm'), cm.fontWeight('semibold'))}
          >
            {savedMessage}
          </p>
        ) : null}

        <footer className={cm.cn(cm.flex({ justify: 'end' }), cm.sp('mt', 4))}>
          <button
            type="submit"
            disabled={saving || !user?.id}
            data-testid="settings-save"
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary-container'),
              cm.transition('colors'),
              cm.shadow('lg'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            {saving
              ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
              : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
          </button>
        </footer>
      </form>
    </main>
  )
}
