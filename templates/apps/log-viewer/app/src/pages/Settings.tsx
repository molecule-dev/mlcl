/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { BRAND_COLOR } from '../branding.js'

const SECTIONS = ['account', 'retention', 'language', 'billing'] as const
type Section = (typeof SECTIONS)[number]

interface BillingTier {
  key: string
  name: string
  prices: { period: string; price: string; stripePriceId: string | null }[]
  limits?: {
    maxLogs?: number
    maxSavedSearches?: number
    maxSources?: number
    retentionDays?: number
  }
}

interface BillingStatus {
  planKey?: string
  category?: string
  name?: string
  isFree?: boolean
  limits?: {
    maxLogs?: number
    maxSavedSearches?: number
    maxSources?: number
    retentionDays?: number
  }
}

interface AppPrefs {
  hotRetentionDays: number
  coldRetentionDays: number
}

const DEFAULT_PREFS: AppPrefs = { hotRetentionDays: 30, coldRetentionDays: 365 }

/** 999,999 is the tier ladder's "unlimited" sentinel (see api/src/tiers.ts). */
function fmtLimit(n: number | undefined): string {
  if (n == null) return '—'
  if (n >= 999_999) return '∞'
  return n.toLocaleString()
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user, setUser } = useAuth<UserProfile>()
  const navigate = useNavigate()
  const [section, setSection] = useState<Section>('account')

  // ----- account -----
  const [name, setName, fillName] = useForm({
    defaultValues: { value: user?.name ?? '' },
    resetKey: JSON.stringify([user?.id]),
  }).asState('value')
  const [email, setEmail, fillEmail] = useForm({
    defaultValues: { value: user?.email ?? '' },
    resetKey: JSON.stringify([user?.id]),
  }).asState('value')
  const [accountSaving, setAccountSaving] = useState(false)
  const [accountError, setAccountError] = useState<string | null>(null)
  const [accountSaved, setAccountSaved] = useState(false)
  // The platform user resource requires the CURRENT PASSWORD to change the
  // email address (account-takeover defense). Collect it only when the
  // email actually differs from the signed-in one.
  const [currentPassword, setCurrentPassword] = useState('')
  const emailChanged = !!user?.email && email !== user.email

  useEffect(() => {
    fillName(user?.name ?? '')
    fillEmail(user?.email ?? '')
  }, [user?.id, user?.name, user?.email, fillName, fillEmail])

  async function saveAccount(e: React.FormEvent) {
    e.preventDefault()
    if (!user?.id) return
    if (emailChanged && !currentPassword) {
      setAccountError(
        t(
          'settings.account.currentPasswordRequired',
          {},
          { defaultValue: 'Enter your current password to change your email.' },
        ),
      )
      return
    }
    setAccountSaving(true)
    setAccountError(null)
    setAccountSaved(false)
    try {
      const res = await http.patch<{ data?: UserProfile } | UserProfile>(`/api/users/${user.id}`, {
        name,
        email,
        ...(emailChanged ? { currentPassword } : {}),
      })
      const body = (res as { data?: { data?: UserProfile } | UserProfile }).data
      const updated =
        body && typeof body === 'object' && 'data' in body
          ? (body as { data?: UserProfile }).data
          : (body as UserProfile | undefined)
      if (updated && updated.id) {
        setUser({ ...(user as UserProfile), ...updated })
      } else {
        setUser({ ...(user as UserProfile), name, email })
      }
      setCurrentPassword('')
      setAccountSaved(true)
      setTimeout(() => setAccountSaved(false), 2500)
    } catch (err) {
      setAccountError(
        err instanceof Error
          ? err.message
          : t('settings.account.error', {}, { defaultValue: 'Failed to update account.' }),
      )
    } finally {
      setAccountSaving(false)
    }
  }

  // ----- retention prefs -----
  // Persisted via the app's own server-side channel (GET/PATCH
  // /api/preferences). The platform user resource never returns
  // `oauthData` on reads, so prefs kept there silently reset on reload.
  const [prefs, setPrefs, fillPrefs] = useForm<AppPrefs>({
    defaultValues: DEFAULT_PREFS as AppPrefs,
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState()
  const [prefsLoading, setPrefsLoading] = useState(true)
  const [prefsSaving, setPrefsSaving] = useState(false)
  const [prefsError, setPrefsError] = useState<string | null>(null)
  const [prefsSaved, setPrefsSaved] = useState(false)

  useEffect(() => {
    let cancelled = false
    setPrefsLoading(true)
    http
      .get<{ hot_retention_days?: number; cold_retention_days?: number }>('/api/preferences')
      .then((res) => {
        if (cancelled) return
        const body = (res as { data?: Record<string, unknown> }).data ?? res
        const row = (body as { data?: Record<string, unknown> }).data ?? body
        fillPrefs({
          hotRetentionDays:
            typeof (row as { hot_retention_days?: number }).hot_retention_days === 'number'
              ? (row as { hot_retention_days: number }).hot_retention_days
              : DEFAULT_PREFS.hotRetentionDays,
          coldRetentionDays:
            typeof (row as { cold_retention_days?: number }).cold_retention_days === 'number'
              ? (row as { cold_retention_days: number }).cold_retention_days
              : DEFAULT_PREFS.coldRetentionDays,
        })
      })
      .catch(() => {
        // Defaults are fine when the channel is unavailable — never block
        // the form, but keep the load state honest.
        if (!cancelled) fillPrefs(DEFAULT_PREFS)
      })
      .finally(() => {
        if (!cancelled) setPrefsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, fillPrefs])

  async function savePrefs(e: React.FormEvent) {
    e.preventDefault()
    setPrefsSaving(true)
    setPrefsError(null)
    setPrefsSaved(false)
    try {
      await http.patch('/api/preferences', {
        hot_retention_days: prefs.hotRetentionDays,
        cold_retention_days: prefs.coldRetentionDays,
      })
      setPrefsSaved(true)
      setTimeout(() => setPrefsSaved(false), 2500)
    } catch (err) {
      setPrefsError(
        err instanceof Error
          ? err.message
          : t(
              'settings.retention.error',
              {},
              { defaultValue: 'Failed to save retention preferences.' },
            ),
      )
    } finally {
      setPrefsSaving(false)
    }
  }

  // ----- billing -----
  const [billing, setBilling] = useState<BillingStatus | null>(null)
  const [tiers, setTiers] = useState<BillingTier[]>([])
  const [billingError, setBillingError] = useState<string | null>(null)
  const [checkoutPending, setCheckoutPending] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      http.get<BillingStatus>('/api/billing/status'),
      http.get<{ data: BillingTier[] }>('/api/billing/tiers'),
    ])
      .then(([statusRes, tiersRes]) => {
        if (cancelled) return
        const statusBody =
          (statusRes as { data?: BillingStatus }).data ?? (statusRes as unknown as BillingStatus)
        const tiersInner = (
          tiersRes as unknown as { data?: { data?: BillingTier[] } | BillingTier[] }
        ).data
        const tiersBody = Array.isArray(tiersInner)
          ? tiersInner
          : Array.isArray((tiersInner as { data?: BillingTier[] } | undefined)?.data)
            ? (tiersInner as { data: BillingTier[] }).data
            : []
        setBilling(statusBody)
        setTiers(tiersBody)
      })
      .catch(() => {
        if (!cancelled)
          setBillingError(
            t('settings.billing.error', {}, { defaultValue: 'Failed to load billing.' }),
          )
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  async function checkoutWith(priceId: string) {
    setCheckoutPending(priceId)
    setBillingError(null)
    track({ name: 'checkout.started', properties: { price_id: priceId } })
    try {
      const res = await http.post<{ checkoutUrl?: string }>(`/api/billing/checkout`, { priceId })
      const body =
        (res as { data?: { checkoutUrl?: string } }).data ??
        (res as unknown as { checkoutUrl?: string })
      const url = body?.checkoutUrl
      if (!url)
        throw new Error(
          t('settings.billing.noUrl', {}, { defaultValue: 'No checkout URL returned.' }),
        )
      window.location.assign(url)
    } catch (err) {
      setBillingError(
        err instanceof Error
          ? err.message
          : t('settings.billing.error', {}, { defaultValue: 'Checkout failed.' }),
      )
    } finally {
      setCheckoutPending(null)
    }
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))}>
      <header className={cm.cn(cm.sp('mb', 6))}>
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('mb', 2),
          )}
          style={{ color: BRAND_COLOR }}
        >
          {t('settings.eyebrow', {}, { defaultValue: '$ signalink settings' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
      </header>

      <div className={cm.grid({ cols: 12, gap: 'lg' })}>
        <aside className={cm.cn(cm.columnSpan(12), cm.when({ from: 'md' }).columnSpan(3))}>
          <nav
            className={cm.cn(cm.spaceBetween(1, 'vertical'))}
            aria-label={t('nav.settingsSections', {}, { defaultValue: 'Settings sections' })}
          >
            {SECTIONS.map((s) => {
              const isActive = section === s
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSection(s)}
                  data-mol-id={`settings-tab-${s}`}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.display('block'),
                    cm.w('full'),
                    cm.textAlign('left'),
                    cm.cornerRadius('md'),
                    cm.fontFamily('mono'),
                    isActive
                      ? cm.cn(cm.bgColor('primary-container'), cm.textColor('primary'))
                      : cm.cn(
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                          cm.when({ on: 'hover' }).textColor('on-surface'),
                        ),
                  )}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {t(
                    `settings.section.${s}`,
                    {},
                    { defaultValue: s.charAt(0).toUpperCase() + s.slice(1) },
                  )}
                </button>
              )
            })}
          </nav>
        </aside>

        <main
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'md' }).columnSpan(9),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          {section === 'account' ? (
            <form
              onSubmit={saveAccount}
              data-mol-id="settings-account-form"
              className={cm.cn(
                cm.cornerRadius('xl'),
                cm.sp('p', 6),
                cm.spaceBetween(5, 'vertical'),
              )}
              style={{
                backgroundColor: 'var(--color-surface-container)',
                border: '1px solid var(--color-border)',
              }}
            >
              <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
                {t('settings.account.heading', {}, { defaultValue: 'Account' })}
              </h2>
              <div>
                <label
                  htmlFor="settings-name"
                  className={cm.cn(
                    cm.display('block'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.sp('mb', 2),
                    cm.fontFamily('mono'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('form.displayName', {}, { defaultValue: 'Display name' })}
                </label>
                <input
                  id="settings-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('py', 2.5),
                    cm.sp('px', 3),
                    cm.cornerRadius('md'),
                    cm.fontFamily('mono'),
                    cm.textSize('sm'),
                  )}
                  style={{
                    backgroundColor: 'var(--color-input-background)',
                    border: '1px solid var(--color-border)',
                    color: 'var(--color-severity-debug-light)',
                  }}
                />
              </div>
              <div>
                <label
                  htmlFor="settings-email"
                  className={cm.cn(
                    cm.display('block'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.sp('mb', 2),
                    cm.fontFamily('mono'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('auth.forgotPassword.email', {}, { defaultValue: 'Email' })}
                </label>
                <input
                  id="settings-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('py', 2.5),
                    cm.sp('px', 3),
                    cm.cornerRadius('md'),
                    cm.fontFamily('mono'),
                    cm.textSize('sm'),
                  )}
                  style={{
                    backgroundColor: 'var(--color-input-background)',
                    border: '1px solid var(--color-border)',
                    color: 'var(--color-severity-debug-light)',
                  }}
                />
              </div>
              {emailChanged ? (
                <div>
                  <label
                    htmlFor="settings-current-password"
                    className={cm.cn(
                      cm.display('block'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.sp('mb', 2),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'settings.account.currentPassword',
                      {},
                      { defaultValue: 'Current password (required to change email)' },
                    )}
                  </label>
                  <input
                    id="settings-current-password"
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required={emailChanged}
                    data-mol-id="settings-account-current-password"
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('py', 2.5),
                      cm.sp('px', 3),
                      cm.cornerRadius('md'),
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                    )}
                    style={{
                      backgroundColor: 'var(--color-input-background)',
                      border: '1px solid var(--color-border)',
                      color: 'var(--color-severity-debug-light)',
                    }}
                  />
                </div>
              ) : null}
              {accountError ? (
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{accountError}</p>
              ) : null}
              {accountSaved ? (
                <p className={cm.cn(cm.textSize('sm'))} style={{ color: BRAND_COLOR }}>
                  {t('settings.account.saved', {}, { defaultValue: 'Account saved.' })}
                </p>
              ) : null}
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('end'),
                  cm.gap(3),
                )}
              >
                <button
                  type="submit"
                  disabled={accountSaving || !user?.id}
                  data-mol-id="settings-account-save"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.cornerRadius('md'),
                    cm.fontFamily('mono'),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                  style={{ backgroundColor: BRAND_COLOR, color: 'var(--color-background)' }}
                >
                  {accountSaving
                    ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                    : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
                </button>
              </div>
            </form>
          ) : null}

          {section === 'retention' ? (
            <form
              onSubmit={savePrefs}
              data-mol-id="settings-retention-form"
              className={cm.cn(
                cm.cornerRadius('xl'),
                cm.sp('p', 6),
                cm.spaceBetween(4, 'vertical'),
              )}
              style={{
                backgroundColor: 'var(--color-surface-container)',
                border: '1px solid var(--color-border)',
              }}
            >
              <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
                {t('settings.retention.heading', {}, { defaultValue: 'Retention' })}
              </h2>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'settings.retention.body',
                  {},
                  { defaultValue: 'Default per-stream retention. Override on a per-stream basis.' },
                )}
              </p>
              <div className={cm.cn(cm.display('grid'), cm.gridColumns(2), cm.gap(4))}>
                <div>
                  <label
                    htmlFor="settings-hot-retention"
                    className={cm.cn(
                      cm.display('block'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.sp('mb', 2),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('settings.retention.hot', {}, { defaultValue: 'Hot retention (days)' })}
                  </label>
                  <input
                    id="settings-hot-retention"
                    type="number"
                    min={1}
                    max={3650}
                    disabled={prefsLoading}
                    value={prefs.hotRetentionDays}
                    onChange={(e) =>
                      setPrefs({ ...prefs, hotRetentionDays: Number(e.target.value) })
                    }
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('py', 2.5),
                      cm.sp('px', 3),
                      cm.cornerRadius('md'),
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                    )}
                    style={{
                      backgroundColor: 'var(--color-input-background)',
                      border: '1px solid var(--color-border)',
                      color: 'var(--color-severity-debug-light)',
                    }}
                  />
                </div>
                <div>
                  <label
                    htmlFor="settings-cold-retention"
                    className={cm.cn(
                      cm.display('block'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.sp('mb', 2),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('settings.retention.cold', {}, { defaultValue: 'Cold retention (days)' })}
                  </label>
                  <input
                    id="settings-cold-retention"
                    type="number"
                    min={1}
                    max={3650}
                    disabled={prefsLoading}
                    value={prefs.coldRetentionDays}
                    onChange={(e) =>
                      setPrefs({ ...prefs, coldRetentionDays: Number(e.target.value) })
                    }
                    className={cm.cn(
                      cm.w('full'),
                      cm.sp('py', 2.5),
                      cm.sp('px', 3),
                      cm.cornerRadius('md'),
                      cm.fontFamily('mono'),
                      cm.textSize('sm'),
                    )}
                    style={{
                      backgroundColor: 'var(--color-input-background)',
                      border: '1px solid var(--color-border)',
                      color: 'var(--color-severity-debug-light)',
                    }}
                  />
                </div>
              </div>
              {prefsError ? (
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{prefsError}</p>
              ) : null}
              {prefsSaved ? (
                <p className={cm.cn(cm.textSize('sm'))} style={{ color: BRAND_COLOR }}>
                  {t(
                    'settings.retention.saved',
                    {},
                    { defaultValue: 'Retention preferences saved.' },
                  )}
                </p>
              ) : null}
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('end'),
                  cm.gap(3),
                )}
              >
                <button
                  type="submit"
                  disabled={prefsSaving}
                  data-mol-id="settings-retention-save"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.cornerRadius('md'),
                    cm.fontFamily('mono'),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                  style={{ backgroundColor: BRAND_COLOR, color: 'var(--color-background)' }}
                >
                  {prefsSaving
                    ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                    : t('settings.retention.save', {}, { defaultValue: 'Save retention' })}
                </button>
              </div>
            </form>
          ) : null}

          {section === 'language' ? (
            <section
              data-mol-id="settings-language"
              className={cm.cn(
                cm.cornerRadius('xl'),
                cm.sp('p', 6),
                cm.spaceBetween(4, 'vertical'),
              )}
              style={{
                backgroundColor: 'var(--color-surface-container)',
                border: '1px solid var(--color-border)',
              }}
            >
              <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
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
          ) : null}

          {section === 'billing' ? (
            <section
              data-mol-id="settings-billing"
              className={cm.cn(
                cm.cornerRadius('xl'),
                cm.sp('p', 6),
                cm.spaceBetween(5, 'vertical'),
              )}
              style={{
                backgroundColor: 'var(--color-surface-container)',
                border: '1px solid var(--color-border)',
              }}
            >
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('between'),
                )}
              >
                <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
                  {t('settings.billing', {}, { defaultValue: 'Billing' })}
                </h2>
                <button
                  type="button"
                  onClick={() => navigate('/pricing')}
                  data-mol-id="settings-billing-pricing"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.cornerRadius('md'),
                    cm.fontFamily('mono'),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  )}
                >
                  {t('settings.billing.viewPricing', {}, { defaultValue: 'View all plans' })}
                </button>
              </div>
              <div>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t('nav.currentPlan', {}, { defaultValue: 'Current plan' })}
                </p>
                <p
                  className={cm.cn(
                    cm.sp('mt', 1),
                    cm.fontFamily('mono'),
                    cm.textSize('2xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tighter'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {billing?.name ?? '—'}
                </p>
                {billing?.limits ? (
                  <p
                    className={cm.cn(
                      cm.sp('mt', 1),
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'settings.billing.limits',
                      {
                        logs: fmtLimit(billing.limits.maxLogs),
                        sources: fmtLimit(billing.limits.maxSources),
                        saved: fmtLimit(billing.limits.maxSavedSearches),
                        retention: billing.limits.retentionDays
                          ? `${billing.limits.retentionDays}d`
                          : '∞',
                      },
                      {
                        defaultValue:
                          '{{logs}} logs · {{sources}} streams · {{saved}} saved searches · {{retention}} retention',
                      },
                    )}
                  </p>
                ) : null}
              </div>
              {billingError ? (
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{billingError}</p>
              ) : null}
              {tiers.length > 0 ? (
                <ul
                  className={cm.cn(
                    cm.display('grid'),
                    cm.gap(3),
                    cm.gridColumns(1),
                    cm.when({ from: 'md' }).gridColumns(3),
                  )}
                >
                  {tiers.map((tier) => {
                    const monthly = tier.prices.find((p) => p.period === 'month')
                    // `/billing/status` returns the entitlements planKey
                    // ('free' | 'stripeMonthly' | …) while tiers use category
                    // keys ('free' | 'pro' | 'team') — match on category so
                    // paid plans light up their card too.
                    const isCurrent = (billing?.category ?? billing?.planKey) === tier.key
                    return (
                      <li
                        key={tier.key}
                        className={cm.cn(cm.cornerRadius('md'), cm.sp('p', 4))}
                        style={{
                          backgroundColor: 'var(--color-input-background)',
                          border: `1px solid ${isCurrent ? BRAND_COLOR : 'var(--color-border)'}`,
                        }}
                      >
                        <p
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize('sm'),
                            cm.fontWeight('bold'),
                            cm.textColor('on-surface'),
                          )}
                        >
                          {tier.name}
                        </p>
                        <p
                          className={cm.cn(
                            cm.sp('mt', 1),
                            cm.fontFamily('mono'),
                            cm.textSize('xs'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {monthly ? monthly.price : '—'}
                        </p>
                        {monthly?.stripePriceId && !isCurrent ? (
                          <button
                            type="button"
                            onClick={() => checkoutWith(monthly.stripePriceId as string)}
                            disabled={checkoutPending === monthly.stripePriceId}
                            data-mol-id={`settings-billing-checkout-${tier.key}`}
                            className={cm.cn(
                              cm.sp('mt', 3),
                              cm.w('full'),
                              cm.sp('px', 3),
                              cm.sp('py', 1.5),
                              cm.cornerRadius('md'),
                              cm.fontFamily('mono'),
                              cm.textSize('xs'),
                              cm.fontWeight('bold'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('widest'),
                              cm.when({ on: 'hover' }).opacity(90),
                              cm.when({ on: 'disabled' }).opacity(50),
                            )}
                            style={{
                              backgroundColor: BRAND_COLOR,
                              color: 'var(--color-background)',
                            }}
                          >
                            {checkoutPending === monthly.stripePriceId
                              ? t(
                                  'settings.billing.checkoutSubmitting',
                                  {},
                                  { defaultValue: 'Redirecting…' },
                                )
                              : t(
                                  'settings.billing.upgrade',
                                  { tier: tier.name },
                                  { defaultValue: 'Upgrade to {{tier}}' },
                                )}
                          </button>
                        ) : (
                          <p
                            className={cm.cn(
                              cm.sp('mt', 3),
                              cm.fontFamily('mono'),
                              cm.textSize({ px: 10 }),
                              cm.fontWeight('black'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('widest'),
                            )}
                            style={{
                              color: isCurrent ? BRAND_COLOR : 'var(--color-text-secondary)',
                            }}
                          >
                            {isCurrent
                              ? t('nav.currentPlan', {}, { defaultValue: 'Current plan' })
                              : t(
                                  'settings.billing.contactSales',
                                  {},
                                  { defaultValue: 'Contact sales' },
                                )}
                          </p>
                        )}
                      </li>
                    )
                  })}
                </ul>
              ) : null}
            </section>
          ) : null}

          <section
            data-mol-id="settings-appearance"
            className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 6), cm.spaceBetween(4, 'vertical'))}
            style={{
              backgroundColor: 'var(--color-surface-container)',
              border: '1px solid var(--color-border)',
            }}
          >
            <div>
              <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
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
        </main>
      </div>
    </div>
  )
}
