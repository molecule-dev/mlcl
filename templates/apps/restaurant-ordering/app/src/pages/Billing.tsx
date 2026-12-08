import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'

import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface TierPrice {
  period: 'month' | 'year'
  price: string
  stripePriceId: string | null
}

interface Tier {
  key: string
  name: string
  prices: TierPrice[]
  limits?: Record<string, number | boolean | null>
}

interface Status {
  planKey: string
  category: string
  name: string
  limits?: Record<string, number | boolean | null>
  isFree: boolean
}

function formatFeatures(limits?: Record<string, number | boolean | null>): string[] {
  if (!limits) return []
  const fmt = (n: unknown) =>
    typeof n === 'number' && n >= 999_999
      ? 'Unlimited'
      : typeof n === 'number'
        ? n.toLocaleString()
        : String(n)
  const out: string[] = []
  if (limits.maxMenu != null) out.push(`${fmt(limits.maxMenu)} menu items`)
  if (limits.maxTables != null) out.push(`${fmt(limits.maxTables)} tables`)
  if (limits.maxOrders != null) out.push(`${fmt(limits.maxOrders)} orders / day`)
  if (limits.advancedFeatures === true) out.push('Advanced analytics')
  if (limits.canExport === true) out.push('CSV export')
  if (typeof limits.retentionDays === 'number') {
    out.push(
      limits.retentionDays === 0 ? 'Unlimited history' : `${limits.retentionDays}-day history`,
    )
  }
  return out
}

