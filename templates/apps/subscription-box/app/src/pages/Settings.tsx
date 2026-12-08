import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import {
  useAuth,
  useForm,
  useHttpClient,
  useOptimisticValue,
  useTranslation,
} from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton, LanguagePicker, Switch, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { type ApiSubscription, unwrapSingle } from '../lib/api.js'

interface PreferenceToggle {
  id: string
  labelKey: string
  labelDefault: string
  descriptionKey: string
  descriptionDefault: string
  defaultEnabled: boolean
}

const notificationPreferences: PreferenceToggle[] = [
  {
    id: 'shipment_updates',
    labelKey: 'settings.notifications.shipment.label',
    labelDefault: 'Shipment updates',
    descriptionKey: 'settings.notifications.shipment.description',
    descriptionDefault: 'Picked up, in transit, and delivered emails for every box.',
    defaultEnabled: true,
  },
  {
    id: 'box_curated',
    labelKey: 'settings.notifications.box.label',
    labelDefault: 'New edition previews',
    descriptionKey: 'settings.notifications.box.description',
    descriptionDefault: 'Get a peek of next month\u2019s curation 7 days before it ships.',
    defaultEnabled: true,
  },
  {
    id: 'renewal_reminder',
    labelKey: 'settings.notifications.renewal.label',
    labelDefault: 'Renewal reminders',
    descriptionKey: 'settings.notifications.renewal.description',
    descriptionDefault: 'A heads-up 3 days before your card is charged.',
    defaultEnabled: false,
  },
  {
    id: 'curator_letters',
    labelKey: 'settings.notifications.letters.label',
    labelDefault: 'Curator letters',
    descriptionKey: 'settings.notifications.letters.description',
    descriptionDefault: 'A monthly long-form note from this month\u2019s guest curator.',
    defaultEnabled: true,
  },
]

