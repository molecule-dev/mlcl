/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, Switch, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { unwrapSingle } from '../lib/unwrap.js'

const SECTIONS = [
  'profile',
  'verifications',
  'payments',
  'preferences',
  'appearance',
  'language',
] as const
type Section = (typeof SECTIONS)[number]

interface ProfileForm {
  firstName: string
  lastName: string
  email: string
  phone: string
}

interface PreferencesForm {
  pushEnabled: boolean
  emailEnabled: boolean
  priceDropAlerts: boolean
}

function splitName(name: string | null | undefined): { firstName: string; lastName: string } {
  if (!name) return { firstName: '', lastName: '' }
  const trimmed = name.trim()
  if (!trimmed) return { firstName: '', lastName: '' }
  const parts = trimmed.split(/\s+/)
  if (parts.length === 1) return { firstName: parts[0], lastName: '' }
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') }
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user, setUser } = useAuth<UserProfile & { oauthData?: Record<string, unknown> }>()
  const http = useHttpClient()

  const [section, setSection] = useState<Section>('profile')
  const [profile, setProfile, fillProfile] = useForm<ProfileForm>({
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
    },
  }).asState()
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileSaved, setProfileSaved] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)

  const [prefs, setPrefs, fillPrefs] = useForm<PreferencesForm>({
    defaultValues: {
      pushEnabled: true,
      emailEnabled: true,
      priceDropAlerts: true,
    } as PreferencesForm,
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState()

  useEffect(() => {
    if (!user) return
    const split = splitName(user.name as string | undefined)
    fillProfile((p) => ({
      ...p,
      firstName: split.firstName,
      lastName: split.lastName,
      email: user.email ?? '',
    }))
  }, [fillProfile, user])

  // Phone + notification preferences live in the user row's oauthData blob,
  // which the platform user resource never echoes on reads — so they come
  // from the server-side /api/settings channel, which reads and merges it.
  useEffect(() => {
    if (!user) return
    let cancelled = false
    http
      .get('/api/settings')
      .then((res) => {
        if (cancelled) return
        const settings = unwrapSingle<{
          phone?: string
          preferences?: Partial<PreferencesForm>
        }>(res)
        if (!settings) return
        fillProfile((p) => ({ ...p, phone: settings.phone ?? '' }))
        fillPrefs((p) => ({
          pushEnabled: settings.preferences?.pushEnabled ?? p.pushEnabled,
          emailEnabled: settings.preferences?.emailEnabled ?? p.emailEnabled,
          priceDropAlerts: settings.preferences?.priceDropAlerts ?? p.priceDropAlerts,
        }))
      })
      .catch(() => {
        // Settings stay at defaults when the channel is unavailable; the
        // name/email block above still renders from the auth user.
      })
    return () => {
      cancelled = true
    }
  }, [fillProfile, http, user, fillPrefs])

  const verifications = useMemo(() => {
    if (!user) return []
    return [
      {
        id: 'email',
        label: 'Email',
        status: user.email ? 'verified' : 'pending',
        detail: user.email ?? '',
      },
      {
        id: 'phone',
        label: 'Phone',
        status: profile.phone ? 'verified' : 'pending',
        detail: profile.phone || 'Add a phone for booking SMS alerts',
      },
      {
        id: 'id',
        label: 'Government ID',
        status: 'pending',
        detail: 'Verify a government ID to host or to book some properties',
      },
    ]
  }, [user, profile.phone])

  async function saveProfile() {
    if (!user) return
    setProfileSaving(true)
    setProfileError(null)
    setProfileSaved(false)
    try {
      const fullName =
        [profile.firstName, profile.lastName].filter(Boolean).join(' ').trim() || profile.firstName
      // Name + email are canonical user columns; phone + preferences go
      // through the server-side settings channel (the platform user
      // resource never echoes oauthData on reads, so round-tripping them
      // through PATCH /api/users/:id loses them on the next reload).
      const res = await http.patch(`/api/users/${user.id}`, {
        name: fullName,
        email: profile.email,
      })
      const updated = unwrapSingle<UserProfile>(res)
      if (!updated) throw new Error('No response from server')
      const merged = {
        ...(user as unknown as Record<string, unknown>),
        ...(updated as unknown as Record<string, unknown>),
      } as unknown as UserProfile
      setUser(merged)
      await http.patch('/api/settings', { phone: profile.phone, preferences: prefs })
      setProfileSaved(true)
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Failed to save profile')
    } finally {
      setProfileSaving(false)
      setTimeout(() => setProfileSaved(false), 2500)
    }
  }

  async function savePrefs(next: Partial<PreferencesForm>) {
    if (!user) return
    const merged = { ...prefs, ...next }
    setPrefs(merged)
    try {
      await http.patch('/api/settings', { preferences: merged })
    } catch (_error) {
      // Preference save failed — revert to previous state.
      setPrefs(prefs)
    }
  }

  return (
    <div className={cm.cn(cm.maxW('6xl'), cm.sp('px', 6), cm.sp('py', 8), cm.mxAuto)}>
      <header className={cm.sp('mb', 6)}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.25 }),
            cm.textColor('primary-dark'),
          )}
        >
          {t('settings.account', {}, { defaultValue: 'Account' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.sp('mt', 2),
            cm.lineHeight('tight'),
            cm.letterSpacing('tight'),
          )}
          style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
        {user?.name && (
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}
          >
            {t(
              'settings.signedInAs',
              { name: user.name as string },
              { defaultValue: 'Signed in as {{name}}' },
            )}
          </p>
        )}
      </header>

      <div className={cm.cn(cm.display('grid'), cm.gridColumns(12), cm.gap(8))}>
        <aside className={cm.cn(cm.columnSpan(12), cm.when({ from: 'md' }).columnSpan(3))}>
          <nav
            className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}
            aria-label={t('nav.settingsSections', {}, { defaultValue: 'Settings sections' })}
          >
            {SECTIONS.map((s) => {
              const isActive = section === s
              const labels: Record<Section, string> = {
                profile: 'Profile',
                verifications: 'Verifications',
                payments: 'Payment methods',
                preferences: 'Preferences',
                appearance: 'Appearance',
                language: 'Language',
              }
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSection(s)}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.display('block'),
                    cm.w('full'),
                    cm.textAlign('left'),
                    cm.cornerRadius('xl'),
                    cm.transition('colors'),
                    isActive
                      ? cm.cn(cm.bgColor('primary-container'), cm.textColor('primary-dark'))
                      : cm.cn(
                          cm.textColor('on-surface'),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                        ),
                  )}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {t(`settings.section.${s}`, {}, { defaultValue: labels[s] })}
                </button>
              )
            })}
          </nav>
        </aside>

        <main
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'md' }).columnSpan(9),
            cm.spaceBetween(6, 'vertical'),
          )}
        >
          {section === 'profile' && (
            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.spaceBetween(4, 'vertical'),
                cm.accentCard({ tone: 'primary' }),
              )}
            >
              <h2
                className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}
                style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
              >
                {t('settings.profile.heading', {}, { defaultValue: 'Profile' })}
              </h2>
              <div
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(1),
                  cm.when({ from: 'md' }).gridColumns(2),
                  cm.gap(3),
                )}
              >
                <Field
                  label={t('form.firstName', {}, { defaultValue: 'First name' })}
                  value={profile.firstName}
                  onChange={(v) => setProfile((p) => ({ ...p, firstName: v }))}
                />
                <Field
                  label={t('form.lastName', {}, { defaultValue: 'Last name' })}
                  value={profile.lastName}
                  onChange={(v) => setProfile((p) => ({ ...p, lastName: v }))}
                />
                <Field
                  label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                  value={profile.email}
                  onChange={(v) => setProfile((p) => ({ ...p, email: v }))}
                  type="email"
                />
                <Field
                  label={t('form.phone', {}, { defaultValue: 'Phone' })}
                  value={profile.phone}
                  onChange={(v) => setProfile((p) => ({ ...p, phone: v }))}
                  type="tel"
                />
              </div>
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
                <button
                  type="button"
                  onClick={saveProfile}
                  disabled={!user || profileSaving}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                >
                  {profileSaving
                    ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                    : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
                </button>
                {profileSaved && (
                  <span className={cm.cn(cm.textSize('sm'), cm.textColor('emerald-600'))}>
                    {t('common.saved', {}, { defaultValue: 'Saved' })}
                  </span>
                )}
                {profileError && (
                  <span className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>
                    {profileError}
                  </span>
                )}
              </div>
            </section>
          )}

          {section === 'verifications' && (
            <section className={cm.spaceBetween(3, 'vertical')}>
              <h2
                className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}
                style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
              >
                {t('settings.verifications.heading', {}, { defaultValue: 'Verifications' })}
              </h2>
              {verifications.map((v) => (
                <div
                  key={v.id}
                  className={cm.cn(
                    cm.sp('p', 5),
                    cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                    cm.bgColor('surface'),
                    cm.cornerRadius('2xl'),
                    cm.shadow('sm'),
                  )}
                >
                  <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                    <span
                      className={cm.cn(
                        'material-symbols-outlined',
                        v.status === 'verified'
                          ? cm.textColor('emerald-600')
                          : cm.textColor('amber-600'),
                      )}
                      aria-hidden="true"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      {v.status === 'verified' ? 'verified' : 'pending'}
                    </span>
                    <div>
                      <p className={cm.fontWeight('semibold')}>{v.label}</p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                        {v.detail || '—'}
                      </p>
                    </div>
                  </div>
                  <span
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.cornerRadius('full'),
                      v.status === 'verified'
                        ? cm.cn(
                            cm.bgColor('emerald-100'),
                            cm.textColor('emerald-700'),
                            cm.when({ dark: true }).bgColor('emerald-900', 40),
                            cm.when({ dark: true }).textColor('emerald-200'),
                          )
                        : cm.cn(
                            cm.bgColor('amber-100'),
                            cm.textColor('amber-700'),
                            cm.when({ dark: true }).bgColor('amber-900', 40),
                            cm.when({ dark: true }).textColor('amber-200'),
                          ),
                    )}
                  >
                    {v.status}
                  </span>
                </div>
              ))}
            </section>
          )}

          {section === 'payments' && (
            <section className={cm.spaceBetween(3, 'vertical')}>
              <h2
                className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}
                style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
              >
                {t('settings.payments.heading', {}, { defaultValue: 'Payment methods' })}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'settings.paymentsHelp',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      '{{appName}} charges your card the moment a host confirms your booking. Manage saved cards on the Pricing page.',
                  },
                )}
              </p>
              <Link
                to="/pricing"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.display('inline-block'),
                  cm.cornerRadius('full'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                )}
              >
                {t('settings.openBilling', {}, { defaultValue: 'Open billing' })}
              </Link>
            </section>
          )}

          {section === 'preferences' && (
            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.spaceBetween(4, 'vertical'),
                cm.accentCard({ tone: 'custom' }),
              )}
              style={{ ['--mol-accent' as string]: 'var(--color-accent)' }}
            >
              <h2
                className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}
                style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
              >
                {t('nav.preferences', {}, { defaultValue: 'Preferences' })}
              </h2>
              <Toggle
                label={t('settings.pushNotifications', {}, { defaultValue: 'Push notifications' })}
                checked={prefs.pushEnabled}
                onChange={(v) => savePrefs({ pushEnabled: v })}
              />
              <Toggle
                label={t('settings.preferences.email', {}, { defaultValue: 'Email updates' })}
                checked={prefs.emailEnabled}
                onChange={(v) => savePrefs({ emailEnabled: v })}
              />
              <Toggle
                label={t(
                  'settings.preferences.priceDrops',
                  {},
                  { defaultValue: 'Price-drop alerts on saved stays' },
                )}
                checked={prefs.priceDropAlerts}
                onChange={(v) => savePrefs({ priceDropAlerts: v })}
              />
            </section>
          )}

          {section === 'appearance' && (
            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.spaceBetween(4, 'vertical'),
                cm.accentCard({ tone: 'custom' }),
              )}
              style={{ ['--mol-accent' as string]: 'var(--color-accent)' }}
            >
              <div className={cm.cn(cm.stack(1))}>
                <h2
                  className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}
                  style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
                >
                  {t('settings.appearance.title', {}, { defaultValue: 'Appearance' })}
                </h2>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'settings.appearance.description',
                    {},
                    { defaultValue: 'Toggle between light and dark mode.' },
                  )}
                </p>
              </div>
              <ThemeToggle />
            </section>
          )}

          {section === 'language' && (
            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.spaceBetween(4, 'vertical'),
                cm.accentCard({ tone: 'primary' }),
              )}
            >
              <h2
                className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}
                style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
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
              <LanguagePicker />
            </section>
          )}
        </main>
      </div>
    </div>
  )
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
}: {
  label: string
  value: string
  onChange: (v: string) => void
  type?: string
}) {
  const cm = getClassMap()
  return (
    <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {label}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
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
  )
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
      <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>{label}</span>
      {/* Shared accessible Switch (role=switch + aria-checked + 40×40 touch
          hit-area). The visible label text sits to the left, so the control
          gets its accessible name via aria-label. The shared Switch reports
          the new value through a real change event on its hidden checkbox —
          read it off `e.target.checked`. */}
      <Switch
        checked={checked}
        aria-label={label}
        onChange={(e) => onChange((e.target as HTMLInputElement).checked)}
      />
    </div>
  )
}
