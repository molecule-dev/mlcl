import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import {
  type ApiBillingStatus,
  type ApiBillingTier,
  type ApiPlan,
  type ApiSubscription,
  centsToLabel,
  formatDate,
  unwrapList,
  unwrapSingle,
} from '../lib/api.js'

interface CheckoutResponse {
  checkoutUrl?: string
  updated?: boolean
}

export function Billing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth()

  const [status, setStatus] = useState<ApiBillingStatus | null>(null)
  const [tiers, setTiers] = useState<ApiBillingTier[]>([])
  const [plans, setPlans] = useState<ApiPlan[]>([])
  const [subscription, setSubscription] = useState<ApiSubscription | null>(null)
  const [loading, setLoading] = useState(true)
  const [actioning, setActioning] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = () =>
    Promise.all([
      http
        .get('/api/billing/status')
        .then(unwrapSingle<ApiBillingStatus>)
        .catch(() => null),
      http
        .get('/api/billing/tiers')
        .then(unwrapList<ApiBillingTier>)
        .catch(() => []),
      http
        .get('/api/plans')
        .then(unwrapList<ApiPlan>)
        .catch(() => []),
      http
        .get('/api/subscriptions/mine')
        .then(unwrapSingle<ApiSubscription>)
        .catch(() => null),
    ])

  useEffect(() => {
    let cancelled = false
    refresh()
      .then(([s, ts, ps, sub]) => {
        if (cancelled) return
        setStatus(s)
        setTiers(ts)
        setPlans(ps)
        setSubscription(sub)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http])

  const startCheckout = async (priceId: string) => {
    setActioning(true)
    setFeedback(null)
    setError(null)
    try {
      // useHttpClient().post() returns the HttpResponse envelope; unwrap
      // before reading checkoutUrl/updated. Without this, Stripe redirect
      // is silently dropped and the user stays on /billing.
      const result = unwrapSingle<CheckoutResponse>(
        await http.post('/api/billing/checkout', { priceId }),
      )
      if (result?.checkoutUrl) {
        track({ name: 'billing.checkout_started', properties: { priceId, source: 'billing' } })
        window.location.href = result.checkoutUrl
        return
      }
      if (result?.updated) {
        track({ name: 'box.subscribed', properties: { priceId, method: 'stripe' } })
        setFeedback(t('nav.subscriptionUpdated', {}, { defaultValue: 'Subscription updated.' }))
        const [s, , , sub] = await refresh()
        setStatus(s)
        setSubscription(sub)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setActioning(false)
    }
  }

  const pause = async () => {
    if (!subscription) return
    setActioning(true)
    setFeedback(null)
    setError(null)
    try {
      const updated = unwrapSingle<ApiSubscription>(
        await http.post('/api/subscriptions/mine/pause', {}),
      )
      setSubscription(updated)
      setFeedback(t('billing.actions.paused', {}, { defaultValue: 'Subscription paused.' }))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setActioning(false)
    }
  }

  const resume = async () => {
    if (!subscription) return
    setActioning(true)
    setFeedback(null)
    setError(null)
    try {
      const updated = unwrapSingle<ApiSubscription>(
        await http.post('/api/subscriptions/mine/resume', {}),
      )
      setSubscription(updated)
      setFeedback(t('billing.actions.resumed', {}, { defaultValue: 'Subscription resumed.' }))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setActioning(false)
    }
  }

  const cancel = async () => {
    if (!subscription) return
    setActioning(true)
    setFeedback(null)
    setError(null)
    try {
      const updated = unwrapSingle<ApiSubscription>(
        await http.post('/api/subscriptions/mine/cancel', { reason: 'user-initiated' }),
      )
      setSubscription(updated)
      setFeedback(t('nav.subscriptionCancelled', {}, { defaultValue: 'Subscription cancelled.' }))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setActioning(false)
    }
  }

  const currentPlan = subscription
    ? (plans.find((p) => p.id === subscription.plan_id) ?? null)
    : null

  const billingName = user?.name ?? '—'
  const billingEmail = user?.email ?? '—'

  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }), cm.sp('py', 8))}
      data-testid="billing-page"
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
          {t('billing.eyebrow', {}, { defaultValue: 'Plan & payments' })}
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
          {t('settings.billing', {}, { defaultValue: 'Billing' })}
        </h1>
        <p
          className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}
        >
          {t(
            'billing.subtitle',
            {},
            { defaultValue: 'Manage your tier, payment method, and review past activity.' },
          )}
        </p>
      </div>

      {loading ? (
        <div
          className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textMuted)}
          data-testid="billing-loading"
        >
          {t('billing.loading', {}, { defaultValue: 'Loading billing…' })}
        </div>
      ) : (
        <>
          {error && (
            <p
              className={cm.cn(
                cm.sp('p', 3),
                cm.cornerRadius('xl'),
                cm.bgColor('error', 10),
                cm.textColor('error'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
              )}
              role="alert"
              data-testid="billing-error"
            >
              {error}
            </p>
          )}
          {feedback && (
            <p
              className={cm.cn(
                cm.sp('p', 3),
                cm.cornerRadius('xl'),
                cm.bgColor('success-light'),
                cm.textColor('success'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
              )}
              role="status"
              data-testid="billing-feedback"
            >
              {feedback}
            </p>
          )}
          <div className={cm.cn(cm.grid({ gap: 'md' }), cm.when({ from: 'lg' }).gridColumns(3))}>
            <article
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'md' }),
                cm.sp('p', 8),
                cm.cornerRadius('2xl'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.textColor('on-primary'),
                cm.position('relative'),
                cm.overflow('hidden'),
              )}
              data-testid="billing-plan-card"
            >
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-primary', 80),
                )}
              >
                {t('billing.plan.eyebrow', {}, { defaultValue: 'Active plan' })}
              </span>
              <h2
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                )}
                data-testid="billing-plan-name"
              >
                {currentPlan?.name ?? status?.name ?? t('nav.free', {}, { defaultValue: 'Free' })}
              </h2>
              <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'sm' }))}>
                <span
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                  )}
                >
                  {currentPlan ? centsToLabel(currentPlan.price, currentPlan.currency) : '$0'}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-primary', 80),
                  )}
                >
                  {`/ ${currentPlan?.interval ?? 'month'}`}
                </span>
              </div>
              {subscription?.next_billing_date && (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-primary', 90),
                    cm.maxW('xs'),
                  )}
                >
                  {t(
                    'billing.plan.next',
                    { date: formatDate(subscription.next_billing_date) },
                    { defaultValue: 'Renews automatically on {{date}}.' },
                  )}
                </p>
              )}
              {subscription && (
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-primary', 80),
                  )}
                  data-testid="billing-plan-status"
                >
                  {t(
                    'billing.plan.status',
                    { status: subscription.status },
                    { defaultValue: 'Status: {{status}}' },
                  )}
                </p>
              )}
              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.sp('mt', 2))}>
                <Link
                  to="/customize"
                  data-testid="billing-change-tier"
                  className={cm.cn(
                    cm.sp('py', 3),
                    cm.sp('px', 5),
                    cm.fontWeight('bold'),
                    cm.roundedFull,
                    cm.textSize('sm'),
                    cm.textAlign('center'),
                    cm.bgColor('surface'),
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).bgColor('surface', 90),
                    cm.transition('all'),
                  )}
                >
                  {t('billing.plan.cta.change', {}, { defaultValue: 'Change tier' })}
                </Link>
                {subscription?.status === 'active' ? (
                  <button
                    type="button"
                    onClick={pause}
                    disabled={actioning}
                    data-testid="billing-pause"
                    className={cm.cn(
                      cm.sp('py', 3),
                      cm.sp('px', 5),
                      cm.fontWeight('bold'),
                      cm.roundedFull,
                      cm.textSize('sm'),
                      cm.borderWidth(2),
                      cm.borderColor('on-primary', undefined, 40),
                      cm.textColor('on-primary'),
                      cm.when({ on: 'hover' }).bgColor('on-primary', 10),
                      cm.transition('all'),
                      cm.when({ on: 'disabled' }).opacity(60),
                    )}
                  >
                    {t('billing.plan.cta.pause', {}, { defaultValue: 'Pause subscription' })}
                  </button>
                ) : subscription?.status === 'paused' ? (
                  <button
                    type="button"
                    onClick={resume}
                    disabled={actioning}
                    data-testid="billing-resume"
                    className={cm.cn(
                      cm.sp('py', 3),
                      cm.sp('px', 5),
                      cm.fontWeight('bold'),
                      cm.roundedFull,
                      cm.textSize('sm'),
                      cm.borderWidth(2),
                      cm.borderColor('on-primary', undefined, 40),
                      cm.textColor('on-primary'),
                      cm.when({ on: 'hover' }).bgColor('on-primary', 10),
                      cm.transition('all'),
                      cm.when({ on: 'disabled' }).opacity(60),
                    )}
                  >
                    {t('billing.plan.cta.resume', {}, { defaultValue: 'Resume subscription' })}
                  </button>
                ) : null}
                {subscription && subscription.status !== 'cancelled' && (
                  <ConfirmButton
                    label={t('nav.cancelSubscription', {}, { defaultValue: 'Cancel subscription' })}
                    confirmLabel={t(
                      'billing.actions.confirmCancel',
                      {},
                      { defaultValue: 'Cancel your subscription? You can resubscribe anytime.' },
                    )}
                    pendingLabel={t(
                      'common.cancellingEllipsis',
                      {},
                      { defaultValue: 'Cancelling…' },
                    )}
                    onConfirm={cancel}
                    disabled={actioning}
                    disarmSeconds={6}
                    data-testid="billing-cancel"
                    className={cm.cn(
                      cm.sp('py', 2),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-primary', 70),
                      cm.when({ on: 'hover' }).textColor('on-primary'),
                      cm.textDecoration('underline'),
                      cm.transition('colors'),
                      cm.when({ on: 'disabled' }).opacity(60),
                    )}
                  />
                )}
              </div>
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('right', -12),
                  cm.offset('bottom', -12),
                  cm.w(48),
                  cm.h(48),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface', 15),
                  cm.blur('3xl'),
                )}
              />
            </article>

            <article
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'md' }),
                cm.sp('p', 8),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
              )}
              data-testid="billing-payment-card"
            >
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {t('nav.paymentMethod', {}, { defaultValue: 'Payment method' })}
              </span>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'billing.payment.body',
                  {},
                  {
                    defaultValue:
                      'Payment is handled by Stripe Checkout — your full card number never touches our servers. Click any tier below to add or update your card.',
                  },
                )}
              </p>
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(12),
                    cm.h(12),
                    cm.cornerRadius('xl'),
                    cm.bgColor('on-surface'),
                    cm.textColor('surface'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}>credit_card</span>
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {subscription?.payment_subscription_id || subscription?.stripe_subscription_id
                    ? t('billing.payment.linked', {}, { defaultValue: 'Card on file via Stripe' })
                    : t('billing.payment.none', {}, { defaultValue: 'No card on file yet' })}
                </span>
              </div>
            </article>

            <article
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'md' }),
                cm.sp('p', 8),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 30),
              )}
              data-testid="billing-contact-card"
            >
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary'),
                )}
              >
                {t('billing.contact.eyebrow', {}, { defaultValue: 'Billing contact' })}
              </span>
              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                <span
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('extrabold'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {billingName}
                </span>
                <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {billingEmail}
                </span>
              </div>
              <Link
                to="/settings"
                data-testid="billing-edit-contact"
                className={cm.cn(
                  cm.sp('py', 3),
                  cm.sp('px', 5),
                  cm.fontWeight('bold'),
                  cm.roundedFull,
                  cm.textSize('sm'),
                  cm.textAlign('center'),
                  cm.borderWidth(2),
                  cm.borderColor('on-surface'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('on-surface'),
                  cm.when({ on: 'hover' }).textColor('surface'),
                  cm.transition('all'),
                )}
              >
                {t('billing.contact.cta.update', {}, { defaultValue: 'Edit billing contact' })}
              </Link>
            </article>
          </div>

          <section
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'md' }),
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
            )}
            data-testid="billing-tiers"
          >
            <h2
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('billing.tiers.heading', {}, { defaultValue: 'Available tiers' })}
            </h2>
            <p className={cm.textMuted}>
              {t(
                'billing.tiers.body',
                {},
                { defaultValue: 'Pick a tier and we will route you to Stripe Checkout.' },
              )}
            </p>
            {tiers.length === 0 ? (
              <p className={cm.textMuted}>
                {t('billing.tiers.empty', {}, { defaultValue: 'No tiers configured yet.' })}
              </p>
            ) : (
              <div
                className={cm.cn(
                  cm.grid({ gap: 'md' }),
                  cm.gridColumns(1),
                  cm.when({ from: 'md' }).gridColumns(3),
                )}
              >
                {tiers.map((tier) => (
                  <article
                    key={tier.key}
                    data-testid={`billing-tier-${tier.key}`}
                    className={cm.cn(
                      cm.flex({ direction: 'col', gap: 'sm' }),
                      cm.sp('p', 5),
                      cm.cornerRadius('2xl'),
                      cm.borderWidth(2),
                      cm.borderColor('outline-variant', undefined, 30),
                      cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                    )}
                  >
                    <h3
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('tight'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {tier.name}
                    </h3>
                    <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                      {tier.prices.map((price) => (
                        <li
                          key={price.period}
                          className={cm.cn(
                            cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                          )}
                        >
                          <div className={cm.cn(cm.flex({ direction: 'col' }))}>
                            <span
                              className={cm.cn(
                                cm.textSize('sm'),
                                cm.fontWeight('bold'),
                                cm.textColor('on-surface'),
                              )}
                            >
                              {price.price}
                            </span>
                            <span
                              className={cm.cn(
                                cm.textSize({ px: 10 }),
                                cm.textTransform('uppercase'),
                                cm.letterSpacing('widest'),
                                cm.textColor('on-surface-variant'),
                              )}
                            >
                              {`per ${price.period}`}
                            </span>
                          </div>
                          {price.stripePriceId ? (
                            <button
                              type="button"
                              onClick={() => startCheckout(price.stripePriceId!)}
                              disabled={actioning}
                              data-testid={`billing-tier-${tier.key}-${price.period}`}
                              className={cm.cn(
                                cm.sp('px', 4),
                                cm.minH({ px: 40 }),
                                cm.fontWeight('bold'),
                                cm.roundedFull,
                                cm.textSize('xs'),
                                cm.textTransform('uppercase'),
                                cm.letterSpacing('widest'),
                                cm.bgColor('primary'),
                                cm.textColor('on-primary'),
                                cm.when({ on: 'hover' }).bgColor('primary-hover'),
                                cm.transition('all'),
                                cm.when({ on: 'disabled' }).opacity(60),
                              )}
                            >
                              {t('billing.tiers.choose', {}, { defaultValue: 'Choose' })}
                            </button>
                          ) : (
                            <span
                              className={cm.cn(
                                cm.textSize({ px: 10 }),
                                cm.textTransform('uppercase'),
                                cm.letterSpacing('widest'),
                                cm.textColor('on-surface-variant'),
                              )}
                            >
                              {t('nav.free', {}, { defaultValue: 'Free' })}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

export default Billing