export function Billing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [tiers, setTiers] = useState<Tier[]>([])
  const [status, setStatus] = useState<Status | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [tiersRes, statusRes] = await Promise.all([
        http.get('/api/billing/tiers'),
        http.get('/api/billing/status'),
      ])
      setTiers(unwrapList<Tier>(tiersRes))
      setStatus(unwrapSingle<Status>(statusRes))
    } catch (error) {
      logError('billing.load', error)
      setError(t('billing.loadError', {}, { defaultValue: 'Could not load billing.' }))
    } finally {
      setLoading(false)
    }
  }, [http, t])

  useEffect(() => {
    void reload()
  }, [reload])

  const handleSwitch = useCallback(
    async (priceId?: string) => {
      if (!priceId) {
        setError(
          t(
            'billing.priceUnavailable',
            {},
            { defaultValue: 'This plan does not have a configured price.' },
          ),
        )
        return
      }
      setBusy(true)
      setError(null)
      setMessage(null)
      try {
        const checkout = unwrapSingle<{ checkoutUrl?: string; updated?: boolean }>(
          await http.post('/api/billing/checkout', { priceId }),
        )
        if (checkout?.checkoutUrl) {
          window.location.href = checkout.checkoutUrl
          return
        }
        if (checkout?.updated) {
          setMessage(t('billing.updated', {}, { defaultValue: 'Plan updated.' }))
          await reload()
        }
      } catch (error) {
        logError('billing.checkout', error)
        setError(t('nav.couldNotStartCheckout', {}, { defaultValue: 'Could not start checkout.' }))
      } finally {
        setBusy(false)
      }
    },
    [http, reload, t],
  )

  const handleCancel = useCallback(async () => {
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      await http.post('/api/billing/cancel', {})
      setMessage(t('nav.subscriptionCancelled', {}, { defaultValue: 'Subscription cancelled.' }))
      await reload()
    } catch (error) {
      logError('billing.cancel', error)
      setError(t('billing.cancelError', {}, { defaultValue: 'Could not cancel subscription.' }))
    } finally {
      setBusy(false)
    }
  }, [http, reload, t])

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}>
      <header>
        <Link
          to="/settings"
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.verticalAlign('middle'))}
            aria-hidden="true"
          >
            arrow_back
          </span>
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </Link>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.sp('mt', 2),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.fontFamily('display'),
          )}
        >
          {t('nav.planAndBilling', {}, { defaultValue: 'Plan & billing' })}
        </h1>
        <p
          data-testid="billing-current"
          className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
        >
          {status
            ? t(
                'billing.currentPlan',
                { name: status.name },
                { defaultValue: 'Current plan: {{name}}' },
              )
            : t('billing.subheading', {}, { defaultValue: 'Pick the plan that fits tonight.' })}
        </p>
      </header>

      {error ? (
        <p
          data-testid="billing-error"
          className={cm.cn(cm.sp('py', 4), cm.textCenter, cm.textColor('error'))}
        >
          {error}
        </p>
      ) : null}
      {message ? (
        <p
          data-testid="billing-success"
          className={cm.cn(cm.sp('py', 4), cm.textCenter, cm.textColor('primary'))}
        >
          {message}
        </p>
      ) : null}

      {loading && tiers.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : tiers.length === 0 ? (
        <p
          data-testid="billing-empty"
          className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}
        >
          {t(
            'billing.noPlans',
            {},
            { defaultValue: 'No plans configured. Set Stripe price IDs in your environment.' },
          )}
        </p>
      ) : (
        <section
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(3),
          )}
        >
          {tiers.map((tier) => {
            const monthly = tier.prices.find((p) => p.period === 'month') ?? tier.prices[0]
            const yearly = tier.prices.find((p) => p.period === 'year')
            const isCurrent = status?.category === tier.key
            const isFree = tier.key === 'free'
            const features = formatFeatures(tier.limits)
            return (
              <article
                key={tier.key}
                data-testid={`billing-plan-${tier.key}`}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.stack(4),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.position('relative'),
                  cm.overflow('hidden'),
                  isCurrent
                    ? cm.cn(
                        cm.gradientDirection('br'),
                        cm.gradientFrom('primary'),
                        cm.gradientTo('primary-container'),
                        cm.textColor('on-primary'),
                      )
                    : cm.bgColor('surface-container-lowest'),
                )}
              >
                {isCurrent && (
                  <span
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.roundedFull,
                      cm.position('absolute'),
                      cm.offset('top', 4),
                      cm.offset('right', 4),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.bgColor('surface', 20),
                      cm.backdropBlur('md'),
                      cm.textColor('on-primary'),
                    )}
                  >
                    {t('nav.current', {}, { defaultValue: 'Current' })}
                  </span>
                )}
                <h3
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.fontFamily('display'),
                  )}
                >
                  {tier.name}
                </h3>
                <p className={cm.flex({ align: 'baseline', gap: 'xs' })}>
                  <span
                    className={cm.cn(
                      cm.textSize('4xl'),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                      cm.letterSpacing('tighter'),
                      cm.fontFamily('display'),
                    )}
                  >
                    {monthly?.price ?? '—'}
                  </span>
                </p>
                {yearly ? (
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      isCurrent ? cm.opacity(80) : cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(
                      'billing.orYearly',
                      { price: yearly.price },
                      { defaultValue: 'or {{price}}' },
                    )}
                  </p>
                ) : null}
                {features.length > 0 ? (
                  <ul className={cm.stack(2)}>
                    {features.map((perk) => (
                      <li
                        key={perk}
                        className={cm.cn(cm.flex({ align: 'start', gap: 'xs' }), cm.textSize('sm'))}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.sp('mt', 0.5))}
                          aria-hidden="true"
                        >
                          check_circle
                        </span>
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {isCurrent && !isFree ? (
                  <ConfirmButton
                    label={t('nav.cancelSubscription', {}, { defaultValue: 'Cancel subscription' })}
                    confirmLabel={t(
                      'billing.confirmCancel',
                      {},
                      { defaultValue: 'Cancel your subscription?' },
                    )}
                    disarmSeconds={6}
                    disabled={busy}
                    data-testid={`billing-cancel-${tier.key}`}
                    onConfirm={handleCancel}
                    className={cm.cn(cm.sp('mt', 2), cm.w('full'))}
                  />
                ) : isCurrent ? (
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.sp('py', 3),
                      cm.textCenter,
                      cm.opacity(80),
                    )}
                  >
                    {t('billing.freePlanCopy', {}, { defaultValue: 'You are on the free plan.' })}
                  </p>
                ) : (
                  <button
                    onClick={() => handleSwitch(monthly?.stripePriceId ?? undefined)}
                    disabled={busy || !monthly?.stripePriceId}
                    type="button"
                    data-testid={`billing-switch-${tier.key}`}
                    className={cm.cn(
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                      cm.roundedFull,
                      cm.sp('mt', 2),
                      cm.transition('colors'),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.when({ on: 'hover' }).bgColor('primary', 90),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                  >
                    {monthly?.stripePriceId
                      ? t('billing.choose', {}, { defaultValue: 'Switch to this plan' })
                      : t(
                          'billing.notConfigured',
                          {},
                          { defaultValue: 'Stripe price not configured' },
                        )}
                  </button>
                )}
              </article>
            )
          })}
        </section>
      )}
    </div>
  )
}
