/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useState } from 'react'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'

interface SettlementPrefs {
  method?: 'cash' | 'transfer' | 'app'
  notify?: {
    expenses?: boolean
    settlements?: boolean
    members?: boolean
  }
  minimizer?: {
    simplifyTransfers?: boolean
    politeNudges?: boolean
  }
  nudgeFrequency?: 'off' | 'weekly' | 'daily'
}

interface UserRecord extends UserProfile {
  username?: string
  oauthData?: SettlementPrefs & Record<string, unknown>
}

interface UserResponse {
  props?: UserRecord
}

const DEFAULT_NOTIFY = {
  expenses: true,
  settlements: true,
  members: true,
}

const DEFAULT_MINIMIZER = {
  simplifyTransfers: true,
  politeNudges: true,
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<UserRecord>()
  const [name, setName, fillName] = useForm({ defaultValues: { value: '' } }).asState('value')
  const [email, setEmail, fillEmail] = useForm({ defaultValues: { value: '' } }).asState('value')
  const [settleMethod, setSettleMethod] = useState<'cash' | 'transfer' | 'app'>('cash')
  const [notify, setNotify, fillNotify] = useForm({
    defaultValues: { ...DEFAULT_NOTIFY },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState()
  const [minimizer, setMinimizer, fillMinimizer] = useForm({
    defaultValues: { ...DEFAULT_MINIMIZER },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState()
  const [nudgeFrequency, setNudgeFrequency, fillNudgeFrequency] = useForm({
    defaultValues: { nudgeFrequency: 'weekly' as 'off' | 'weekly' | 'daily' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState('nudgeFrequency')
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPrefs, setSavingPrefs] = useState(false)
  const [profileSaved, setProfileSaved] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)

  // Hydrate from `/api/users/:id` directly — `useAuth().user` is the
  // initial sign-up snapshot and does NOT refresh after PATCH, so values
  // saved by this page on a previous visit would otherwise round-trip as
  // stale defaults.
  useEffect(() => {
    let cancelled = false
    if (!user?.id) return
    fillName(user.name ?? user.username ?? '')
    fillEmail(user.email ?? '')
    const initialPrefs = (user.oauthData as SettlementPrefs | undefined) ?? {}
    if (
      initialPrefs.method === 'cash' ||
      initialPrefs.method === 'transfer' ||
      initialPrefs.method === 'app'
    ) {
      setSettleMethod(initialPrefs.method)
    }
    fillNotify({
      expenses: initialPrefs.notify?.expenses ?? DEFAULT_NOTIFY.expenses,
      settlements: initialPrefs.notify?.settlements ?? DEFAULT_NOTIFY.settlements,
      members: initialPrefs.notify?.members ?? DEFAULT_NOTIFY.members,
    })
    fillMinimizer({
      simplifyTransfers:
        initialPrefs.minimizer?.simplifyTransfers ?? DEFAULT_MINIMIZER.simplifyTransfers,
      politeNudges: initialPrefs.minimizer?.politeNudges ?? DEFAULT_MINIMIZER.politeNudges,
    })
    if (
      initialPrefs.nudgeFrequency === 'off' ||
      initialPrefs.nudgeFrequency === 'weekly' ||
      initialPrefs.nudgeFrequency === 'daily'
    ) {
      fillNudgeFrequency(initialPrefs.nudgeFrequency)
    }

    void (async () => {
      try {
        const response = await http.get<UserResponse>(`/users/${encodeURIComponent(user.id)}`)
        if (cancelled) return
        const fresh = response.data?.props
        if (!fresh) return
        if (fresh.name) fillName(fresh.name)
        else if (fresh.username) fillName(fresh.username)
        if (fresh.email) fillEmail(fresh.email)
        const remotePrefs = (fresh.oauthData as SettlementPrefs | undefined) ?? {}
        if (
          remotePrefs.method === 'cash' ||
          remotePrefs.method === 'transfer' ||
          remotePrefs.method === 'app'
        ) {
          setSettleMethod(remotePrefs.method)
        }
        fillNotify({
          expenses: remotePrefs.notify?.expenses ?? DEFAULT_NOTIFY.expenses,
          settlements: remotePrefs.notify?.settlements ?? DEFAULT_NOTIFY.settlements,
          members: remotePrefs.notify?.members ?? DEFAULT_NOTIFY.members,
        })
        fillMinimizer({
          simplifyTransfers:
            remotePrefs.minimizer?.simplifyTransfers ?? DEFAULT_MINIMIZER.simplifyTransfers,
          politeNudges: remotePrefs.minimizer?.politeNudges ?? DEFAULT_MINIMIZER.politeNudges,
        })
        if (
          remotePrefs.nudgeFrequency === 'off' ||
          remotePrefs.nudgeFrequency === 'weekly' ||
          remotePrefs.nudgeFrequency === 'daily'
        ) {
          fillNudgeFrequency(remotePrefs.nudgeFrequency)
        }
      } catch (_error) {
        // network error — keep the snapshot we hydrated from useAuth().user; ignoring is correct
      }
    })()

    return () => {
      cancelled = true
    }
  }, [fillEmail, fillName, http, user, fillNotify, fillMinimizer, fillNudgeFrequency])

  async function saveProfile(): Promise<void> {
    if (!user?.id) return
    setSavingProfile(true)
    setProfileError(null)
    setProfileSaved(false)
    try {
      const payload: Record<string, unknown> = {}
      if (name && name !== (user.name ?? '')) payload.name = name
      if (email && email !== (user.email ?? '')) payload.email = email
      if (Object.keys(payload).length === 0) {
        setProfileSaved(true)
        return
      }
      await http.patch(`/users/${encodeURIComponent(user.id)}`, payload)
      setProfileSaved(true)
    } catch (err) {
      console.warn('Profile save failed', err)
      setProfileError(
        t(
          'settings.profileSaveFailed',
          {},
          {
            defaultValue: 'Could not update profile. Please try again.',
          },
        ),
      )
    } finally {
      setSavingProfile(false)
    }
  }

  async function savePrefs(next: SettlementPrefs): Promise<void> {
    if (!user?.id) return
    setSavingPrefs(true)
    try {
      // Re-read current oauthData so a sibling tab that wrote unrelated
      // keys doesn't get clobbered by this PATCH.
      let currentOauth: Record<string, unknown> = {}
      try {
        const fresh = await http.get<UserResponse>(`/users/${encodeURIComponent(user.id)}`)
        currentOauth = (fresh.data?.props?.oauthData as Record<string, unknown>) ?? {}
      } catch (_error) {
        // fallback to cached oauthData if the GET fails — ignoring fetch error is correct here
        currentOauth = (user.oauthData as Record<string, unknown> | undefined) ?? {}
      }
      const merged = {
        ...currentOauth,
        method: next.method,
        notify: next.notify,
        minimizer: next.minimizer,
        nudgeFrequency: next.nudgeFrequency,
      }
      await http.patch(`/users/${encodeURIComponent(user.id)}`, {
        oauthData: merged,
      })
    } catch (err) {
      console.warn('Preference save failed', err)
    } finally {
      setSavingPrefs(false)
    }
  }

  function currentPrefs(): SettlementPrefs {
    return { method: settleMethod, notify, minimizer, nudgeFrequency }
  }

  function setMethod(method: 'cash' | 'transfer' | 'app'): void {
    setSettleMethod(method)
    void savePrefs({ ...currentPrefs(), method })
  }

  function toggleNotify(key: keyof typeof notify): void {
    const next = { ...notify, [key]: !notify[key] }
    setNotify(next)
    void savePrefs({ ...currentPrefs(), notify: next })
  }

  function toggleMinimizer(key: keyof typeof minimizer): void {
    const next = { ...minimizer, [key]: !minimizer[key] }
    setMinimizer(next)
    void savePrefs({ ...currentPrefs(), minimizer: next })
  }

  function setFrequency(next: 'off' | 'weekly' | 'daily'): void {
    setNudgeFrequency(next)
    void savePrefs({ ...currentPrefs(), nudgeFrequency: next })
  }

  return (
    <div data-mol-id="page-settings" className={cm.stack(8)}>
      <header>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('settings.eyebrow', {}, { defaultValue: 'Workspace preferences' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.sp('mt', 1),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </h1>
      </header>

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
          cm.gap(6),
        )}
      >
        <div
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
            cm.spaceBetween(5, 'vertical'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('settings.profileTitle', {}, { defaultValue: 'Profile & Account Information' })}
          </h2>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <label
              htmlFor="profile-name"
              className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}
            >
              {t('form.displayName', {}, { defaultValue: 'Display name' })}
            </label>
            <input
              id="profile-name"
              data-mol-id="settings-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.outline('none'),
              )}
            />
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <label
              htmlFor="profile-email"
              className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}
            >
              {t('auth.workEmail', {}, { defaultValue: 'Work email' })}
            </label>
            <input
              id="profile-email"
              data-mol-id="settings-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.outline('none'),
              )}
            />
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
            <button
              type="button"
              data-mol-id="settings-save-profile"
              disabled={savingProfile || !user?.id}
              onClick={() => void saveProfile()}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('full'),
                cm.textColor('white'),
                cm.shadow('sm'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
              style={{
                background:
                  'linear-gradient(135deg, var(--color-primary-hover), var(--color-gradient-end))',
              }}
            >
              {savingProfile
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('common.saveProfile', {}, { defaultValue: 'Save profile' })}
            </button>
            {profileSaved ? (
              <span
                data-mol-id="settings-profile-saved"
                className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
              >
                {t('settings.profile.saved', {}, { defaultValue: 'Saved ✓' })}
              </span>
            ) : null}
          </div>
          {profileError ? (
            <p
              data-mol-id="settings-profile-error"
              className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}
            >
              {profileError}
            </p>
          ) : null}
        </div>

        <div
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
            cm.spaceBetween(5, 'vertical'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'settings.settlement.title',
              {},
              { defaultValue: 'Settlement & Payout Preferences' },
            )}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'settings.settlement.subtitle',
              {},
              {
                defaultValue:
                  'Pre-filled when you record a settle-up. Evenly never moves money — this only labels how you paid each other back.',
              },
            )}
          </p>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            {(
              [
                { value: 'cash', icon: 'payments', label: 'Cash in hand' },
                { value: 'transfer', icon: 'account_balance', label: 'Bank transfer' },
                { value: 'app', icon: 'smartphone', label: 'Payment app' },
              ] as const
            ).map((opt) => {
              const active = settleMethod === opt.value
              return (
                <button
                  type="button"
                  key={opt.value}
                  data-mol-id={`settle-${opt.value}`}
                  disabled={savingPrefs}
                  onClick={() => setMethod(opt.value)}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.cornerRadius('xl'),
                    cm.textAlign('left'),
                    cm.transition('colors'),
                    cm.when({ on: 'disabled' }).opacity(60),
                    active
                      ? cm.cn(
                          cm.bgColor('primary-container'),
                          cm.borderWidth(),
                          cm.borderColor('primary'),
                          cm.textColor('on-primary-container'),
                        )
                      : cm.cn(
                          cm.bgColor('surface-container-low'),
                          cm.borderWidth(),
                          cm.borderColor('outline-variant'),
                        ),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))} aria-hidden="true">
                    {opt.icon}
                  </span>
                  <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                    {t(`settings.settlement.${opt.value}`, {}, { defaultValue: opt.label })}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        <div
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'settings.minimizer.title',
              { app: APP_NAME },
              { defaultValue: 'Evenly Smart Debt Minimizer Preferences' },
            )}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'settings.minimizer.subtitle',
              {},
              {
                defaultValue:
                  'How aggressively {{app}} collapses who-owes-whom into the fewest transfers.',
              },
            )}
          </p>
          <ul className={cm.stack(2)}>
            {[
              {
                key: 'simplifyTransfers' as const,
                label: 'Simplify transfers inside every circle',
                hint: 'Reciprocal debts cancel before anyone is asked to pay.',
              },
              {
                key: 'politeNudges' as const,
                label: 'Polite automated nudges',
                hint: 'Gentle reminders instead of group-text standoffs.',
              },
            ].map((row) => (
              <li key={row.key}>
                <label
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    cm.transition('colors'),
                    cm.cursor('pointer'),
                  )}
                >
                  <span>
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('medium') + ' ' + cm.display('block'),
                      )}
                    >
                      {t(`settings.minimizer.${row.key}`, {}, { defaultValue: row.label })}
                    </span>
                    <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                      {t(`settings.minimizerHint.${row.key}`, {}, { defaultValue: row.hint })}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    data-mol-id={`minimizer-${row.key}`}
                    checked={minimizer[row.key]}
                    onChange={() => toggleMinimizer(row.key)}
                    disabled={savingPrefs}
                    className={cm.cn(
                      cm.h(5),
                      cm.w(5),
                      cm.cornerRadius('default'),
                      cm.borderColor('outline-variant'),
                      cm.textColor('primary'),
                      cm.when({ on: 'focus' }).ringColor('primary', 30),
                    )}
                  />
                </label>
              </li>
            ))}
          </ul>
        </div>

        <div
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'settings.notifications.title',
              {},
              { defaultValue: 'Notification & Polite Nudge Frequency' },
            )}
          </h2>
          {(
            [
              { key: 'expenses', defaultValue: 'When an expense lands in my group' },
              { key: 'settlements', defaultValue: 'When someone records a settlement' },
              { key: 'members', defaultValue: 'When a member joins or leaves' },
            ] as const
          ).map((row) => (
            <label
              key={row.key}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('lg'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
                cm.cursor('pointer'),
              )}
            >
              <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                {t(`settings.notifications.${row.key}`, {}, { defaultValue: row.defaultValue })}
              </span>
              <input
                type="checkbox"
                data-mol-id={`notify-${row.key}`}
                checked={notify[row.key]}
                onChange={() => toggleNotify(row.key)}
                disabled={savingPrefs}
                className={cm.cn(
                  cm.h(5),
                  cm.w(5),
                  cm.cornerRadius('default'),
                  cm.borderColor('outline-variant'),
                  cm.textColor('primary'),
                  cm.when({ on: 'focus' }).ringColor('primary', 30),
                )}
              />
            </label>
          ))}
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.sp('pt', 2))}>
            <label
              htmlFor="nudge-frequency"
              className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}
            >
              {t(
                'settings.nudgeFrequency',
                {},
                { defaultValue: 'How often should polite nudges go out?' },
              )}
            </label>
            <select
              id="nudge-frequency"
              data-mol-id="settings-nudge-frequency"
              value={nudgeFrequency}
              disabled={savingPrefs}
              onChange={(e) => setFrequency(e.target.value as 'off' | 'weekly' | 'daily')}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.outline('none'),
              )}
            >
              {(
                [
                  { value: 'off', label: 'Never — I’ll nudge by hand' },
                  { value: 'weekly', label: 'Weekly roundup' },
                  { value: 'daily', label: 'Daily until settled' },
                ] as const
              ).map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {t(`settings.nudgeFrequency.${opt.value}`, {}, { defaultValue: opt.label })}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('settings.language.title', {}, { defaultValue: 'Localization, Currency & Display' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'settings.language.subtitle',
              {},
              {
                defaultValue:
                  'Choose the language used throughout the app. Amounts display in each circle’s own currency (USD by default), and the theme follows your system or the toggle below.',
              },
            )}
          </p>
          <LanguagePicker />
          <div className={cm.sp('pt', 2)}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 2),
              )}
            >
              {t('settings.display', {}, { defaultValue: 'Display' })}
            </p>
            <ThemeToggle />
          </div>
        </div>
      </section>

      {/* Stitch section — "Account Closure & Data Protection". */}
      <section
        data-mol-id="settings-account-closure"
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface'),
          cm.borderWidth(),
          cm.borderColor('error', undefined, 30),
          cm.shadow('sm'),
          cm.stack(3),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('base'),
            cm.fontWeight('bold'),
            cm.flex({ align: 'center', gap: 2 }),
          )}
        >
          <span
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.h(8),
              cm.w(8),
              cm.cornerRadius('lg'),
              cm.bgColor('error-container', 40),
              cm.textColor('error'),
            )}
            aria-hidden="true"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>lock_reset</span>
          </span>
          {t('settings.closure.title', {}, { defaultValue: 'Account Closure & Data Protection' })}
        </h2>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('3xl'))}>
          {t(
            'settings.closure.body',
            { app: APP_NAME },
            {
              defaultValue:
                'Your ledger belongs to you. Export every split, settlement, and circle as JSON or CSV any time, and closing your account permanently erases your profile and split history within 30 days.',
            },
          )}
        </p>
        <div className={cm.flex({ wrap: 'wrap', gap: 'sm' })}>
          <a
            href="mailto:privacy@evenly.app?subject=Data%20export%20request"
            data-mol-id="settings-request-export"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              file_download
            </span>
            {t('settings.closure.export', {}, { defaultValue: 'Request my data export' })}
          </a>
          <a
            href="mailto:privacy@evenly.app?subject=Account%20closure%20request"
            data-mol-id="settings-request-closure"
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 40),
              cm.textColor('error'),
              cm.when({ on: 'hover' }).bgColor('error-container', 30),
              cm.transition('colors'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              delete_forever
            </span>
            {t('settings.closure.close', {}, { defaultValue: 'Close my account' })}
          </a>
        </div>
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {t(
            'settings.closure.note',
            {},
            {
              defaultValue:
                'Settlements you already recorded stay consistent for the other members of your circles — amounts already owed are not silently rewritten.',
            },
          )}
        </p>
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
