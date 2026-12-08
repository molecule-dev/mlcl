/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useState } from 'react'

import type { UserProfile } from '@molecule/app-auth'
import { t } from '@molecule/app-i18n'
import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { ApprovalBadge, type ApprovalStatus } from '../components/ApprovalBadge.js'

interface PolicyRow {
  id: string
  category: string
  cap: string
  receiptThreshold: string
  status: ApprovalStatus
}

interface PolicyRecord {
  id?: string
  name?: string
  description?: string | null
  max_amount?: number | string | null
  categories?: string[] | null
  requires_receipt_above?: number | string | null
  auto_approve_below?: number | string | null
  is_active?: boolean
}

interface PreferencesResponse {
  user_id: string
  payout_method?: 'ach' | 'card'
  notify_submitted?: boolean
  notify_reviewed?: boolean
  notify_reimbursed?: boolean
  notify_policy?: boolean
}

interface UserRecord extends UserProfile {
  username?: string
}

interface UserResponse {
  props?: UserRecord
}

const DEFAULT_NOTIFY = {
  submitted: true,
  reviewed: true,
  reimbursed: true,
  policy: true,
}

function formatPolicy(p: PolicyRecord): PolicyRow {
  const max = Number(p.max_amount ?? 0)
  const cap =
    !p.max_amount || max === 0
      ? t('settings.policies.managerApproval', {}, { defaultValue: 'Manager approval' })
      : new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD',
          minimumFractionDigits: 0,
        }).format(max)
  const receipt = Number(p.requires_receipt_above ?? 0)
  const receiptThreshold =
    receipt > 0
      ? new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD',
          minimumFractionDigits: 0,
        }).format(receipt)
      : '$0'
  return {
    id: p.id ?? p.name ?? 'unknown',
    category: p.name ?? t('settings.policies.unnamed', {}, { defaultValue: 'Policy' }),
    cap,
    receiptThreshold,
    status: (p.is_active === false ? 'draft' : 'approved') as ApprovalStatus,
  }
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<UserRecord>()
  const [name, setName, fillName] = useForm({ defaultValues: { value: '' } }).asState('value')
  const [email, setEmail, fillEmail] = useForm({ defaultValues: { value: '' } }).asState('value')
  const [reimbursementMethod, setReimbursementMethod] = useState<'ach' | 'card'>('ach')
  const [notify, setNotify, fillNotify] = useForm({
    defaultValues: { ...DEFAULT_NOTIFY },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify(user && typeof user === 'object' && 'id' in user ? user.id : null),
  }).asState()
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPrefs, setSavingPrefs] = useState(false)
  const [profileSaved, setProfileSaved] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [policies, setPolicies] = useState<PolicyRow[]>([])
  const [policiesReady, setPoliciesReady] = useState(false)

  const [policiesError, setPoliciesError] = useState<string | null>(null)
  const [prefsError, setPrefsError] = useState<string | null>(null)

  // Hydrate profile from `/api/users/:id` directly — `useAuth().user` is the
  // initial sign-up snapshot and does NOT refresh after PATCH, so values
  // saved by this page on a previous visit would otherwise round-trip as
  // stale defaults.
  useEffect(() => {
    let cancelled = false
    if (!user?.id) return
    fillName(user.name ?? user.username ?? '')
    fillEmail(user.email ?? '')

    void (async () => {
      try {
        const response = await http.get<UserResponse>(`/users/${encodeURIComponent(user.id)}`)
        if (cancelled) return
        const fresh = response.data?.props
        if (!fresh) return
        if (fresh.name) fillName(fresh.name)
        else if (fresh.username) fillName(fresh.username)
        if (fresh.email) fillEmail(fresh.email)
      } catch (_error) {
        // network error — keep the snapshot we hydrated from useAuth().user; ignoring is correct
      }
    })()

    return () => {
      cancelled = true
    }
  }, [fillEmail, fillName, http, user])

  // Load workspace preferences from the app's own server-side channel.
  // The platform user resource never returns `oauthData` on reads, so prefs
  // persisted there would reset on every reload — /api/preferences is the
  // round-trip that actually persists.
  useEffect(() => {
    let cancelled = false
    http
      .get<PreferencesResponse>('/api/preferences')
      .then((response) => {
        if (cancelled) return
        const prefs = response?.data
        if (!prefs) return
        if (prefs.payout_method === 'ach' || prefs.payout_method === 'card') {
          setReimbursementMethod(prefs.payout_method)
        }
        fillNotify({
          submitted: prefs.notify_submitted ?? DEFAULT_NOTIFY.submitted,
          reviewed: prefs.notify_reviewed ?? DEFAULT_NOTIFY.reviewed,
          reimbursed: prefs.notify_reimbursed ?? DEFAULT_NOTIFY.reimbursed,
          policy: prefs.notify_policy ?? DEFAULT_NOTIFY.policy,
        })
      })
      .catch(() => {
        // keep defaults — a failed prefs load must not block the page
      })
    return () => {
      cancelled = true
    }
  }, [http, fillNotify])

  // Load policies from the API (real, per-user data).
  useEffect(() => {
    setPoliciesReady(false)

    let cancelled = false
    http
      .get<PolicyRecord[]>('/api/policies')
      .then((response) => {
        if (cancelled) return
        const data = response?.data
        if (Array.isArray(data) && data.length > 0) {
          setPolicies(data.map(formatPolicy))
          setPoliciesReady(true)
        }
        setPoliciesError(null)
      })
      .catch(() => {
        if (cancelled) return
        setPoliciesError('list')
      })
    return () => {
      cancelled = true
    }
  }, [http])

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

  async function savePrefs(next: { method: 'ach' | 'card'; notify: typeof notify }): Promise<void> {
    setSavingPrefs(true)
    setPrefsError(null)
    try {
      await http.patch('/api/preferences', {
        payout_method: next.method,
        notify_submitted: next.notify.submitted,
        notify_reviewed: next.notify.reviewed,
        notify_reimbursed: next.notify.reimbursed,
        notify_policy: next.notify.policy,
      })
    } catch (err) {
      console.warn('Preference save failed', err)
      setPrefsError(
        t(
          'settings.prefsSaveFailed',
          {},
          { defaultValue: 'Could not save preferences. Please try again.' },
        ),
      )
    } finally {
      setSavingPrefs(false)
    }
  }

  function setMethod(method: 'ach' | 'card'): void {
    setReimbursementMethod(method)
    void savePrefs({ method, notify })
  }

  function toggleNotify(key: keyof typeof notify): void {
    const next = { ...notify, [key]: !notify[key] }
    setNotify(next)
    void savePrefs({ method: reimbursementMethod, notify: next })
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
            {t('nav.profile', {}, { defaultValue: 'Profile' })}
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
            {t('settings.payouts.title', {}, { defaultValue: 'Reimbursement method' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'settings.payouts.subtitle',
              {},
              {
                defaultValue:
                  'How your approved reports are paid out after the finance team marks them reimbursed.',
              },
            )}
          </p>
          {prefsError ? (
            <p
              data-mol-id="settings-prefs-error"
              className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}
            >
              {prefsError}
            </p>
          ) : null}
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            {(
              [
                { value: 'ach', icon: 'account_balance', label: 'ACH direct deposit' },
                { value: 'card', icon: 'credit_card', label: 'Corporate card credit' },
              ] as const
            ).map((opt) => {
              const active = reimbursementMethod === opt.value
              return (
                <button
                  type="button"
                  key={opt.value}
                  data-mol-id={`payout-${opt.value}`}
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
                    {t(`settings.payouts.${opt.value}`, {}, { defaultValue: opt.label })}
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
            {t('settings.notifications.title', {}, { defaultValue: 'Notifications' })}
          </h2>
          {(
            [
              { key: 'submitted', defaultValue: 'When my report is submitted' },
              { key: 'reviewed', defaultValue: 'When my report is reviewed' },
              { key: 'reimbursed', defaultValue: 'When I receive reimbursement' },
              { key: 'policy', defaultValue: 'Policy violation alerts' },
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
            {t('settings.language.title', {}, { defaultValue: 'Language' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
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
      <section className={cm.stack(4)}>
        <header className={cm.flex({ align: 'baseline', justify: 'between' })}>
          <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
            {t('settings.policies.title', {}, { defaultValue: 'Approval policies' })}
          </h2>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('settings.policies.scope', {}, { defaultValue: 'Workspace-wide · admins only' })}
          </span>
        </header>
        {policiesError ? (
          <div
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('warning-container', 40),
              cm.textColor('on-warning-container'),
            )}
          >
            {t(
              'settings.policies.error',
              {},
              { defaultValue: 'Could not load policies — try refreshing.' },
            )}
          </div>
        ) : null}
        <div
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.overflow('hidden'),
          )}
        >
          <div className={cm.overflow('auto', 'x')}>
            <table className={cm.cn(cm.w('full'), cm.textSize('sm'), cm.minW({ px: 560 }))}>
              <thead>
                <tr
                  className={cm.cn(
                    cm.bgColor('surface-container-low'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textSize({ px: 10 }),
                  )}
                >
                  <th
                    className={cm.cn(
                      cm.textAlign('left'),
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                    )}
                  >
                    {t('form.category', {}, { defaultValue: 'Category' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.textAlign('left'),
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                    )}
                  >
                    {t('settings.policies.cap', {}, { defaultValue: 'Daily cap' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.textAlign('left'),
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                    )}
                  >
                    {t('settings.policies.receipt', {}, { defaultValue: 'Receipt required over' })}
                  </th>
                  <th
                    className={cm.cn(
                      cm.textAlign('right'),
                      cm.sp('px', 5),
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                    )}
                  >
                    {t('nav.status', {}, { defaultValue: 'Status' })}
                  </th>
                </tr>
              </thead>
              <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
                {policies.map((policy) => (
                  <tr
                    key={policy.id}
                    data-mol-id={`policy-row-${policy.id}`}
                    className={cm.cn(
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                    )}
                  >
                    <td
                      className={cm.cn(cm.sp('px', 5), cm.sp('py', 3), cm.fontWeight('semibold'))}
                    >
                      {policy.category}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 3),
                        cm.tabularNumbers,
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {policy.cap}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 3),
                        cm.tabularNumbers,
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {policy.receiptThreshold}
                    </td>
                    <td className={cm.cn(cm.sp('px', 5), cm.sp('py', 3), cm.textAlign('right'))}>
                      <ApprovalBadge status={policy.status} />
                    </td>
                  </tr>
                ))}
                {policiesReady && policies.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className={cm.cn(
                        cm.sp('p', 6),
                        cm.textCenter,
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('settings.policies.empty', {}, { defaultValue: 'No policies yet.' })}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  )
}
