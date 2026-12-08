import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { StatusPill } from '../components/StatusPill.js'

interface PriceRow {
  period: 'month' | 'year'
  price: string
  stripePriceId: string | null
}

interface TierRow {
  key: string
  name: string
  prices: PriceRow[]
  limits: {
    maxDrafts: number
    maxTemplates: number
    advancedFeatures: boolean
    canExport: boolean
    retentionDays: number
  }
}

interface BillingStatus {
  planKey: string
  category: string
  name: string
  isFree: boolean
  limits: TierRow['limits']
}

interface CheckoutResponse {
  checkoutUrl?: string
  updated?: boolean
}

const FEATURE_LABELS: Array<{ key: keyof TierRow['limits']; label: string }> = [
  { key: 'maxDrafts', label: 'Drafts allowed' },
  { key: 'maxTemplates', label: 'Templates allowed' },
  { key: 'advancedFeatures', label: 'Advanced AI features' },
  { key: 'canExport', label: 'Export your data' },
  { key: 'retentionDays', label: 'Retention (days)' },
]

function formatLimit(value: number | boolean): string {
  if (typeof value === 'boolean') return value ? '✓' : '—'
  if (value === 0) return 'Unlimited'
  if (value >= 999_999) return 'Unlimited'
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

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    ;(async () => {
      try {
        const [tiersResp, statusResp] = await Promise.all([
          http.get<{ data: TierRow[] }>('/billing/tiers'),
          http.get<BillingStatus>('/billing/status').catch(() => null),
        ])
        if (cancelled) return
        const tierData = (tiersResp.data?.data ?? []) as TierRow[]
        setTiers(tierData)
        if (statusResp) setStatus(statusResp.data)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load billing')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [http])

  const handleUpgrade = async (priceId: string | null) => {
    if (!priceId) return
    setPendingPriceId(priceId)
    setActionMessage(null)
    setError(null)
    try {
      const resp = await http.post<CheckoutResponse>('/billing/checkout', { priceId })
      if (resp.data.checkoutUrl) {
        if (typeof window !== 'undefined') window.location.href = resp.data.checkoutUrl
        setActionMessage(
          t('billing.redirecting', {}, { defaultValue: 'Redirecting to Stripe checkout…' }),
        )
      } else if (resp.data.updated) {
        setActionMessage(
          t('nav.subscriptionUpdated', {}, { defaultValue: 'Subscription updated.' }),
        )
        // Refresh status
        const fresh = await http.get<BillingStatus>('/billing/status').catch(() => null)
        if (fresh) setStatus(fresh.data)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start checkout')
    } finally {
      setPendingPriceId(null)
    }
  }

  const handleCancel = async () => {
    setPendingPriceId('cancel')
    setActionMessage(null)
    setError(null)
    try {
      await http.post('/billing/cancel', {})
      setActionMessage(
        t('nav.subscriptionCancelled', {}, { defaultValue: 'Subscription cancelled.' }),
      )
      const fresh = await http.get<BillingStatus>('/billing/status').catch(() => null)
      if (fresh) setStatus(fresh.data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel subscription')
    } finally {
      setPendingPriceId(null)
    }
  }

  const currentTierKey = status?.category ?? 'free'

  const sortedTiers = useMemo(() => {
    const order = ['free', 'pro', 'team']
    return tiers.slice().sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
  }, [tiers])

  return (
    <div
      data-mol-id="billing-page"
      className={cm.cn(
        cm.sp('px', 4),
        cm.sp('py', 6),
        cm.when({ from: 'md' }).sp('px', 8),
        cm.when({ from: 'md' }).sp('py', 8),
        cm.maxW('7xl'),
        cm.sp('mx', 'auto'),
        cm.stack(8),
      )}
    >
      <header>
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
            { defaultValue: 'Pick the plan that matches how you send.' },
          )}
        </p>
      </header>

      {actionMessage && (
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
      )}
      {error && (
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
      )}

      <section
        data-mol-id="billing-current-plan"
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }),
          cm.sp('p', 8),
          cm.cornerRadius('3xl'),
          cm.textColor('white'),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.borderWidth(),
          cm.borderColor('secondary', undefined, 40),
        )}
        style={{
          background:
            'linear-gradient(135deg, var(--color-primary) 0%, color-mix(in srgb, var(--color-primary) 70%, #a78bfa) 100%)',
          boxShadow: '0 16px 48px color-mix(in srgb, var(--color-primary) 25%, transparent)',
        }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -16),
            cm.offset('bottom', -16),
            cm.w(64),
            cm.h(64),
            cm.cornerRadius('full'),
            cm.blur('3xl'),
          )}
          style={{ background: 'color-mix(in srgb, var(--color-secondary) 45%, transparent)' }}
          aria-hidden="true"
        />
        <div className={cm.cn(cm.flexFactor(1), cm.position('relative'), cm.zIndex(10))}>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 70),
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
            {status?.name ?? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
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
                  { defaultValue: 'You are on the Free plan. Upgrade for unlimited sends.' },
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
            style={{
              border: '1px solid color-mix(in srgb, var(--color-secondary) 45%, transparent)',
            }}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              workspace_premium
            </span>
            {status?.name ?? '…'}
          </span>
          {!status?.isFree && (
            <button
              type="button"
              data-mol-id="billing-cancel"
              onClick={handleCancel}
              disabled={pendingPriceId === 'cancel'}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.transition('all'),
                cm.when({ on: 'hover' }).shadow('md'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
              style={{ background: 'var(--color-secondary)', color: 'var(--color-on-secondary)' }}
            >
              {pendingPriceId === 'cancel'
                ? t('common.cancellingEllipsis', {}, { defaultValue: 'Cancelling…' })
                : t('nav.cancelSubscription', {}, { defaultValue: 'Cancel subscription' })}
            </button>
          )}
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
            {t('nav.loadingPlans', {}, { defaultValue: 'Loading plans…' })}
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
                  cm.shadow('sm'),
                  cm.borderWidth(),
                  cm.transition('all'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  isCurrent
                    ? cm.cn(cm.borderColor('secondary'), cm.bgColor('surface-container-lowest'))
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
                  {isCurrent && (
                    <StatusPill
                      status="ai-generated"
                      label={t('billing.currentBadge', {}, { defaultValue: 'Current' })}
                      icon="check_circle"
                    />
                  )}
                </div>
                <p
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tighter'),
                  )}
                >
                  {monthly?.price ?? '—'}
                </p>
                <ul
                  data-mol-id={`billing-plan-${plan.key}-features`}
                  className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.sp('my', 4))}
                >
                  {FEATURE_LABELS.map(({ key, label }) => (
                    <li
                      key={key}
                      className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.textSize('sm'))}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('base'),
                          cm.textColor('secondary'),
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
                        {formatLimit(plan.limits[key])}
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
                        : cm.cn(cm.textColor('white'), cm.when({ on: 'hover' }).shadow('md')),
                  )}
                  style={
                    !isCurrent && upgradePriceId
                      ? {
                          background:
                            'linear-gradient(135deg, var(--color-primary), color-mix(in srgb, var(--color-primary) 70%, #a78bfa))',
                        }
                      : undefined
                  }
                >
                  {isCurrent
                    ? t('billing.currentBadge', {}, { defaultValue: 'Current plan' })
                    : !upgradePriceId
                      ? t('billing.unavailable', {}, { defaultValue: 'Contact sales' })
                      : pendingPriceId === upgradePriceId
                        ? t('billing.starting', {}, { defaultValue: 'Starting checkout…' })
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
export { Billing as BillingPage }
