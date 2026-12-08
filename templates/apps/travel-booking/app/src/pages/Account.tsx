import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Switch } from '@molecule/app-ui-react'

import { unwrapSingle } from '../lib/unwrap.js'

const SECTIONS = ['profile', 'wanderClub', 'payments', 'preferences'] as const
type Section = (typeof SECTIONS)[number]

interface PaymentMethod {
  id: string
  brand: 'visa' | 'mastercard' | 'amex' | 'discover'
  last4: string
  isDefault: boolean
}

interface AccountProfile {
  id: string
  email: string | null
  firstName: string
  lastName: string
  phone: string
  loyalty: {
    tier: string
    points: number
    next_tier: string
    next_tier_points: number
    benefits: string[]
  }
  preferences: {
    pushEnabled: boolean
    emailEnabled: boolean
    priceDropAlerts: boolean
  }
  paymentMethods: PaymentMethod[]
}

export function Account() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [section, setSection] = useState<Section>('profile')
  const [profile, setProfile] = useState<AccountProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [savedAt, setSavedAt] = useState<number | null>(null)
  // Two-step inline confirm for card removal — deleting a saved payment
  // method is destructive and must not fire on a single stray click.
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/profile/me')
      .then((res) => {
        if (!cancelled) setProfile(unwrapSingle<AccountProfile>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('nav.failedToLoadProfile', {}, { defaultValue: 'Failed to load profile.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  async function patchProfile(patch: Partial<AccountProfile>) {
    if (!profile) return
    const next = { ...profile, ...patch }
    setProfile(next)
    try {
      const res = await http.patch('/api/profile/me', patch)
      const fresh = unwrapSingle<AccountProfile>(res)
      if (fresh) setProfile(fresh)
      setSavedAt(Date.now())
      track({ name: 'profile.updated', properties: { user_id: profile.id } })
    } catch (error) {
      logError('account.patchProfile', error)
      setProfile(profile)
      setError(t('common.couldNotSaveChanges', {}, { defaultValue: 'Could not save changes.' }))
    }
  }

  async function patchEmail(email: string) {
    if (!profile) return
    const trimmed = email.trim()
    if (!trimmed || trimmed === (profile.email ?? '')) return
    const previous = profile
    setProfile({ ...profile, email: trimmed })
    try {
      await http.patch(`/api/users/${profile.id}`, { email: trimmed })
      setSavedAt(Date.now())
    } catch (error) {
      logError('account.patchEmail', error)
      setProfile(previous)
      setError(t('common.couldNotSaveChanges', {}, { defaultValue: 'Could not save changes.' }))
    }
  }

  async function patchPreferences(prefs: Partial<AccountProfile['preferences']>) {
    if (!profile) return
    const next = { ...profile, preferences: { ...profile.preferences, ...prefs } }
    setProfile(next)
    try {
      const res = await http.patch('/api/profile/me', { preferences: prefs })
      const fresh = unwrapSingle<AccountProfile>(res)
      if (fresh) setProfile(fresh)
      setSavedAt(Date.now())
    } catch (error) {
      logError('account.patchPreferences', error)
      setProfile(profile)
    }
  }

  async function addPaymentMethod() {
    if (!profile) return
    const last4 = String(Math.floor(1000 + Math.random() * 9000))
    try {
      const res = await http.post('/api/profile/payment-methods', {
        brand: 'visa',
        last4,
        setDefault: profile.paymentMethods.length === 0,
      })
      const fresh = unwrapSingle<{ data?: AccountProfile } | AccountProfile>(res)
      const profileFromResp =
        fresh && typeof fresh === 'object' && 'data' in fresh && fresh.data
          ? (fresh.data as AccountProfile)
          : (fresh as AccountProfile)
      if (profileFromResp) setProfile(profileFromResp)
      track({ name: 'payment_method.added', properties: { user_id: profile.id } })
    } catch (error) {
      logError('account.addPaymentMethod', error)
      setError(t('account.addPaymentError', {}, { defaultValue: 'Could not add payment method.' }))
    }
  }

  async function removePayment(paymentId: string) {
    if (!profile) return
    const previous = profile.paymentMethods
    setProfile({ ...profile, paymentMethods: previous.filter((p) => p.id !== paymentId) })
    try {
      const res = await http.delete(`/api/profile/payment-methods/${paymentId}`)
      const fresh = unwrapSingle<{ data?: AccountProfile } | AccountProfile>(res)
      const profileFromResp =
        fresh && typeof fresh === 'object' && 'data' in fresh && fresh.data
          ? (fresh.data as AccountProfile)
          : (fresh as AccountProfile)
      if (profileFromResp) setProfile(profileFromResp)
      setConfirmRemoveId(null)
      track({ name: 'payment_method.removed', properties: { user_id: profile.id } })
    } catch (error) {
      logError('account.removePayment', error)
      setProfile({ ...profile, paymentMethods: previous })
      setError(
        t('account.removePaymentError', {}, { defaultValue: 'Could not remove payment method.' }),
      )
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
            cm.textColor('primary'),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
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
          {t('settings.account', {}, { defaultValue: 'Account' })}
        </h1>
        {savedAt ? (
          <p
            data-testid="account-saved"
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mt', 2),
              cm.textColor('success'),
              cm.fontWeight('semibold'),
            )}
          >
            {t('common.savedPeriod', {}, { defaultValue: 'Saved.' })}
          </p>
        ) : null}
        {error ? (
          <p
            data-testid="account-error"
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mt', 2),
              cm.textColor('error'),
              cm.fontWeight('semibold'),
            )}
          >
            {error}
          </p>
        ) : null}
      </header>

      {loading || !profile ? (
        <p className={cm.cn(cm.sp('py', 12), cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : (
        <div className={cm.cn(cm.display('grid'), cm.gridColumns(12), cm.gap(8))}>
          <aside className={cm.cn(cm.columnSpan(12), cm.when({ from: 'md' }).columnSpan(3))}>
            <nav
              className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}
              aria-label={t('account.navLabel', {}, { defaultValue: 'Account sections' })}
            >
              {SECTIONS.map((s) => {
                const isActive = section === s
                const labels: Record<Section, string> = {
                  profile: 'Profile',
                  wanderClub: 'Wander Club',
                  payments: 'Payment methods',
                  preferences: 'Preferences',
                }
                return (
                  <button
                    key={s}
                    type="button"
                    data-testid={`account-section-${s}`}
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
                        ? cm.cn(cm.bgColor('primary-container'), cm.textColor('primary'))
                        : cm.cn(
                            cm.textColor('on-surface'),
                            cm.when({ on: 'hover' }).bgColor('surface-container'),
                          ),
                    )}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    {t(`account.section.${s}`, {}, { defaultValue: labels[s] })}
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
              <ProfileSection profile={profile} onPatch={patchProfile} onPatchEmail={patchEmail} />
            )}

            {section === 'wanderClub' && (
              <section
                data-testid="account-wander-club"
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.cornerRadius({ rem: 2 }),
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.textColor('white'),
                  cm.position('relative'),
                  cm.overflow('hidden'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w(48),
                    cm.h(48),
                    cm.roundedFull,
                    cm.position('absolute'),
                    cm.offset('right', -16),
                    cm.offset('bottom', -16),
                    cm.bgColor('accent', 40),
                    cm.blur('3xl'),
                  )}
                  aria-hidden="true"
                />
                <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing({ em: 0.25 }),
                    )}
                  >
                    {t('account.loyalty.tier', {}, { defaultValue: 'Current tier' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('5xl'),
                      cm.fontWeight('extrabold'),
                      cm.sp('mt', 2),
                      cm.letterSpacing('tight'),
                    )}
                    style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
                  >
                    {profile.loyalty.tier}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.sp('mt', 2),
                      cm.textColor('white', 85),
                      cm.tabularNumbers,
                    )}
                  >
                    {t(
                      'account.loyalty.pointsTowardNext',
                      {
                        points: profile.loyalty.points.toLocaleString(),
                        next: profile.loyalty.next_tier_points.toLocaleString(),
                        nextTier: profile.loyalty.next_tier,
                      },
                      { defaultValue: '{{points}} of {{next}} miles to {{nextTier}}' },
                    )}
                  </p>
                  <div
                    className={cm.cn(
                      cm.sp('mt', 4),
                      cm.h(2),
                      cm.w('full'),
                      cm.bgColor('surface', 20),
                      cm.cornerRadius('full'),
                      cm.overflow('hidden'),
                    )}
                  >
                    <div
                      data-testid="loyalty-progress"
                      className={cm.cn(cm.h('full'), cm.bgColor('accent'))}
                      style={{
                        width: `${Math.min(100, Math.round((profile.loyalty.points / profile.loyalty.next_tier_points) * 100))}%`,
                      }}
                      aria-hidden="true"
                    />
                  </div>
                  <ul className={cm.cn(cm.sp('mt', 6), cm.flex({ direction: 'col', gap: 'sm' }))}>
                    {profile.loyalty.benefits.map((b) => (
                      <li
                        key={b}
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 'sm' }),
                          cm.textSize('sm'),
                          cm.textColor('white'),
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textColor('accent'))}
                          aria-hidden="true"
                          style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                          check_circle
                        </span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>
            )}

            {section === 'payments' && (
              <section className={cm.spaceBetween(3, 'vertical')}>
                <h2
                  className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}
                  style={{ fontFamily: '"DM Sans", -apple-system, sans-serif' }}
                >
                  {t('account.payments.heading', {}, { defaultValue: 'Payment methods' })}
                </h2>
                {profile.paymentMethods.length === 0 ? (
                  <p
                    className={cm.cn(
                      cm.sp('p', 5),
                      cm.bgColor('surface'),
                      cm.cornerRadius('2xl'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'account.payments.empty',
                      {},
                      { defaultValue: 'No payment methods saved yet.' },
                    )}
                  </p>
                ) : null}
                {profile.paymentMethods.map((p) => (
                  <div
                    key={p.id}
                    data-testid={`account-payment-${p.id}`}
                    className={cm.cn(
                      cm.sp('p', 5),
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.bgColor('surface'),
                      cm.cornerRadius('2xl'),
                      cm.shadow('sm'),
                      cm.accentCard({ tone: 'primary' }),
                    )}
                  >
                    <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                        aria-hidden="true"
                      >
                        credit_card
                      </span>
                      <p className={cm.fontWeight('semibold')}>
                        {p.brand.toUpperCase()} •••• {p.last4}
                        {p.isDefault ? (
                          <span
                            className={cm.cn(
                              cm.sp('ml', 2),
                              cm.sp('px', 2),
                              cm.sp('py', 1),
                              cm.textSize('xs'),
                              cm.fontWeight('bold'),
                              cm.cornerRadius('full'),
                              cm.bgColor('primary-container'),
                              cm.textColor('primary'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('widest'),
                            )}
                          >
                            {t('account.defaultBadge', {}, { defaultValue: 'Default' })}
                          </span>
                        ) : null}
                      </p>
                    </div>
                    {confirmRemoveId === p.id ? (
                      <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveId(null)}
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('semibold'),
                            cm.textColor('on-surface-variant'),
                            cm.when({ on: 'hover' }).textDecoration('underline'),
                          )}
                        >
                          {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                        </button>
                        <button
                          type="button"
                          data-testid={`account-payment-remove-${p.id}`}
                          onClick={() => removePayment(p.id)}
                          className={cm.cn(
                            cm.sp('px', 3),
                            cm.sp('py', 2),
                            cm.textSize('sm'),
                            cm.fontWeight('bold'),
                            cm.cornerRadius('lg'),
                            cm.bgColor('error'),
                            cm.textColor('on-error'),
                            cm.when({ on: 'hover' }).opacity(90),
                          )}
                        >
                          {t('account.confirmRemove', {}, { defaultValue: 'Confirm remove' })}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-testid={`account-payment-arm-${p.id}`}
                        onClick={() => setConfirmRemoveId(p.id)}
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textColor('primary'),
                          cm.when({ on: 'hover' }).textDecoration('underline'),
                        )}
                      >
                        {t('common.remove', {}, { defaultValue: 'Remove' })}
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  data-testid="account-add-payment"
                  onClick={addPaymentMethod}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.borderWidth(),
                    cm.borderStyle('dashed'),
                    cm.borderColor('outline'),
                    cm.cornerRadius('2xl'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.w('full'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  + {t('account.addPaymentCta', {}, { defaultValue: 'Add payment method' })}
                </button>
              </section>
            )}

            {section === 'preferences' && (
              <PreferencesSection preferences={profile.preferences} onPatch={patchPreferences} />
            )}
          </main>
        </div>
      )}
    </div>
  )
}

function ProfileSection({
  profile,
  onPatch,
  onPatchEmail,
}: {
  profile: AccountProfile
  onPatch: (patch: Partial<AccountProfile>) => Promise<void>
  onPatchEmail: (email: string) => Promise<void>
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [firstName, setFirstName] = useState(profile.firstName)
  const [lastName, setLastName] = useState(profile.lastName)
  const [email, setEmail] = useState(profile.email ?? '')
  const [phone, setPhone] = useState(profile.phone)

  return (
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
        {t('nav.profile', {}, { defaultValue: 'Profile' })}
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
          id="account-first-name"
          label={t('form.firstName', {}, { defaultValue: 'First name' })}
          value={firstName}
          onChange={setFirstName}
          onBlur={() => firstName !== profile.firstName && onPatch({ firstName })}
        />
        <Field
          id="account-last-name"
          label={t('form.lastName', {}, { defaultValue: 'Last name' })}
          value={lastName}
          onChange={setLastName}
          onBlur={() => lastName !== profile.lastName && onPatch({ lastName })}
        />
        <Field
          id="account-email"
          label={t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
          value={email}
          onChange={setEmail}
          onBlur={() => email.trim() !== (profile.email ?? '') && onPatchEmail(email)}
          type="email"
        />
        <Field
          id="account-phone"
          label={t('form.phone', {}, { defaultValue: 'Phone' })}
          value={phone}
          onChange={setPhone}
          onBlur={() => phone !== profile.phone && onPatch({ phone })}
          type="tel"
        />
      </div>
    </section>
  )
}

function Field({
  id,
  label,
  value,
  onChange,
  onBlur,
  type = 'text',
  readOnly = false,
}: {
  id?: string
  label: string
  value: string
  onChange: (v: string) => void
  onBlur?: () => void
  type?: string
  readOnly?: boolean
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
        id={id}
        type={type}
        value={value}
        readOnly={readOnly}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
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

function PreferencesSection({
  preferences,
  onPatch,
}: {
  preferences: AccountProfile['preferences']
  onPatch: (prefs: Partial<AccountProfile['preferences']>) => Promise<void>
}) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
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
      <Switch
        testId="pref-push"
        label={t('settings.pushNotifications', {}, { defaultValue: 'Push notifications' })}
        checked={preferences.pushEnabled}
        onChange={(e) => onPatch({ pushEnabled: (e.target as HTMLInputElement).checked })}
      />
      <Switch
        testId="pref-email"
        label={t('account.preferences.email', {}, { defaultValue: 'Email updates' })}
        checked={preferences.emailEnabled}
        onChange={(e) => onPatch({ emailEnabled: (e.target as HTMLInputElement).checked })}
      />
      <Switch
        testId="pref-price-drops"
        label={t(
          'account.preferences.priceDrops',
          {},
          { defaultValue: 'Price-drop alerts on saved properties' },
        )}
        checked={preferences.priceDropAlerts}
        onChange={(e) => onPatch({ priceDropAlerts: (e.target as HTMLInputElement).checked })}
      />
    </section>
  )
}