interface SubscriptionPreferences {
  address?: string
  notifications?: Record<string, boolean>
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user, setUser } = useAuth()
  const http = useHttpClient()

  const userId = user?.id ? String(user.id) : null

  const [name, setName, fillName] = useForm({
    defaultValues: { value: user?.name ?? '' },
  }).asState('value')
  const [email, setEmail, fillEmail] = useForm({
    defaultValues: { value: user?.email ?? '' },
  }).asState('value')
  const [address, setAddress, fillAddress] = useForm({ defaultValues: { value: '' } }).asState(
    'value',
  )
  const [serverPrefs, setServerPrefs] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(notificationPreferences.map((p) => [p.id, p.defaultEnabled])),
  )
  const [subscription, setSubscription] = useState<ApiSubscription | null>(null)
  const [profileFeedback, setProfileFeedback] = useState<string | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [addressFeedback, setAddressFeedback] = useState<string | null>(null)
  const [addressError, setAddressError] = useState<string | null>(null)
  const [pauseFeedback, setPauseFeedback] = useState<string | null>(null)
  const [pauseError, setPauseError] = useState<string | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingAddress, setSavingAddress] = useState(false)
  const [pausing, setPausing] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [savingPrefs, setSavingPrefs] = useState(false)

  useEffect(() => {
    if (user) {
      fillName(user.name ?? '')
      fillEmail(user.email ?? '')
    }
  }, [fillEmail, fillName, user])

  useEffect(() => {
    let cancelled = false
    http
      .get('/api/subscriptions/mine')
      .then(unwrapSingle<ApiSubscription>)
      .then((sub) => {
        if (cancelled || !sub) return
        setSubscription(sub)
        const subPrefs = (sub.preferences ?? {}) as SubscriptionPreferences
        if (typeof subPrefs.address === 'string') fillAddress(subPrefs.address)
        if (subPrefs.notifications) {
          setServerPrefs((prev) => ({ ...prev, ...subPrefs.notifications! }))
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [fillAddress, http])

  const persistPreferences = async (next: Partial<SubscriptionPreferences>) => {
    if (!subscription) return
    setSavingPrefs(true)
    const merged: SubscriptionPreferences = {
      ...(subscription.preferences as SubscriptionPreferences),
      ...next,
    }
    try {
      // useHttpClient().put() returns the HttpResponse envelope; the
      // updated subscription lives at .data, NOT on the outer object.
      // Without unwrapping, setSubscription() stores the wrapper and
      // every downstream read (preferences[], status, plan_id) breaks.
      const updated = unwrapSingle<ApiSubscription>(
        await http.put('/api/subscriptions/mine/preferences', { preferences: merged }),
      )
      if (updated) setSubscription(updated)
    } finally {
      setSavingPrefs(false)
    }
  }

  const saveProfile = async () => {
    if (!userId) return
    setSavingProfile(true)
    setProfileFeedback(null)
    setProfileError(null)
    try {
      // The auth client caches the user object in localStorage and only
      // refreshes it on login / refresh / explicit setUser(). PATCH /api/users/:id
      // hits the resource handler directly, so we must merge the updated
      // fields back into the auth-cached user, otherwise a page reload
      // re-hydrates the stale name/email from localStorage.
      // The resource update handler returns `{ props: {...} }` on success.
      // unwrapSingle peels the HttpResponse envelope but leaves the inner
      // shape intact, so we still need to read `.props` (or fall back to
      // the whole body for non-resource handlers).
      const body = unwrapSingle<{ props?: Record<string, unknown> } & Record<string, unknown>>(
        await http.patch(`/api/users/${userId}`, { name, email }),
      )
      const updated = (body?.props ?? body) as Record<string, unknown> | null
      const merged = {
        ...(user ?? {}),
        ...(updated ?? {}),
        id: userId,
        name,
        email,
      }
      setUser(merged)
      track({ name: 'settings.profile_updated', properties: { userId } })
      setProfileFeedback(t('common.profileSavedPeriod', {}, { defaultValue: 'Profile saved.' }))
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : String(err))
    } finally {
      setSavingProfile(false)
    }
  }

  const saveAddress = async () => {
    setSavingAddress(true)
    setAddressFeedback(null)
    setAddressError(null)
    try {
      await persistPreferences({ address })
      track({
        name: 'settings.address_updated',
        properties: { subscriptionId: subscription?.id ?? null },
      })
      setAddressFeedback(
        subscription
          ? t('settings.address.saved', {}, { defaultValue: 'Shipping address saved.' })
          : t(
              'settings.address.noSub',
              {},
              { defaultValue: 'Subscribe first — address attaches to your subscription.' },
            ),
      )
    } catch (err) {
      setAddressError(err instanceof Error ? err.message : String(err))
    } finally {
      setSavingAddress(false)
    }
  }

  // Each switch shows its new state at once; saves run one at a time, in order, so a quick
  // second tap is never dropped and an older save never overwrites a newer choice. A failed
  // save puts the server's value back. Without a subscription the choice stays local.
  const notifications = useOptimisticValue<Record<string, boolean>>({
    value: serverPrefs,
    commit: async (next, previous) => {
      if (!subscription) return next
      await persistPreferences({ notifications: next })
      for (const [preference, enabled] of Object.entries(next)) {
        if (previous[preference] === enabled) continue
        track({
          name: 'settings.notifications_changed',
          properties: { subscriptionId: subscription.id, preference, enabled },
        })
      }
      return next
    },
  })
  const prefs = notifications.value

  const togglePref = (id: string) => {
    notifications.update((current) => ({ ...current, [id]: !current[id] }))
  }

  const pauseSubscription = async () => {
    if (!subscription) return
    setPausing(true)
    setPauseFeedback(null)
    setPauseError(null)
    try {
      const updated = unwrapSingle<ApiSubscription>(
        await http.post('/api/subscriptions/mine/pause', {}),
      )
      if (updated) setSubscription(updated)
      track({
        name: 'subscription.paused',
        properties: { subscriptionId: subscription.id, planId: subscription.plan_id },
      })
      setPauseFeedback(t('settings.danger.paused', {}, { defaultValue: 'Subscription paused.' }))
    } catch (err) {
      setPauseError(err instanceof Error ? err.message : String(err))
    } finally {
      setPausing(false)
    }
  }

  const cancelSubscription = async () => {
    if (!subscription) return
    setCancelling(true)
    setPauseFeedback(null)
    setPauseError(null)
    try {
      const updated = unwrapSingle<ApiSubscription>(
        await http.post('/api/subscriptions/mine/cancel', { reason: 'user-initiated' }),
      )
      if (updated) setSubscription(updated)
      track({
        name: 'subscription.cancelled',
        properties: { subscriptionId: subscription.id, planId: subscription.plan_id },
      })
      setPauseFeedback(
        t('nav.subscriptionCancelled', {}, { defaultValue: 'Subscription cancelled.' }),
      )
    } catch (err) {
      setPauseError(err instanceof Error ? err.message : String(err))
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }), cm.sp('py', 8))}
      data-testid="settings-page"
    >
      <div>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('nav.yourAccount', {}, { defaultValue: 'Your account' })}
        </span>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
        <p
          className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}
        >
          {t(
            'settings.subtitle',
            { appName: APP_NAME },
            {
              defaultValue:
                'Update your profile, shipping address, and how {{appName}} reaches out.',
            },
          )}
        </p>
      </div>

      <div className={cm.cn(cm.grid({ gap: 'md' }), cm.when({ from: 'lg' }).gridColumns(2))}>
        <section
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'md' }),
            cm.sp('p', 8),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
          )}
          data-testid="settings-profile"
        >
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('nav.profile', {}, { defaultValue: 'Profile' })}
          </h2>
          <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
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
              data-testid="settings-name"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('surface-container-low', 50),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.transition('colors'),
              )}
            />
          </label>
          <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
            </span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              data-testid="settings-email"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('surface-container-low', 50),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.transition('colors'),
              )}
            />
          </label>
          {profileError && (
            <p
              className={cm.cn(
                cm.sp('p', 2),
                cm.cornerRadius('lg'),
                cm.bgColor('error', 10),
                cm.textColor('error'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
              )}
              role="alert"
              data-testid="settings-profile-error"
            >
              {profileError}
            </p>
          )}
          {profileFeedback && (
            <p
              className={cm.cn(
                cm.sp('p', 2),
                cm.cornerRadius('lg'),
                cm.bgColor('success-light'),
                cm.textColor('success'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
              )}
              role="status"
              data-testid="settings-profile-feedback"
            >
              {profileFeedback}
            </p>
          )}
          <button
            type="button"
            onClick={saveProfile}
            disabled={savingProfile || !userId}
            data-testid="settings-profile-save"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.alignSelf('start'),
              cm.textSize('sm'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary-hover'),
              cm.transition('all'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            {savingProfile
              ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
              : t('common.saveProfile', {}, { defaultValue: 'Save profile' })}
          </button>
        </section>

        <section
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'md' }),
            cm.sp('p', 8),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
          )}
          data-testid="settings-address"
        >
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('settings.address.heading', {}, { defaultValue: 'Shipping address' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'settings.address.subtitle',
              {},
              {
                defaultValue:
                  'We ship to a single address per subscription today. Subscribe first to attach an address.',
              },
            )}
          </p>
          <label className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('form.address', {}, { defaultValue: 'Address' })}
            </span>
            <textarea
              rows={3}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              data-testid="settings-address-input"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.cornerRadius('xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.bgColor('surface-container-low', 50),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.transition('colors'),
                cm.resize('none'),
              )}
            />
          </label>
          {addressError && (
            <p
              className={cm.cn(
                cm.sp('p', 2),
                cm.cornerRadius('lg'),
                cm.bgColor('error', 10),
                cm.textColor('error'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
              )}
              role="alert"
              data-testid="settings-address-error"
            >
              {addressError}
            </p>
          )}
          {addressFeedback && (
            <p
              className={cm.cn(
                cm.sp('p', 2),
                cm.cornerRadius('lg'),
                cm.bgColor('success-light'),
                cm.textColor('success'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
              )}
              role="status"
              data-testid="settings-address-feedback"
            >
              {addressFeedback}
            </p>
          )}
          <button
            type="button"
            onClick={saveAddress}
            disabled={savingAddress || !subscription}
            data-testid="settings-address-save"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.alignSelf('start'),
              cm.textSize('sm'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary-hover'),
              cm.transition('all'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            {savingAddress
              ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
              : t('settings.address.save', {}, { defaultValue: 'Save address' })}
          </button>
        </section>
      </div>

      <section
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'md' }),
          cm.sp('p', 8),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
        )}
        data-testid="settings-notifications"
      >
        <div>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'settings.notifications.subtitle',
              { appName: APP_NAME },
              {
                defaultValue:
                  'Pick which signals you want from {{appName}}. Defaults are sensible.',
              },
            )}
            {savingPrefs && (
              <span className={cm.cn(cm.sp('ml', 2), cm.textSize('xs'), cm.textColor('primary'))}>
                {t('settings.notifications.saving', {}, { defaultValue: '· saving…' })}
              </span>
            )}
          </p>
        </div>
        <ul
          className={cm.cn(
            cm.flex({ direction: 'col' }),
            cm.divider('y'),
            cm.dividerColor('outline-variant', 30),
          )}
        >
          {notificationPreferences.map((pref) => (
            <li
              key={pref.id}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
                cm.sp('py', 4),
              )}
            >
              <div className={cm.cn(cm.flex({ direction: 'col' }), cm.minW(0))}>
                <span
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(pref.labelKey, {}, { defaultValue: pref.labelDefault })}
                </span>
                <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(pref.descriptionKey, {}, { defaultValue: pref.descriptionDefault })}
                </span>
              </div>
              <Switch
                checked={prefs[pref.id]}
                onChange={() => togglePref(pref.id)}
                aria-label={t(pref.labelKey, {}, { defaultValue: pref.labelDefault })}
                data-testid={`settings-pref-${pref.id}`}
              />
            </li>
          ))}
        </ul>
      </section>

      <section
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'md' }),
          cm.sp('p', 8),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
        )}
        data-testid="settings-language"
      >
        <div>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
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
        </div>
        <LanguagePicker />
      </section>

      <section
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'md' }),
          cm.sp('p', 8),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
        )}
        data-testid="settings-appearance"
      >
        <div>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('nav.appearance', {}, { defaultValue: 'Appearance' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'common.toggleLightDark',
              {},
              { defaultValue: 'Toggle between light and dark mode.' },
            )}
          </p>
        </div>
        <ThemeToggle />
      </section>
      <section
        className={cm.cn(
          cm.flex({ direction: 'col', gap: 'md' }),
          cm.sp('p', 8),
          cm.cornerRadius('2xl'),
          cm.borderWidth(2),
          cm.borderColor('error', undefined, 50),
          cm.bgColor('error', 5),
        )}
        data-testid="settings-danger"
      >
        <div>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('error'),
            )}
          >
            {t('nav.dangerZone', {}, { defaultValue: 'Danger zone' })}
          </span>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('settings.danger.heading', {}, { defaultValue: 'Pause or cancel' })}
          </h2>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}
          >
            {t(
              'settings.danger.subtitle',
              {},
              {
                defaultValue:
                  'Pausing keeps your tier and history intact. Cancelling stops future shipments and removes your stored payment methods at the end of the cycle.',
              },
            )}
          </p>
          {subscription && (
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 2),
              )}
              data-testid="settings-sub-status"
            >
              {t(
                'settings.danger.status',
                { status: subscription.status },
                { defaultValue: 'Subscription status: {{status}}' },
              )}
            </p>
          )}
        </div>
        {pauseError && (
          <p
            className={cm.cn(
              cm.sp('p', 2),
              cm.cornerRadius('lg'),
              cm.bgColor('error', 10),
              cm.textColor('error'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
            )}
            role="alert"
            data-testid="settings-danger-error"
          >
            {pauseError}
          </p>
        )}
        {pauseFeedback && (
          <p
            className={cm.cn(
              cm.sp('p', 2),
              cm.cornerRadius('lg'),
              cm.bgColor('success-light'),
              cm.textColor('success'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
            )}
            role="status"
            data-testid="settings-danger-feedback"
          >
            {pauseFeedback}
          </p>
        )}
        <div className={cm.cn(cm.flex({ align: 'center', wrap: 'wrap', gap: 'sm' }))}>
          <button
            type="button"
            onClick={pauseSubscription}
            disabled={pausing || !subscription || subscription.status !== 'active'}
            data-testid="settings-pause"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.textSize('sm'),
              cm.borderWidth(2),
              cm.borderColor('on-surface'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('on-surface'),
              cm.when({ on: 'hover' }).textColor('surface'),
              cm.transition('all'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            {pausing
              ? t('settings.danger.pausing', {}, { defaultValue: 'Pausing…' })
              : t('settings.danger.pause', {}, { defaultValue: 'Pause subscription' })}
          </button>
          <ConfirmButton
            label={t('nav.cancelSubscription', {}, { defaultValue: 'Cancel subscription' })}
            confirmLabel={t(
              'settings.danger.confirm',
              {},
              { defaultValue: 'Cancel your subscription? You can resubscribe anytime.' },
            )}
            pendingLabel={t('common.cancellingEllipsis', {}, { defaultValue: 'Cancelling…' })}
            onConfirm={cancelSubscription}
            disabled={cancelling || !subscription || subscription.status === 'cancelled'}
            disarmSeconds={6}
            data-testid="settings-cancel"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.textSize('sm'),
              cm.bgColor('error'),
              cm.textColor('on-error'),
              cm.when({ on: 'hover' }).bgColor('error', 90),
              cm.transition('all'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          />
        </div>
      </section>
    </div>
  )
}

export default Settings
