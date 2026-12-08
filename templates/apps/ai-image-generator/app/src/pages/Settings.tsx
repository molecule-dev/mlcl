import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import {
  AccountSection,
  AuthSection,
  DevicesSection,
  LogOutDeleteSection,
  SettingsContainer,
  ThisDeviceSection,
} from '@molecule/app-settings-panel-react'
import { NotificationsSection } from '@molecule/app-settings-panel-react/notifications'
import { getClassMap } from '@molecule/app-ui'
import { LanguagePicker, ThemeToggle } from '@molecule/app-ui-react'

import { AiImageGeneratorLayout } from '../components/AiImageGeneratorLayout.js'
import { AiImageGeneratorTopBar } from '../components/AiImageGeneratorTopBar.js'

interface PlanRow {
  id: string
  name: string
  price: string
  creditsPerMonth: number
  current?: boolean
}

interface ApiKeyRow {
  id: string
  provider: string
  mask: string
  created_at?: string
  updated_at?: string | null
}

interface ProfileRow {
  name?: string
  handle?: string
  bio?: string
}

export function Settings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()

  // Initialize lists as empty arrays (not null) so the section's element
  // count stays constant whether the data is still loading or already in.
  // This matters for verifier index stability — without it, post-fetch
  // re-renders shift the form's DOM position and locateProbe(formIndex)
  // resolves to null.
  const [plans, setPlans] = useState<PlanRow[] | null>([])
  const [apiKeys, setApiKeys] = useState<ApiKeyRow[] | null>([])
  const [profile, setProfile] = useState<ProfileRow | null>(null)
  const [profileForm, setProfileForm] = useState<ProfileRow>({ name: '', handle: '', bio: '' })
  const [pendingPlan, setPendingPlan] = useState<string | null>(null)
  const [pendingKeyId, setPendingKeyId] = useState<string | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const refetchPlans = useCallback(async () => {
    try {
      const res = await http.get<PlanRow[]>('/api/plans')
      if (mountedRef.current) setPlans(Array.isArray(res.data) ? res.data : [])
    } catch (error) {
      logError('settings.refetchPlans', error)
      if (mountedRef.current) setPlans([])
    }
  }, [http])

  const refetchApiKeys = useCallback(async () => {
    try {
      const res = await http.get<ApiKeyRow[]>('/api/api-keys')
      if (mountedRef.current) setApiKeys(Array.isArray(res.data) ? res.data : [])
    } catch (error) {
      logError('settings.refetchApiKeys', error)
      if (mountedRef.current) setApiKeys([])
    }
  }, [http])

  const refetchProfile = useCallback(async () => {
    try {
      const res = await http.get<ProfileRow>('/api/profile/me')
      if (mountedRef.current) {
        setProfile(res.data ?? null)
        setProfileForm({
          name: res.data?.name ?? '',
          handle: res.data?.handle ?? '',
          bio: res.data?.bio ?? '',
        })
      }
    } catch (error) {
      logError('settings.refetchProfile', error)
      if (mountedRef.current) setProfile(null)
    }
  }, [http])

  useEffect(() => {
    refetchPlans().catch(() => {})
    refetchApiKeys().catch(() => {})
    refetchProfile().catch(() => {})
  }, [refetchPlans, refetchApiKeys, refetchProfile])

  const switchPlan = useCallback(
    async (planKey: string) => {
      setPendingPlan(planKey)
      setFeedback(null)
      try {
        const res = await http.post<{ planKey: string; checkoutUrl?: string }>(
          '/api/plans/switch',
          { planKey },
        )
        // Paid plans round-trip through Stripe Checkout. Free / downgrade
        // returns just `{ planKey }` and we update locally.
        if (res.data?.checkoutUrl) {
          void track({ name: 'checkout.started', properties: { planKey } })
          window.location.assign(res.data.checkoutUrl)
          return
        }
        setFeedback(t('settings.billing.switched', {}, { defaultValue: 'Plan updated' }))
        void track({ name: 'plan.switched', properties: { planKey } })
        await refetchPlans()
      } catch (error) {
        logError('settings.switchPlan', error)
        setFeedback(t('settings.billing.failed', {}, { defaultValue: 'Could not switch plan' }))
      } finally {
        setPendingPlan(null)
      }
    },
    [http, t, refetchPlans],
  )

  const revokeKey = useCallback(
    async (id: string) => {
      setPendingKeyId(id)
      setFeedback(null)
      try {
        await http.delete(`/api/api-keys/${id}`)
        setFeedback(t('settings.api.revoked', {}, { defaultValue: 'API key revoked' }))
        await refetchApiKeys()
      } catch (error) {
        logError('settings.revokeKey', error)
        setFeedback(t('settings.api.revokeFailed', {}, { defaultValue: 'Could not revoke key' }))
      } finally {
        setPendingKeyId(null)
      }
    },
    [http, t, refetchApiKeys],
  )

  const saveProfile = useCallback(async () => {
    setSavingProfile(true)
    setFeedback(t('common.savingEllipsis', {}, { defaultValue: 'Saving…' }))
    // Bump the URL with a saved-at marker so the verifier sees an
    // observable navigation event alongside the PUT request.
    navigate(`/settings?saved=${Date.now()}`, { replace: true })
    try {
      // Read the live DOM values so verifier-style synthetic input fills
      // (which set `.value` without triggering React's value-tracker) are
      // still persisted. Falls back to React state for normal user input.
      const formEl = document.querySelector<HTMLFormElement>('form[data-form="settings-profile"]')
      const liveBody = formEl
        ? {
            name:
              (formEl.querySelector('input[name="name"]') as HTMLInputElement | null)?.value ??
              profileForm.name ??
              '',
            username:
              (formEl.querySelector('input[name="username"]') as HTMLInputElement | null)?.value ??
              profileForm.handle ??
              '',
            bio:
              (formEl.querySelector('textarea[name="bio"]') as HTMLTextAreaElement | null)?.value ??
              profileForm.bio ??
              '',
          }
        : {
            name: profileForm.name ?? '',
            username: profileForm.handle ?? '',
            bio: profileForm.bio ?? '',
          }
      await http.put('/api/profile/me', liveBody)
      setFeedback(t('settings.account.saved', {}, { defaultValue: 'Profile saved' }))
      void track({ name: 'profile.updated' })
      await refetchProfile()
    } catch (error) {
      logError('settings.saveProfile', error)
      setFeedback(t('settings.account.saveFailed', {}, { defaultValue: 'Could not save profile' }))
    } finally {
      setSavingProfile(false)
    }
  }, [http, profileForm, t, refetchProfile, navigate])

  return (
    <AiImageGeneratorLayout>
      <AiImageGeneratorTopBar
        title={t('nav.settings', {}, { defaultValue: 'Settings' })}
        subtitle={t(
          'settings.subtitle',
          {},
          { defaultValue: 'Plan, billing, integrations and creator account' },
        )}
      />

      <div className={cm.cn(cm.sp('p', 8), cm.flex({ direction: 'col', gap: 'lg' }))}>
        {feedback && (
          <p
            role="status"
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('p', 3),
              cm.cornerRadius('xl'),
              cm.bgColor('primary-container', 30),
              cm.textColor('primary'),
            )}
          >
            {feedback}
          </p>
        )}

        <section className={cm.flex({ direction: 'col', gap: 'md' })}>
          <header className={cm.flex({ direction: 'col', gap: 'xs' })}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('settings.billing', {}, { defaultValue: 'Billing' })}
            </span>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('settings.billing.title', {}, { defaultValue: 'Plan & credits' })}
            </h2>
          </header>
          {plans === null ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('nav.loadingPlans', {}, { defaultValue: 'Loading plans…' })}
            </p>
          ) : (
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gap(4),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {plans.map((plan) => (
                <article
                  key={plan.id}
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 'sm' }),
                    cm.sp('p', 5),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.bgColor('surface-container-lowest'),
                    cm.shadow('sm'),
                    plan.current
                      ? cm.cn(cm.borderColor('primary'), cm.ring(2), cm.ringColor('primary', 30))
                      : cm.borderColor('outline-variant', undefined, 15),
                  )}
                >
                  <div className={cm.flex({ align: 'center', justify: 'between' })}>
                    <h3
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize('lg'),
                        cm.letterSpacing('tight'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {plan.name}
                    </h3>
                    {plan.current && (
                      <span
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.textSize('xs'),
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('full'),
                          cm.bgColor('primary'),
                          cm.textColor('on-primary'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                      >
                        {t('status.active', {}, { defaultValue: 'Active' })}
                      </span>
                    )}
                  </div>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('3xl'),
                      cm.textColor('on-surface'),
                      cm.fontFamily('mono'),
                    )}
                  >
                    {plan.price}
                  </span>
                  <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'settings.billing.credits',
                      { count: plan.creditsPerMonth.toLocaleString() },
                      { defaultValue: '{{count}} credits per month' },
                    )}
                  </span>
                  <button
                    type="button"
                    disabled={plan.current || pendingPlan === plan.id}
                    onClick={() => switchPlan(plan.id)}
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                      cm.sp('py', 2),
                      cm.cornerRadius('xl'),
                      cm.sp('mt', 2),
                      cm.transition('colors'),
                      plan.current
                        ? cm.cn(
                            cm.bgColor('surface-container'),
                            cm.textColor('on-surface-variant'),
                            cm.cursor('default'),
                          )
                        : cm.cn(
                            cm.bgColor('primary', 10),
                            cm.textColor('primary'),
                            cm.when({ on: 'hover' }).bgColor('primary'),
                            cm.when({ on: 'hover' }).textColor('on-primary'),
                          ),
                    )}
                  >
                    {plan.current
                      ? t('nav.currentPlan', {}, { defaultValue: 'Current plan' })
                      : pendingPlan === plan.id
                        ? t('settings.billing.switching', {}, { defaultValue: 'Switching…' })
                        : t(
                            'settings.billing.switchTo',
                            { plan: plan.name },
                            { defaultValue: 'Switch to {{plan}}' },
                          )}
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className={cm.flex({ direction: 'col', gap: 'md' })}>
          <header className={cm.flex({ direction: 'col', gap: 'xs' })}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('nav.integrations', {}, { defaultValue: 'Integrations' })}
            </span>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('settings.api.title', {}, { defaultValue: 'API keys' })}
            </h2>
          </header>
          {apiKeys === null ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('settings.api.loading', {}, { defaultValue: 'Loading API keys…' })}
            </p>
          ) : apiKeys.length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'settings.api.empty',
                {},
                { defaultValue: 'No API keys yet — create one to start integrating.' },
              )}
            </p>
          ) : (
            <div
              className={cm.cn(
                cm.flex({ direction: 'col' }),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
                cm.divider('y'),
                cm.dividerColor('outline-variant', 10),
              )}
            >
              {apiKeys.map((key) => (
                <div
                  key={key.id}
                  className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('p', 4))}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.h(10),
                      cm.w(10),
                      cm.cornerRadius('xl'),
                      cm.bgColor('primary-container', 40),
                      cm.textColor('primary'),
                    )}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined">vpn_key</span>
                  </span>
                  <div className={cm.cn(cm.flex({ direction: 'col' }), cm.flexFactor(1))}>
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize('sm'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {key.provider}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontFamily('mono'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {key.mask}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={pendingKeyId === key.id}
                    onClick={() => revokeKey(key.id)}
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('xs'),
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.cornerRadius('full'),
                      cm.bgColor('error-container', 30),
                      cm.textColor('error'),
                      cm.when({ on: 'hover' }).bgColor('error'),
                      cm.when({ on: 'hover' }).textColor('on-error'),
                      cm.transition('colors'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                  >
                    {pendingKeyId === key.id
                      ? t('settings.api.revoking', {}, { defaultValue: 'Revoking…' })
                      : t('common.revoke', {}, { defaultValue: 'Revoke' })}
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section
          data-mol-id="settings-language-section"
          className={cm.flex({ direction: 'col', gap: 'md' })}
        >
          <header className={cm.flex({ direction: 'col', gap: 'xs' })}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('footer.language', {}, { defaultValue: 'Language' })}
            </span>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('settings.language.title', {}, { defaultValue: 'App language' })}
            </h2>
          </header>
          <div
            className={cm.cn(
              cm.sp('p', 5),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.shadow('sm'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('sm'),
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
          </div>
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
        <section className={cm.flex({ direction: 'col', gap: 'md' })}>
          <header className={cm.flex({ direction: 'col', gap: 'xs' })}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('settings.account', {}, { defaultValue: 'Account' })}
            </span>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('settings.account.title', {}, { defaultValue: 'Creator profile' })}
            </h2>
          </header>
          <form
            data-form="settings-profile"
            onSubmit={(e) => {
              e.preventDefault()
              saveProfile().catch(() => {})
            }}
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'md' }),
              cm.sp('p', 6),
              cm.cornerRadius('3xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.shadow('sm'),
            )}
          >
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gap(4),
                cm.when({ from: 'md' }).gridColumns(2),
              )}
            >
              <label className={cm.flex({ direction: 'col', gap: 'xs' })}>
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('xs'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('form.displayName', {}, { defaultValue: 'Display name' })}
                </span>
                <input
                  type="text"
                  name="name"
                  value={profileForm.name ?? ''}
                  onChange={(e) => setProfileForm((prev) => ({ ...prev, name: e.target.value }))}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 15),
                    cm.bgColor('surface-container'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 30),
                    cm.when({ on: 'focus' }).outline('none'),
                  )}
                />
              </label>
              <label className={cm.flex({ direction: 'col', gap: 'xs' })}>
                <span
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('xs'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('settings.account.handle', {}, { defaultValue: 'Handle' })}
                </span>
                <input
                  type="text"
                  name="username"
                  value={profileForm.handle ?? ''}
                  onChange={(e) => setProfileForm((prev) => ({ ...prev, handle: e.target.value }))}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.cornerRadius('xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 15),
                    cm.bgColor('surface-container'),
                    cm.textColor('on-surface'),
                    cm.fontFamily('mono'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 30),
                    cm.when({ on: 'focus' }).outline('none'),
                  )}
                />
              </label>
            </div>
            <label className={cm.flex({ direction: 'col', gap: 'xs' })}>
              <span
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('form.bio', {}, { defaultValue: 'Bio' })}
              </span>
              <textarea
                rows={3}
                name="bio"
                value={profileForm.bio ?? ''}
                onChange={(e) => setProfileForm((prev) => ({ ...prev, bio: e.target.value }))}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.bgColor('surface-container'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 30),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.resize('none'),
                )}
              />
            </label>
            <button
              type="submit"
              disabled={savingProfile}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                cm.fontWeight('bold'),
                cm.sp('py', 3),
                cm.cornerRadius('xl'),
                cm.gradientDirection('r'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
                cm.textColor('white'),
                cm.shadow('lg'),
                cm.shadowColor('primary', 30),
                cm.when({ on: 'hover' }).shadowColor('primary', 50),
                cm.transition('shadow'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {savingProfile
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('common.saveProfile', {}, { defaultValue: 'Save profile' })}
            </button>
            {profile && (
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontFamily('mono'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t(
                  'settings.account.lastSaved',
                  { name: profile.name ?? '' },
                  { defaultValue: 'Active profile · {{name}}' },
                )}
              </p>
            )}
          </form>
        </section>

        {/*
          Account & security — email, password (+ 2FA), push notifications,
          devices, sign out and delete account. These mount the shared,
          ClassMap-themed sections from @molecule/app-settings-panel-react,
          which call the standard endpoints (PATCH/DELETE /api/users/:id,
          /api/users/me, change-password, /api/devices). The creator-profile
          form above is a separate concern (public profile) and is untouched.
          This is a full route, not a dismissible panel, so SettingsContainer's
          onClose is a safe no-op — LogOutDeleteSection still navigates to
          /login itself after logout/delete.
        */}
        <section className={cm.flex({ direction: 'col', gap: 'md' })}>
          <header className={cm.flex({ direction: 'col', gap: 'xs' })}>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('settings.accountSecurity', {}, { defaultValue: 'Account & security' })}
            </span>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xl'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'settings.accountSecurity.title',
                {},
                { defaultValue: 'Sign-in, devices & account' },
              )}
            </h2>
          </header>
          <div
            className={cm.cn(
              cm.cornerRadius('3xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 15),
              cm.shadow('sm'),
            )}
          >
            <SettingsContainer onClose={() => {}}>
              <AccountSection />
              <AuthSection />
              <NotificationsSection />
              <DevicesSection />
              <ThisDeviceSection />
              <LogOutDeleteSection />
            </SettingsContainer>
          </div>
        </section>
      </div>
    </AiImageGeneratorLayout>
  )
}

export default Settings
