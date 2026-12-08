import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useForm, useHttpClient, useOptimisticValue, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'

// The Stitch settings design stacks Profile, Payment methods, and Shipping
// addresses on ONE page; Notifications and Language stay as tabs. The legacy
// #payments/#shipping hashes map onto the profile view so old links land on
// the sections they named.
const SECTIONS = ['profile', 'notifications', 'language'] as const
type Section = (typeof SECTIONS)[number]

function parseSection(hash: string): Section {
  const v = hash.replace(/^#/, '')
  if (v === 'payments' || v === 'shipping') return 'profile'
  return (SECTIONS as readonly string[]).includes(v) ? (v as Section) : 'profile'
}

interface MeResponse {
  id?: string
  name?: string | null
  username?: string | null
  email?: string | null
  notifyPrefs?: Record<string, boolean>
}

interface PaymentMethod {
  id: string
  kind: string
  last4: string
  exp: string
  primary: boolean
}

interface ShippingAddress {
  id: string
  label: string
  street: string
  city: string
  region: string
  postal: string
  primary: boolean
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const location = useLocation()
  const navigate = useNavigate()
  const section = parseSection(location.hash)
  const setSection = (next: Section) => {
    navigate({ pathname: '/settings', hash: `#${next}` })
  }
  const [me, setMe] = useState<MeResponse | null>(null)
  const [payments, setPayments] = useState<PaymentMethod[] | null>(null)
  const [addresses, setAddresses] = useState<ShippingAddress[] | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [profileStatus, setProfileStatus] = useState<{
    kind: 'idle' | 'success' | 'error'
    message?: string
  }>({ kind: 'idle' })
  const [name, setName, fillName] = useForm({ defaultValues: { value: '' } }).asState('value')
  const [username, setUsername, fillUsername] = useForm({ defaultValues: { value: '' } }).asState(
    'value',
  )
  const [email, setEmail, fillEmail] = useForm({ defaultValues: { value: '' } }).asState('value')
  const [saving, setSaving] = useState(false)
  const [serverNotifyPrefs, setServerNotifyPrefs] = useState<Record<string, boolean>>({
    outbid: true,
    ending: true,
    won: true,
    new_bid: true,
    sold: true,
    watchlist: true,
    system: true,
  })
  const [notifyStatus, setNotifyStatus] = useState<{
    kind: 'idle' | 'success' | 'error'
    message?: string
  }>({ kind: 'idle' })

  useEffect(() => {
    let cancelled = false
    setMe(null)
    setProfileError(null)
    http
      .get<MeResponse>('/api/me')
      .then((res) => {
        if (cancelled) return
        const body = res.data ?? {}
        setMe(body)
        fillName(body.name ?? '')
        fillUsername(body.username ?? '')
        fillEmail(body.email ?? '')
        if (body.notifyPrefs && Object.keys(body.notifyPrefs).length > 0) {
          setServerNotifyPrefs((prev) => ({ ...prev, ...body.notifyPrefs }))
        }
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setProfileError(
          e instanceof Error
            ? e.message
            : t('nav.couldNotLoadProfile', {}, { defaultValue: 'Could not load profile.' }),
        )
      })
    return () => {
      cancelled = true
    }
  }, [fillEmail, fillName, fillUsername, http, t])

  useEffect(() => {
    if (section !== 'profile' || payments !== null) return
    setPayments([])
  }, [section, payments])

  useEffect(() => {
    if (section !== 'profile' || addresses !== null) return
    setAddresses([])
  }, [section, addresses])

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return
    setSaving(true)
    setProfileStatus({ kind: 'idle' })
    const payload: Record<string, string> = {}
    if (name) payload.name = name
    if (username) payload.username = username
    if (email) payload.email = email
    http
      .patch('/api/me', payload)
      .then(() => {
        setMe((prev) => ({ ...(prev ?? {}), name, username, email }))
        setProfileStatus({
          kind: 'success',
          message: t('common.profileSavedPeriod', {}, { defaultValue: 'Profile saved.' }),
        })
      })
      .catch((err: unknown) => {
        setProfileStatus({
          kind: 'error',
          message:
            err instanceof Error
              ? err.message
              : t('common.couldNotSaveProfile', {}, { defaultValue: 'Could not save profile.' }),
        })
      })
      .finally(() => setSaving(false))
  }

  // Each switch shows its new state at once; saves run one at a time, in order, so a quick
  // second tap is never dropped and an older response never overwrites a newer choice.
  const notifyPrefs = useOptimisticValue<Record<string, boolean>>({
    value: serverNotifyPrefs,
    commit: async (next) => {
      const res = await http.patch<MeResponse>('/api/me', { notifyPrefs: next })
      setNotifyStatus({
        kind: 'success',
        message: t('settings.notifySaved', {}, { defaultValue: 'Preferences saved.' }),
      })
      return { ...next, ...(res.data?.notifyPrefs ?? {}) }
    },
    onError: (err) => {
      setNotifyStatus({
        kind: 'error',
        message:
          err instanceof Error
            ? err.message
            : t('settings.notifyError', {}, { defaultValue: 'Could not save preference.' }),
      })
    },
  })

  const toggleNotify = (key: string) => {
    setNotifyStatus({ kind: 'idle' })
    notifyPrefs.update((current) => ({ ...current, [key]: !current[key] }))
  }

  return (
    <div
      id="top"
      className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('5xl'), cm.mxAuto, cm.stack(8))}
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
          {t('settings.account', {}, { defaultValue: 'Account' })}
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

      <nav
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          // The 4 section tabs overflow a 390px row — scroll horizontally
          // instead of clipping the last tab.
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.overflow('auto', 'x'),
        )}
        aria-label={t('nav.settingsSections', {}, { defaultValue: 'Settings sections' })}
      >
        {SECTIONS.map((s) => {
          const active = s === section
          const label = t(
            `settings.section.${s}`,
            {},
            { defaultValue: s.charAt(0).toUpperCase() + s.slice(1) },
          )
          if (active) {
            return (
              <span
                key={s}
                aria-current="true"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.flexShrink(0),
                  cm.whiteSpace('nowrap'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.borderWidth(2, 'bottom'),
                  cm.textColor('primary'),
                )}
                style={{ borderBottomColor: 'var(--mol-color-primary)' }}
              >
                {label}
              </span>
            )
          }
          return (
            <button
              key={s}
              type="button"
              onClick={() => setSection(s)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.flexShrink(0),
                cm.whiteSpace('nowrap'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.borderWidth(2, 'bottom'),
                cm.transition('colors'),
                cm.textColor('on-surface-variant'),
                cm.borderColor('transparent'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
            >
              {label}
            </button>
          )
        })}
      </nav>

      {section === 'profile' ? (
        <form
          onSubmit={handleSaveProfile}
          className={cm.cn(
            cm.sp('p', 6),
            cm.stack(5),
            cm.cornerRadius('xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('settings.profileHeading', {}, { defaultValue: 'Profile' })}
          </h2>
          {me === null && !profileError ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
              {t('nav.loadingProfile', {}, { defaultValue: 'Loading profile…' })}
            </p>
          ) : profileError ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{profileError}</p>
          ) : (
            <>
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(16),
                    cm.h(16),
                    cm.cornerRadius('full'),
                    cm.textColor('white'),
                    cm.fontWeight('extrabold'),
                    cm.textSize('xl'),
                  )}
                  style={{
                    background:
                      'linear-gradient(135deg, var(--mol-color-primary), var(--color-primary-gradient-end))',
                  }}
                >
                  {(name || username || email || '?').charAt(0).toUpperCase()}
                </div>
                <Link
                  to="/sell/new"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.cornerRadius('full'),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  )}
                >
                  {t('settings.startSelling', {}, { defaultValue: 'Start a listing →' })}
                </Link>
              </div>
              <div
                className={cm.cn(
                  cm.grid({ gap: 'md' }),
                  cm.gridColumns(1),
                  cm.when({ from: 'sm' }).gridColumns(2),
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
                    {t('form.displayName', {}, { defaultValue: 'Display name' })}
                  </span>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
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
                    {t('settings.fieldHandle', {}, { defaultValue: 'Bidder handle' })}
                  </span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                    )}
                  />
                </label>
                <label className={cm.cn(cm.stack(2), cm.when({ from: 'sm' }).columnSpan(2))}>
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
                    onChange={(e) => setEmail(e.target.value)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('lg'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.when({ on: 'focus' }).outline('none'),
                      cm.when({ on: 'focus' }).borderColor('primary'),
                    )}
                  />
                </label>
              </div>
              {profileStatus.message ? (
                <p
                  role="status"
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    profileStatus.kind === 'success'
                      ? cm.cn(cm.textColor('success'), cm.bgColor('success', 10))
                      : cm.cn(cm.textColor('error'), cm.bgColor('error', 10)),
                  )}
                >
                  {profileStatus.message}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={saving}
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.cornerRadius('full'),
                  cm.alignSelf('start'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('white'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
                style={{
                  background:
                    'linear-gradient(135deg, var(--mol-color-primary), var(--color-primary-gradient-end))',
                }}
              >
                {saving
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
              </button>
            </>
          )}
        </form>
      ) : null}

      {/* Payment methods — the Stitch design stacks this card directly under
          the Profile form on the same page. */}
      {section === 'profile' ? (
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.stack(4),
            cm.cornerRadius('xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <header className={cm.flex({ align: 'center', justify: 'between' })}>
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('settings.paymentsHeading', {}, { defaultValue: 'Payment methods' })}
            </h2>
            <Link
              to="/pricing"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('full'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              )}
            >
              {t('settings.addCard', {}, { defaultValue: 'Manage billing →' })}
            </Link>
          </header>
          {payments === null ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
              {t('settings.paymentsLoading', {}, { defaultValue: 'Loading payment methods…' })}
            </p>
          ) : payments.length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
              {t(
                'settings.paymentsEmpty',
                { appName: APP_NAME },
                {
                  defaultValue:
                    'Card details are entered directly on Stripe at checkout — {{appName}} does not store cards in-app. Manage saved cards from your Stripe customer portal via the link above.',
                },
              )}
            </p>
          ) : (
            <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
              {payments.map((p) => (
                <li
                  key={p.id}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('p', 4),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.bgColor('surface-container-low'),
                  )}
                >
                  <div className={cm.flex({ align: 'center', gap: 'md' })}>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(10),
                        cm.h(10),
                        cm.cornerRadius('md'),
                        cm.textColor('white'),
                        cm.fontWeight('bold'),
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                      )}
                      style={{ background: p.kind === 'visa' ? '#1a1f71' : '#eb001b' }}
                    >
                      {p.kind}
                    </span>
                    <div>
                      <p className={cm.cn(cm.fontWeight('bold'), cm.tabularNumbers)}>
                        •••• {p.last4}
                      </p>
                      <p className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
                        {t('settings.expires', { exp: p.exp }, { defaultValue: 'Expires {{exp}}' })}
                      </p>
                    </div>
                  </div>
                  {p.primary ? (
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.cornerRadius('full'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('white'),
                      )}
                      style={{ background: 'var(--color-accent)' }}
                    >
                      {t('settings.primary', {}, { defaultValue: 'Primary' })}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {/* Shipping addresses — same stacked page as the design. */}
      {section === 'profile' ? (
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.stack(4),
            cm.cornerRadius('xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <header className={cm.flex({ align: 'center', justify: 'between' })}>
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('settings.shippingHeading', {}, { defaultValue: 'Shipping addresses' })}
            </h2>
          </header>
          {addresses === null ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
              {t('settings.shippingLoading', {}, { defaultValue: 'Loading addresses…' })}
            </p>
          ) : addresses.length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
              {t(
                'settings.shippingEmpty',
                {},
                {
                  defaultValue:
                    'Shipping addresses are collected on the secure Stripe checkout page when you pay for a won lot. The address you enter there is sent to your seller automatically.',
                },
              )}
            </p>
          ) : (
            <ul
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.gap(3),
              )}
            >
              {addresses.map((a) => (
                <li
                  key={a.id}
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.bgColor('surface-container-low'),
                    'stack-y',
                    cm.spaceBetween(1, 'vertical'),
                  )}
                >
                  <div className={cm.flex({ align: 'center', justify: 'between' })}>
                    <span className={cm.cn(cm.fontWeight('bold'))}>{a.label}</span>
                    {a.primary ? (
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('full'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('white'),
                        )}
                        style={{ background: 'var(--color-accent)' }}
                      >
                        {t('settings.primaryShort', {}, { defaultValue: 'Primary' })}
                      </span>
                    ) : null}
                  </div>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {a.street}
                  </p>
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {a.city}, {a.region} {a.postal}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {section === 'language' ? (
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.stack(4),
            cm.cornerRadius('xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('footer.language', {}, { defaultValue: 'Language' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
            {t(
              'common.chooseTheLanguage',
              {},
              { defaultValue: 'Choose the language used throughout the app.' },
            )}
          </p>
          <LanguagePicker />
        </section>
      ) : null}

      {section === 'notifications' ? (
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.stack(4),
            cm.cornerRadius('xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
          </h2>
          {notifyStatus.message ? (
            <p
              role="status"
              data-testid="notify-status"
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                notifyStatus.kind === 'success'
                  ? cm.cn(cm.textColor('success'), cm.bgColor('success', 10))
                  : cm.cn(cm.textColor('error'), cm.bgColor('error', 10)),
              )}
            >
              {notifyStatus.message}
            </p>
          ) : null}
          <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
            {(['outbid', 'ending', 'won', 'new_bid', 'sold', 'watchlist', 'system'] as const).map(
              (kind) => (
                <li
                  key={kind}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('py', 3),
                  )}
                >
                  <div>
                    <p className={cm.cn(cm.fontWeight('semibold'), cm.textTransform('capitalize'))}>
                      {t(`settings.notify.${kind}`, {}, { defaultValue: kind.replace('_', ' ') })}
                    </p>
                    <p className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
                      {t(
                        `settings.notifyHint.${kind}`,
                        {},
                        { defaultValue: 'Push, email, and in-app alerts.' },
                      )}
                    </p>
                  </div>
                  <label
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.cursor('pointer'),
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(notifyPrefs.value[kind])}
                      onChange={() => toggleNotify(kind)}
                      className={cm.cn(cm.srOnly, 'peer')}
                      aria-label={t(
                        `settings.notifyToggleLabel.${kind}`,
                        {},
                        { defaultValue: `Toggle ${kind} alerts` },
                      )}
                    />
                    <span
                      className={cm.cn(
                        cm.position('relative'),
                        cm.w(11),
                        cm.h(6),
                        cm.cornerRadius('full'),
                        cm.bgColor('outline-variant'),
                        cm.when({ peer: 'checked' }).bgColor('primary'),
                        cm.transition('colors'),
                        cm.when({ part: 'after' }).position('absolute'),
                        cm.when({ part: 'after' }).offset('top', { px: 2 }),
                        cm.when({ part: 'after' }).offset('left', { px: 2 }),
                        cm.when({ part: 'after' }).bgColor('white'),
                        cm.when({ part: 'after' }).cornerRadius('full'),
                        cm.when({ part: 'after' }).h(5),
                        cm.when({ part: 'after' }).w(5),
                        cm.when({ part: 'after' }).transition('all'),
                        cm.when({ peer: 'checked', part: 'after' }).translateX(5),
                      )}
                    />
                  </label>
                </li>
              ),
            )}
          </ul>
        </section>
      ) : null}
      <section
        className={cm.cn(cm.sp('p', 8), cm.bgColor('surface-container-low'), cm.cornerRadius('xl'))}
      >
        <div className={cm.sp('mb', 6)}>
          <h3
            className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.textColor('on-surface'))}
          >
            {t('settings.appearance.title', {}, { defaultValue: 'Appearance' })}
          </h3>
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'settings.appearance.description',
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

export default Settings
