import { useEffect, useMemo, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface PriceRow {
  period: 'month' | 'year'
  price: string
  stripePriceId: string | null
}

interface TierLimits {
  maxMeters: number
  maxReadings: number
  maxAlerts: number
  maxCosts: number
  retentionDays: number
}

interface TierRow {
  key: string
  name: string
  prices: PriceRow[]
  limits: TierLimits
}

interface BillingStatus {
  planKey: string
  category: string
  name: string
  isFree: boolean
  limits: TierLimits
}

interface CheckoutResponse {
  checkoutUrl?: string
  updated?: boolean
}

const FEATURE_LABELS: Array<{ key: keyof TierLimits; label: string; format?: 'days' }> = [
  { key: 'maxMeters', label: 'Meters' },
  { key: 'maxReadings', label: 'Readings / month' },
  { key: 'maxAlerts', label: 'Alert rules' },
  { key: 'maxCosts', label: 'Rate plans' },
  { key: 'retentionDays', label: 'History retention', format: 'days' },
]

function formatLimit(value: number | boolean | undefined, format?: 'days'): string {
  if (value === undefined || value === null) return '—'
  if (typeof value === 'boolean') return value ? '✓' : '—'
  if (value === 0) return 'Unlimited'
  if (value >= 999_999) return 'Unlimited'
  if (format === 'days') {
    if (value % 365 === 0) {
      const years = value / 365
      return years === 1 ? '1 year' : `${years} years`
    }
    return `${value.toLocaleString()} days`
  }
  return value.toLocaleString()
}

export function Billing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [tiers, setTiers] = useState<TierRow[]>([])
  const [status, setStatus] = useState<BillingStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pendingPriceId, setPendingPriceId] = useState<string | null>(null)
  const [actionMessage, setActionMessage] = useState<string | null>(null)

  async function refreshStatus(): Promise<void> {
    try {
      const fresh = await http.get<BillingStatus>('/api/billing/status')
      const data = unwrapSingle<BillingStatus>(fresh?.data)
      if (data) setStatus(data)
    } catch (_error) {
      // ignore — status endpoint optional, UI degrades gracefully without it
    }
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    void (async () => {
      try {
        const [tiersResp, statusResp] = await Promise.all([
          http.get<TierRow[]>('/api/billing/tiers'),
          http.get<BillingStatus>('/api/billing/status').catch(() => null),
        ])
        if (cancelled) return
        const tierData = unwrapList<TierRow>(tiersResp?.data)
        setTiers(tierData)
        if (statusResp) setStatus(unwrapSingle<BillingStatus>(statusResp.data))
      } catch (err) {
        if (!cancelled)
          setError(
            err instanceof Error
              ? err.message
              : t('billing.loadError', {}, { defaultValue: 'Could not load billing.' }),
          )
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [http, t])

  async function handleUpgrade(priceId: string | null): Promise<void> {
    if (!priceId) return
    setPendingPriceId(priceId)
    setActionMessage(null)
    setError(null)
    try {
      const resp = await http.post<CheckoutResponse>('/api/billing/checkout', { priceId })
      const data = unwrapSingle<CheckoutResponse>(resp?.data) ?? {}
      if (data.checkoutUrl) {
        // Conversion funnel: the Stripe-hosted session opened. The
        // subscription itself is confirmed by the webhook → /billing.
        void track({ name: 'billing.checkout_started', properties: { price_id: priceId } })
        if (typeof window !== 'undefined') window.location.href = data.checkoutUrl
        setActionMessage(
          t('billing.redirecting', {}, { defaultValue: 'Redirecting to Stripe checkout\u2026' }),
        )
      } else if (data.updated) {
        setActionMessage(
          t('nav.subscriptionUpdated', {}, { defaultValue: 'Subscription updated.' }),
        )
        await refreshStatus()
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('nav.couldNotStartCheckout', {}, { defaultValue: 'Could not start checkout.' }),
      )
    } finally {
      setPendingPriceId(null)
    }
  }

  async function handleCancel(): Promise<void> {
    setPendingPriceId('cancel')
    setActionMessage(null)
    setError(null)
    try {
      await http.post('/api/billing/cancel', {})
      setActionMessage(
        t('nav.subscriptionCancelled', {}, { defaultValue: 'Subscription cancelled.' }),
      )
      await refreshStatus()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('billing.cancelError', {}, { defaultValue: 'Could not cancel subscription.' }),
      )
    } finally {
      setPendingPriceId(null)
    }
  }

  const currentTierKey = status?.category ?? status?.planKey ?? 'free'

  const sortedTiers = useMemo(() => {
    const order = ['free', 'home', 'pro', 'team']
    return tiers.slice().sort((a, b) => {
      const ai = order.indexOf(a.key)
      const bi = order.indexOf(b.key)
      return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi)
    })
  }, [tiers])

  return (
    <div
      data-mol-id="billing-page"
      className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}
    >
      <div>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
          )}
        >
          {t('billing.heading', {}, { defaultValue: 'Plans & billing' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t(
            'billing.subheading',
            {},
            { defaultValue: 'Pick the plan that matches how much you meter.' },
          )}
        </p>
      </div>

      {actionMessage ? (
        <div
          data-mol-id="billing-action-status"
          role="status"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            cm.bgColor('success', 10),
            cm.textColor('success'),
          )}
        >
          {actionMessage}
        </div>
      ) : null}
      {error ? (
        <div
          data-mol-id="billing-error"
          role="alert"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
          )}
        >
          {error}
        </div>
      ) : null}

      <section
        data-mol-id="billing-current-plan"
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }),
          cm.sp('p', 8),
          cm.cornerRadius('3xl'),
          cm.textColor('white'),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-container'),
        )}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -16),
            cm.offset('bottom', -16),
            cm.w(64),
            cm.h(64),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div className={cm.cn(cm.flexFactor(1), cm.position('relative'), cm.zIndex(10))}>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 80),
              cm.sp('mb', 2),
            )}
          >
            {t('nav.currentPlan', {}, { defaultValue: 'Current plan' })}
          </p>
          <h2
            data-mol-id="billing-current-plan-name"
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
            )}
          >
            {status?.name ?? t('billing.loadingPlan', {}, { defaultValue: 'Loading\u2026' })}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 2),
              cm.textColor('white', 85),
              cm.maxW('md'),
            )}
          >
            {status?.isFree
              ? t(
                  'billing.freeBlurb',
                  {},
                  {
                    defaultValue:
                      'You are on the Free plan. Upgrade for more meters, longer history, and more alert rules.',
                  },
                )
              : t(
                  'billing.activeBlurb',
                  {},
                  { defaultValue: 'Your subscription is active. Manage it any time.' },
                )}
          </p>
        </div>
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('flex'),
            cm.flexDirection('col'),
            cm.alignItems('end'),
            cm.gap(3),
          )}
        >
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
              cm.textColor('white'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              workspace_premium
            </span>
            {status?.name ?? '\u2026'}
          </span>
          {status && !status.isFree ? (
            <button
              type="button"
              data-mol-id="billing-cancel"
              onClick={() => void handleCancel()}
              disabled={pendingPriceId === 'cancel'}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).shadow('md'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {pendingPriceId === 'cancel'
                ? t('billing.cancelling', {}, { defaultValue: 'Cancelling\u2026' })
                : t('nav.cancelSubscription', {}, { defaultValue: 'Cancel subscription' })}
            </button>
          ) : null}
        </div>
      </section>

      <section
        data-mol-id="billing-plan-grid"
        className={cm.cn(
          cm.grid({ gap: 'md' }),
          cm.gridColumns(1),
          cm.when({ from: 'md' }).gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(3),
        )}
      >
        {loading ? (
          <p
            data-mol-id="billing-plans-loading"
            className={cm.cn(cm.textSize('sm'), cm.sp('py', 4), cm.textColor('on-surface-variant'))}
          >
            {t('billing.loading', {}, { defaultValue: 'Loading plans\u2026' })}
          </p>
        ) : sortedTiers.length === 0 ? (
          <p
            data-mol-id="billing-plans-empty"
            className={cm.cn(cm.textSize('sm'), cm.sp('py', 4), cm.textColor('on-surface-variant'))}
          >
            {t('billing.plansEmpty', {}, { defaultValue: 'No plans configured yet.' })}
          </p>
        ) : (
          sortedTiers.map((plan) => {
            const isCurrent = plan.key === currentTierKey
            const monthly = plan.prices.find((p) => p.period === 'month')
            const upgradePriceId = monthly?.stripePriceId ?? null
            return (
              <div
                key={plan.key}
                data-mol-id={`billing-plan-${plan.key}`}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.transition('all'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  isCurrent
                    ? cm.cn(cm.borderColor('primary'), cm.bgColor('surface-container-lowest'))
                    : cm.cn(
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.bgColor('surface-container-lowest'),
                        cm.when({ on: 'hover' }).translateY(-0.5),
                        cm.when({ on: 'hover' }).shadow('md'),
                      ),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mb', 2),
                  )}
                >
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(`billing.plan.${plan.key}.name`, {}, { defaultValue: plan.name })}
                  </p>
                  {isCurrent ? (
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.roundedFull,
                        cm.fontWeight('bold'),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                      )}
                    >
                      {t('billing.currentBadge', {}, { defaultValue: 'Current' })}
                    </span>
                  ) : null}
                </div>
                <p
                  data-mol-id={`billing-plan-${plan.key}-price`}
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tighter'),
                  )}
                >
                  {monthly?.price ?? '\u2014'}
                </p>
                <ul
                  data-mol-id={`billing-plan-${plan.key}-features`}
                  className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.sp('my', 4))}
                >
                  {FEATURE_LABELS.map(({ key, label, format }) => (
                    <li
                      key={key}
                      className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.textSize('sm'))}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('base'),
                          cm.textColor('primary'),
                        )}
                        aria-hidden="true"
                      >
                        check_circle
                      </span>
                      <span className={cm.cn(cm.flexFactor(1))}>
                        {t(`billing.feature.${key}`, {}, { defaultValue: label })}
                      </span>
                      <span
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.tabularNumbers,
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {formatLimit(plan.limits[key], format)}
                      </span>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  data-mol-id={`billing-plan-${plan.key}-cta`}
                  disabled={isCurrent || !upgradePriceId || pendingPriceId === upgradePriceId}
                  onClick={() => void handleUpgrade(upgradePriceId)}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('xl'),
                    cm.sp('mt', 'auto'),
                    cm.transition('all'),
                    isCurrent
                      ? cm.cn(
                          cm.bgColor('surface-container'),
                          cm.textColor('on-surface-variant'),
                          cm.cursor('default'),
                        )
                      : !upgradePriceId
                        ? cm.cn(
                            cm.bgColor('surface-container'),
                            cm.textColor('on-surface-variant'),
                            cm.cursor('not-allowed'),
                          )
                        : cm.cn(
                            cm.bgColor('primary'),
                            cm.textColor('on-primary'),
                            cm.when({ on: 'hover' }).bgColor('primary', 90),
                          ),
                  )}
                >
                  {isCurrent
                    ? t('nav.currentPlan', {}, { defaultValue: 'Current plan' })
                    : !upgradePriceId
                      ? t('billing.unavailable', {}, { defaultValue: 'Contact sales' })
                      : pendingPriceId === upgradePriceId
                        ? t('billing.starting', {}, { defaultValue: 'Starting checkout\u2026' })
                        : t(
                            `billing.plan.${plan.key}.cta`,
                            {},
                            { defaultValue: `Switch to ${plan.name}` },
                          )}
                </button>
              </div>
            )
          })
        )}
      </section>

      <section
        data-mol-id="billing-history-section"
        className={cm.cn(
          cm.sp('p', 8),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('3xl'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.sp('mb', 4),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('billing.historyHeading', {}, { defaultValue: 'Invoice history' })}
        </h2>
        <p
          data-mol-id="billing-history-empty"
          className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
        >
          {t(
            'billing.historyEmpty',
            {},
            { defaultValue: 'Paid invoices will appear here once your subscription bills.' },
          )}
        </p>
      </section>
    </div>
  )
}

export default Billing
