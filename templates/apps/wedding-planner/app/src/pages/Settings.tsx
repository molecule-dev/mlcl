/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useState } from 'react'

import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, Switch, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'

const SECTIONS = [
  { key: 'profile', defaultLabel: 'Profile', icon: 'person' },
  { key: 'notifications', defaultLabel: 'Notifications', icon: 'notifications' },
  { key: 'security', defaultLabel: 'Security', icon: 'shield_lock' },
  { key: 'subscription', defaultLabel: 'Plan & billing', icon: 'workspace_premium' },
] as const

interface ProfileShape {
  firstName: string
  lastName: string
  displayName: string
  bio: string
  theme?: 'light' | 'dark' | 'system'
  language?: string
  notifications: {
    rsvpUpdates: boolean
    taskReminders: boolean
    budgetAlerts: boolean
    marketing: boolean
  }
  email: string | null
}

interface BillingStatus {
  planKey: string
  category: string
  name: string
  isFree: boolean
}

interface PricingTier {
  key: string
  name: string
  prices: Array<{ period: 'month' | 'year'; price: string; stripePriceId: string | null }>
}

const NOTIFICATION_PREFS = [
  {
    key: 'rsvpUpdates',
    defaultLabel: 'RSVP updates',
    defaultBody: 'When a guest confirms or declines through your RSVP code.',
  },
  {
    key: 'taskReminders',
    defaultLabel: 'Task reminders',
    defaultBody: 'A nudge when a planning task is coming due — or already overdue.',
  },
  {
    key: 'budgetAlerts',
    defaultLabel: 'Budget alerts',
    defaultBody: 'When actual spend crosses an estimate in any category.',
  },
  {
    key: 'marketing',
    defaultLabel: 'Tips & inspiration',
    defaultBody: 'Occasional planning ideas and product news.',
  },
] as const

const EMPTY_PROFILE: ProfileShape = {
  firstName: '',
  lastName: '',
  displayName: '',
  bio: '',
  theme: 'system',
  language: 'en',
  notifications: { rsvpUpdates: true, taskReminders: true, budgetAlerts: false, marketing: false },
  email: null,
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<{ id?: string; email?: string }>()
  const [active, setActive] = useState<(typeof SECTIONS)[number]['key']>('profile')
  const [profile, setProfile, fillProfile] = useForm<ProfileShape>({
    defaultValues: EMPTY_PROFILE as ProfileShape,
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState()
  const [profileSavedAt, setProfileSavedAt] = useState<number>(0)
  const [profileBusy, setProfileBusy] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null)
  const [savedEmail, setSavedEmail] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  // Billing
  const [billingStatus, setBillingStatus] = useState<BillingStatus | null>(null)
  const [pricingTiers, setPricingTiers] = useState<PricingTier[]>([])
  const [billingBusy, setBillingBusy] = useState(false)
  const [billingError, setBillingError] = useState<string | null>(null)
  const [billingSuccess, setBillingSuccess] = useState<string | null>(null)

  // Password change
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [pwBusy, setPwBusy] = useState(false)
  const [pwError, setPwError] = useState<string | null>(null)
  const [pwSuccess, setPwSuccess] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      setLoading(true)
      try {
        const [profileRes, statusRes, tiersRes] = await Promise.all([
          http.get('/api/profile/me'),
          http.get('/api/billing/status').catch(() => ({ data: null })),
          http.get('/api/billing/tiers').catch(() => ({ data: { data: [] } })),
        ])
        if (cancelled) return
        const p = profileRes.data as ProfileShape
        fillProfile({
          firstName: p.firstName ?? '',
          lastName: p.lastName ?? '',
          displayName: p.displayName ?? '',
          bio: p.bio ?? '',
          theme: p.theme ?? 'system',
          language: p.language ?? 'en',
          notifications: {
            rsvpUpdates: p.notifications?.rsvpUpdates ?? true,
            taskReminders: p.notifications?.taskReminders ?? true,
            budgetAlerts: p.notifications?.budgetAlerts ?? false,
            marketing: p.notifications?.marketing ?? false,
          },
          email: p.email ?? null,
        })
        setSavedEmail(p.email ?? null)
        setBillingStatus(statusRes.data as BillingStatus | null)
        const tiersData = tiersRes.data as { data?: PricingTier[] } | null
        setPricingTiers(tiersData?.data ?? [])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [http, profileSavedAt, fillProfile])

  async function saveProfile() {
    setProfileBusy(true)
    setProfileError(null)
    setProfileSuccess(null)
    try {
      const body = {
        firstName: profile.firstName,
        lastName: profile.lastName,
        displayName: profile.displayName,
        bio: profile.bio,
      }
      await http.patch('/api/profile/me', body)
      setProfileSuccess(t('settings.profileSaved', {}, { defaultValue: 'Profile saved.' }))
      setProfileSavedAt(Date.now())
    } catch (err) {
      setProfileError((err as Error).message ?? 'Could not save')
    } finally {
      setProfileBusy(false)
    }
  }

  async function saveEmail(value: string) {
    if (!user?.id) {
      setProfileError(t('settings.notSignedIn', {}, { defaultValue: 'Not signed in.' }))
      return
    }
    const next = value.trim()
    if (!next || next === (savedEmail ?? '')) return
    setProfileBusy(true)
    setProfileError(null)
    setProfileSuccess(null)
    try {
      await http.patch(`/api/users/${encodeURIComponent(user.id)}`, { email: next })
      setSavedEmail(next)
      setProfileSuccess(t('settings.emailUpdated', {}, { defaultValue: 'Email updated.' }))
    } catch (err) {
      setProfileError((err as Error).message ?? 'Could not update email')
      setProfile((prev) => ({ ...prev, email: savedEmail }))
    } finally {
      setProfileBusy(false)
    }
  }

  async function saveNotifications(patch: Partial<ProfileShape['notifications']>) {
    const next = { ...profile.notifications, ...patch }
    setProfile((prev) => ({ ...prev, notifications: next }))
    try {
      await http.patch('/api/profile/me', { notifications: patch })
    } catch (err) {
      setProfileError((err as Error).message ?? 'Could not save')
    }
  }

  async function startCheckout(stripePriceId: string) {
    setBillingBusy(true)
    setBillingError(null)
    setBillingSuccess(null)
    try {
      const res = await http.post('/api/billing/checkout', { priceId: stripePriceId })
      const data = res.data as { checkoutUrl?: string; updated?: boolean }
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl
        return
      }
      if (data.updated) {
        setBillingSuccess(t('settings.planUpdated', {}, { defaultValue: 'Plan updated.' }))
      }
    } catch (err) {
      setBillingError((err as Error).message ?? 'Checkout failed')
    } finally {
      setBillingBusy(false)
    }
  }

  async function cancelPlan() {
    setBillingBusy(true)
    setBillingError(null)
    setBillingSuccess(null)
    try {
      await http.post('/api/billing/cancel', {})
      setBillingSuccess(
        t('settings.subscriptionCancelled', {}, { defaultValue: 'Subscription cancelled.' }),
      )
    } catch (err) {
      setBillingError((err as Error).message ?? 'Cancellation failed')
    } finally {
      setBillingBusy(false)
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault()
    if (!user?.id) {
      setPwError(t('settings.notSignedIn', {}, { defaultValue: 'Not signed in.' }))
      return
    }
    setPwBusy(true)
    setPwError(null)
    setPwSuccess(null)
    try {
      await http.patch(`/api/users/${encodeURIComponent(user.id)}/password`, {
        currentPassword,
        newPassword,
      })
      setPwSuccess(t('settings.passwordUpdated', {}, { defaultValue: 'Password updated.' }))
      setCurrentPassword('')
      setNewPassword('')
    } catch (err) {
      setPwError((err as Error).message ?? 'Could not change password')
    } finally {
      setPwBusy(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('p', 8),
        cm.stack(8),
        cm.maxW('6xl'),
        cm.w('full'),
        cm.sp('mx', 'auto'),
      )}
      data-mol-id="page-settings"
    >
      <header className={cm.stack(2)}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('settings.eyebrow', { app: APP_NAME }, { defaultValue: '{{app}} · Account' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
      </header>

      <div
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridTemplate([{ px: 260 }, { fr: 1 }]),
          cm.alignItems('start'),
        )}
      >
        {/* Side nav */}
        <aside
          className={cm.cn(
            cm.sp('p', 3),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
          )}
        >
          <ul className={cm.stack(1)}>
            {SECTIONS.map((s) => {
              const isActive = active === s.key
              return (
                <li key={s.key}>
                  <button
                    type="button"
                    onClick={() => setActive(s.key)}
                    data-mol-id={`section-${s.key}`}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.w('full'),
                      cm.sp('px', 3),
                      cm.sp('py', 2.5),
                      cm.cornerRadius('xl'),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textAlign('left'),
                      cm.transition('colors'),
                      isActive
                        ? cm.cn(cm.bgColor('primary', 10), cm.textColor('primary'))
                        : cm.cn(
                            cm.textColor('on-surface-variant'),
                            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                          ),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))} aria-hidden="true">
                      {s.icon}
                    </span>
                    {t(`settings.section.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                  </button>
                </li>
              )
            })}
          </ul>
        </aside>

        {/* Section content */}
        <section
          className={cm.cn(
            cm.sp('p', 8),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
            'stack-y',
            cm.spaceBetween(6, 'vertical'),
            cm.minH({ px: 420 }),
          )}
        >
          {loading ? (
            <p className={cm.textMuted}>
              {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </p>
          ) : null}

          {!loading && active === 'profile' ? (
            <>
              <header className={cm.stack(1)}>
                <h2
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t('settings.profile.heading', {}, { defaultValue: 'Profile' })}
                </h2>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'settings.profile.body',
                    {},
                    {
                      defaultValue:
                        'How you appear across your planner and to anyone you share it with.',
                    },
                  )}
                </p>
              </header>
              {profileError ? (
                <p
                  role="alert"
                  className={cm.cn(cm.textColor('error'), cm.fontWeight('bold'), cm.textSize('sm'))}
                >
                  {profileError}
                </p>
              ) : null}
              {profileSuccess ? (
                <p
                  role="status"
                  className={cm.cn(
                    cm.textColor('success'),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                  )}
                  data-mol-id="profile-success"
                >
                  {profileSuccess}
                </p>
              ) : null}
              <div
                className={cm.cn(
                  cm.grid({ gap: 'md' }),
                  cm.gridColumns(1),
                  cm.when({ from: 'md' }).gridColumns(2),
                )}
              >
                <label className={cm.stack(2)}>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('form.firstName', {}, { defaultValue: 'First name' })}
                  </span>
                  <input
                    data-mol-id="profile-first-name"
                    value={profile.firstName}
                    onChange={(e) => setProfile({ ...profile, firstName: e.target.value })}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                    )}
                  />
                </label>
                <label className={cm.stack(2)}>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('form.lastName', {}, { defaultValue: 'Last name' })}
                  </span>
                  <input
                    data-mol-id="profile-last-name"
                    value={profile.lastName}
                    onChange={(e) => setProfile({ ...profile, lastName: e.target.value })}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                    )}
                  />
                </label>
                <label className={cm.cn(cm.stack(2), cm.when({ from: 'md' }).columnSpan(2))}>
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
                    data-mol-id="profile-display-name"
                    value={profile.displayName}
                    onChange={(e) => setProfile({ ...profile, displayName: e.target.value })}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                    )}
                  />
                </label>
                <label className={cm.cn(cm.stack(2), cm.when({ from: 'md' }).columnSpan(2))}>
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
                    data-mol-id="profile-email"
                    autoComplete="email"
                    value={profile.email ?? ''}
                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                    onBlur={() => saveEmail(profile.email ?? '')}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                    )}
                  />
                </label>
                <label className={cm.cn(cm.stack(2), cm.when({ from: 'md' }).columnSpan(2))}>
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
                    data-mol-id="profile-bio"
                    rows={3}
                    value={profile.bio}
                    onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                    )}
                  />
                </label>
              </div>
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'end', gap: 'sm' }))}>
                <button
                  type="button"
                  disabled={profileBusy}
                  onClick={saveProfile}
                  data-mol-id="profile-save"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('full'),
                    cm.textColor('white'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.shadow('md'),
                    cm.shadowColor('primary', 30),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                  style={{
                    background:
                      'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
                  }}
                >
                  {profileBusy
                    ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                    : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
                </button>
              </div>
              <div
                className={cm.cn(
                  cm.sp('pt', 6),
                  cm.stack(3),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('outline-variant', undefined, 40),
                )}
              >
                <div className={cm.stack(1)}>
                  <h3
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                    )}
                  >
                    {t('footer.language', {}, { defaultValue: 'Language' })}
                  </h3>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'common.chooseTheLanguage',
                      {},
                      { defaultValue: 'Choose the language used throughout the app.' },
                    )}
                  </p>
                </div>
                <LanguagePicker />
              </div>
            </>
          ) : null}

          {!loading && active === 'notifications' ? (
            <>
              <header className={cm.stack(1)}>
                <h2
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t(
                    'settings.notifications.heading',
                    {},
                    { defaultValue: 'Notification cadence & peaceful digests' },
                  )}
                </h2>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'settings.notifications.body',
                    {},
                    {
                      defaultValue:
                        'Choose which alerts reach you — batched into one calm daily digest, never a drip of pings.',
                    },
                  )}
                </p>
              </header>
              <ul className={cm.stack(3)}>
                {NOTIFICATION_PREFS.map((p) => {
                  const on = profile.notifications[p.key as keyof ProfileShape['notifications']]
                  return (
                    <li
                      key={p.key}
                      className={cm.cn(
                        cm.sp('p', 4),
                        cm.cornerRadius('xl'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.display('flex'),
                        cm.alignItems('start'),
                        cm.gap(4),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'center' }),
                          cm.w(9),
                          cm.h(9),
                          cm.flexShrink(0),
                          cm.cornerRadius('lg'),
                        )}
                        style={{ background: 'var(--color-rsvp-pending-bg)' }}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}
                          style={{ color: 'var(--color-accent-dark)' }}
                          aria-hidden="true"
                        >
                          notifications_active
                        </span>
                      </span>
                      <div
                        className={cm.cn(
                          cm.flexFactor(1),
                          cm.minW(0),
                          'stack-y',
                          cm.spaceBetween(0.5, 'vertical'),
                        )}
                      >
                        <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
                          {t(
                            `settings.notifications.${p.key}.label`,
                            {},
                            { defaultValue: p.defaultLabel },
                          )}
                        </p>
                        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                          {t(
                            `settings.notifications.${p.key}.body`,
                            {},
                            { defaultValue: p.defaultBody },
                          )}
                        </p>
                      </div>
                      <Switch
                        checked={on}
                        onChange={(e) =>
                          saveNotifications({
                            [p.key]: (e.target as HTMLInputElement).checked,
                          } as Partial<ProfileShape['notifications']>)
                        }
                        data-mol-id={`pref-${p.key}`}
                      />
                    </li>
                  )
                })}
              </ul>
            </>
          ) : null}

          {!loading && active === 'security' ? (
            <>
              <header className={cm.stack(1)}>
                <h2
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t('settings.security.heading', {}, { defaultValue: 'Security' })}
                </h2>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'settings.security.body',
                    {},
                    { defaultValue: 'Change your account password.' },
                  )}
                </p>
              </header>
              <form onSubmit={changePassword} className={cm.cn(cm.stack(3), cm.maxW('md'))}>
                <label className={cm.stack(2)}>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('settings.security.current', {}, { defaultValue: 'Current password' })}
                  </span>
                  <input
                    type="password"
                    required
                    data-mol-id="security-current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.textSize('sm'),
                      cm.fontFamily('mono'),
                    )}
                  />
                </label>
                <label className={cm.stack(2)}>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('settings.security.new', {}, { defaultValue: 'New password' })}
                  </span>
                  <input
                    type="password"
                    required
                    data-mol-id="security-new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.textSize('sm'),
                      cm.fontFamily('mono'),
                    )}
                  />
                </label>
                {pwError ? (
                  <p
                    role="alert"
                    className={cm.cn(
                      cm.textColor('error'),
                      cm.fontWeight('bold'),
                      cm.textSize('xs'),
                    )}
                  >
                    {pwError}
                  </p>
                ) : null}
                {pwSuccess ? (
                  <p
                    role="status"
                    data-mol-id="security-success"
                    className={cm.cn(
                      cm.textColor('success'),
                      cm.fontWeight('bold'),
                      cm.textSize('xs'),
                    )}
                  >
                    {pwSuccess}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={pwBusy}
                  data-mol-id="security-submit"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('full'),
                    cm.textColor('white'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.when({ on: 'disabled' }).opacity(50),
                    cm.alignSelf('start'),
                  )}
                  style={{
                    background:
                      'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
                  }}
                >
                  {pwBusy
                    ? t('common.updatingEllipsis', {}, { defaultValue: 'Updating…' })
                    : t('settings.changePassword', {}, { defaultValue: 'Change password' })}
                </button>
              </form>
            </>
          ) : null}

          {!loading && active === 'subscription' ? (
            <>
              <header className={cm.stack(1)}>
                <h2
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t(
                    'settings.subscription.heading',
                    {},
                    { defaultValue: 'Subscription & Atelier plan' },
                  )}
                </h2>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'settings.subscription.body',
                    {},
                    { defaultValue: 'Cancel or upgrade anytime — payments handled by Stripe.' },
                  )}
                </p>
              </header>
              {billingError ? (
                <p
                  role="alert"
                  className={cm.cn(cm.textColor('error'), cm.fontWeight('bold'), cm.textSize('sm'))}
                >
                  {billingError}
                </p>
              ) : null}
              {billingSuccess ? (
                <p
                  role="status"
                  className={cm.cn(
                    cm.textColor('success'),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                  )}
                >
                  {billingSuccess}
                </p>
              ) : null}
              {billingStatus ? (
                <div
                  className={cm.cn(
                    cm.sp('p', 6),
                    cm.cornerRadius('2xl'),
                    cm.textColor('white'),
                    cm.shadow('lg'),
                    cm.shadowColor('primary', 30),
                    cm.position('relative'),
                    cm.overflow('hidden'),
                  )}
                  style={{
                    background:
                      'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
                  }}
                  data-mol-id="current-plan"
                >
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('right', -16),
                      cm.offset('bottom', -16),
                      cm.w(48),
                      cm.h(48),
                      cm.cornerRadius('full'),
                      cm.bgColor('white', 10),
                      cm.blur('3xl'),
                    )}
                    aria-hidden="true"
                  />
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.opacity(80),
                    )}
                  >
                    {t('nav.currentPlan', {}, { defaultValue: 'Current plan' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('3xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.sp('mt', 1),
                    )}
                  >
                    {billingStatus.name}
                  </p>
                  <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.opacity(80))}>
                    {billingStatus.isFree
                      ? t(
                          'settings.subscription.free',
                          {},
                          { defaultValue: 'Free tier — up to 50 guests.' },
                        )
                      : t(
                          'settings.subscription.paid',
                          {},
                          { defaultValue: 'Active subscription' },
                        )}
                  </p>
                </div>
              ) : null}
              <div
                className={cm.cn(
                  cm.grid({ gap: 'md' }),
                  cm.gridColumns(1),
                  cm.when({ from: 'md' }).gridColumns(3),
                )}
              >
                {pricingTiers.map((tier) => (
                  <article
                    key={tier.key}
                    className={cm.cn(
                      cm.sp('p', 5),
                      cm.cornerRadius('2xl'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      'stack-y',
                      cm.spaceBetween(3, 'vertical'),
                    )}
                    data-mol-id={`tier-${tier.key}`}
                  >
                    <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('extrabold'))}>
                      {tier.name}
                    </h3>
                    {tier.prices.map((price) => (
                      <div
                        key={`${tier.key}-${price.period}`}
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'between' }),
                          cm.gap(3),
                        )}
                      >
                        <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
                          {price.price}
                        </span>
                        {price.stripePriceId ? (
                          <button
                            type="button"
                            disabled={billingBusy}
                            onClick={() =>
                              price.stripePriceId && startCheckout(price.stripePriceId)
                            }
                            data-mol-id={`tier-${tier.key}-${price.period}-buy`}
                            className={cm.cn(
                              cm.sp('px', 3),
                              cm.sp('py', 1.5),
                              cm.cornerRadius('full'),
                              cm.textColor('white'),
                              cm.textSize('xs'),
                              cm.fontWeight('bold'),
                              cm.when({ on: 'disabled' }).opacity(50),
                            )}
                            style={{
                              background:
                                'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
                            }}
                          >
                            {billingBusy
                              ? '…'
                              : t('settings.subscription.choose', {}, { defaultValue: 'Choose' })}
                          </button>
                        ) : (
                          <span
                            className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                          >
                            —
                          </span>
                        )}
                      </div>
                    ))}
                  </article>
                ))}
              </div>
              {billingStatus && !billingStatus.isFree ? (
                <button
                  type="button"
                  disabled={billingBusy}
                  onClick={cancelPlan}
                  data-mol-id="cancel-plan"
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('full'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.when({ on: 'disabled' }).opacity(50),
                    cm.alignSelf('start'),
                  )}
                >
                  {billingBusy
                    ? '…'
                    : t('settings.subscription.cancel', {}, { defaultValue: 'Cancel plan' })}
                </button>
              ) : null}

              {/* Danger zone — archive safeguards (per the design; the real
                  destructive lever here is cancelling billing, and it is
                  confirm-safe by construction: cancelling never deletes data) */}
              <section
                className={cm.cn(cm.sp('p', 6), cm.cornerRadius('2xl'), cm.borderWidth(2))}
                style={{ borderColor: 'var(--color-budget-over)' }}
                data-mol-id="danger-zone"
              >
                <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
                  {t(
                    'settings.danger.heading',
                    {},
                    { defaultValue: 'Danger zone & archive safeguards' },
                  )}
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mt', 2),
                  )}
                >
                  {t(
                    'settings.danger.body',
                    {},
                    {
                      defaultValue:
                        'Actions here affect your live guest experience and saved wedding data. Cancelling your plan stops future billing — your guest list, RSVPs, and seating stay intact and read-only. Export or copy anything you need before you go.',
                    },
                  )}
                </p>
                <ul className={cm.cn(cm.stack(2), cm.sp('mt', 3))}>
                  <li className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.textSize('sm'))}>
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}
                      style={{ color: 'var(--color-success)' }}
                      aria-hidden="true"
                    >
                      shield
                    </span>
                    {t(
                      'settings.danger.guestsSafe',
                      {},
                      { defaultValue: 'Guest responses are never deleted by a plan change' },
                    )}
                  </li>
                  <li className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.textSize('sm'))}>
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}
                      style={{ color: 'var(--color-success)' }}
                      aria-hidden="true"
                    >
                      shield
                    </span>
                    {t(
                      'settings.danger.codeSafe',
                      {},
                      { defaultValue: 'Your RSVP code keeps working while any plan is active' },
                    )}
                  </li>
                </ul>
                {billingStatus && !billingStatus.isFree ? (
                  <button
                    type="button"
                    disabled={billingBusy}
                    onClick={cancelPlan}
                    data-mol-id="danger-cancel-plan"
                    className={cm.cn(
                      cm.sp('px', 5),
                      cm.sp('py', 2.5),
                      cm.sp('mt', 4),
                      cm.cornerRadius('full'),
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.textColor('white'),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                    style={{ background: 'var(--color-error)' }}
                  >
                    {t(
                      'settings.danger.cancelCta',
                      {},
                      { defaultValue: 'Cancel plan & archive the suite' },
                    )}
                  </button>
                ) : null}
              </section>
            </>
          ) : null}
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
  )
}

export default Settings
