import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { fmtUsd } from '../lib/unwrap.js'

interface ApiTierPrice {
  period: 'month' | 'year'
  price: string
  stripePriceId: string | null
}

interface ApiTier {
  key: string
  name: string
  prices: ApiTierPrice[]
  limits: {
    maxAlerts: number
    maxProducts: number
    maxSources: number
    advancedFeatures: boolean
    canExport: boolean
    retentionDays: number
  }
}

interface ApiBillingStatus {
  planKey: string
  category: 'free' | 'pro' | 'team'
  name: string
  limits?: ApiTier['limits']
  isFree: boolean
}

const featuresFor = (tier: ApiTier): string[] => {
  const l = tier.limits
  const lines: string[] = []
  if (tier.key === 'free')
    lines.push(`${l.maxProducts} watched products`, `${l.retentionDays}-day price history`)
  else if (tier.key === 'pro')
    lines.push(`${l.maxProducts} watched products`, `${l.retentionDays}-day price history`)
  else lines.push('Unlimited watched products', 'Unlimited price history')
  if (l.canExport) lines.push('CSV export')
  if (l.advancedFeatures) lines.push('Email + push + SMS alerts', 'Custom retailer filters')
  else lines.push('Email alerts only')
  if (tier.key === 'team') lines.push('5 seats, shared watchlists', 'API access')
  return lines
}

export function Billing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [tiers, setTiers] = useState<ApiTier[]>([])
  const [status, setStatus] = useState<ApiBillingStatus | null>(null)
  const [pendingKey, setPendingKey] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const [tRes, sRes] = await Promise.all([
          http.get('/api/billing/tiers'),
          http.get('/api/billing/status'),
        ])
        if (cancelled) return
        const tList = (tRes as { data?: { data?: ApiTier[] } | ApiTier[] }).data
        const list = Array.isArray(tList)
          ? tList
          : Array.isArray((tList as { data?: ApiTier[] })?.data)
            ? (tList as { data: ApiTier[] }).data
            : []
        setTiers(list)
        const sw = (sRes as { data?: ApiBillingStatus }).data ?? null
        setStatus(sw)
      } catch (_error) {
        // non-fatal: billing page gracefully renders without tier data
      }
    })()
    return () => {
      cancelled = true
    }
  }, [http])

  const checkout = async (priceId: string | null, planKey: string) => {
    if (!priceId) {
      setErrorMsg(
        t(
          'billing.error.noPriceId',
          {},
          { defaultValue: 'Configure STRIPE_PRICE_COMPARISON_* env vars to enable checkout.' },
        ),
      )
      return
    }
    setPendingKey(planKey)
    setErrorMsg(null)
    try {
      const res = await http.post('/api/billing/checkout', { priceId })
      const body = (res as { data?: { checkoutUrl?: string; updated?: boolean } }).data ?? {}
      if (body.checkoutUrl) {
        void track({ name: 'billing.checkout_started', properties: { plan: planKey } })
        window.location.href = body.checkoutUrl
        return
      }
      if (body.updated) {
        const sRes = await http.get('/api/billing/status')
        setStatus((sRes as { data?: ApiBillingStatus }).data ?? null)
      }
    } catch (e) {
      const msg = (e as { message?: string })?.message
      setErrorMsg(msg ?? t('billing.error.failed', {}, { defaultValue: 'Could not change plan.' }))
    } finally {
      setPendingKey(null)
    }
  }

  const cancel = async () => {
    setPendingKey('cancel')
    setErrorMsg(null)
    try {
      await http.post('/api/billing/cancel', {})
      const sRes = await http.get('/api/billing/status')
      setStatus((sRes as { data?: ApiBillingStatus }).data ?? null)
    } catch (e) {
      const msg = (e as { message?: string })?.message
      setErrorMsg(msg ?? t('billing.error.cancelFailed', {}, { defaultValue: 'Could not cancel.' }))
    } finally {
      setPendingKey(null)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.spaceBetween(8, 'vertical'),
        cm.maxW('5xl'),
      )}
      data-test="billing-page"
    >
      <nav>
        <Link
          to="/settings"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('primary'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_back
          </span>
          {t('billing.backToSettings', {}, { defaultValue: 'Back to settings' })}
        </Link>
      </nav>

      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('nav.subscription', {}, { defaultValue: 'Subscription' })}
        </p>
        <h1
          className={cm.cn(
            cm.sp('mt', 1),
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {status
            ? t(
                'billing.currentPlanLabel',
                { name: status.name },
                { defaultValue: 'You are on {{name}}' },
              )
            : t('billing.heading', { appName: APP_NAME }, { defaultValue: '{{appName}} Pro plan' })}
        </h1>
      </header>

      {errorMsg && (
        <div
          data-test="billing-error"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('xl'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
          )}
        >
          {errorMsg}
        </div>
      )}

      <section
        data-test="billing-plans"
        className={cm.cn(
          cm.grid({ gap: 'md' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
        )}
      >
        {tiers.map((tier) => {
          const isActive = status?.category === tier.key
          const monthly = tier.prices.find((p) => p.period === 'month') ?? tier.prices[0]
          const features = featuresFor(tier)
          const cents =
            monthly && monthly.price.startsWith('$')
              ? Math.round(parseFloat(monthly.price.replace(/[^\d.]/g, '')) * 100)
              : 0
          return (
            <article
              key={tier.key}
              data-test={`billing-plan-${tier.key}`}
              className={cm.cn(
                cm.sp('p', 6),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.shadow('sm'),
                cm.transition('all'),
                tier.key === 'pro'
                  ? cm.cn(
                      cm.gradientDirection('br'),
                      cm.gradientFrom('primary-container', 40),
                      cm.gradientTo('secondary-container', 40),
                      cm.borderColor('primary', undefined, 40),
                    )
                  : cm.cn(
                      cm.bgColor('surface-container-lowest'),
                      cm.borderColor('outline-variant', undefined, 30),
                    ),
                isActive
                  ? cm.cn(cm.ring(2), cm.ringColor('primary'))
                  : cm.cn(
                      cm.when({ on: 'hover' }).translateY(-0.5),
                      cm.when({ on: 'hover' }).shadow('md'),
                    ),
              )}
            >
              <header
                className={cm.cn(cm.flex({ align: 'baseline', justify: 'between', gap: 'sm' }))}
              >
                <p
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t(`billing.plan.${tier.key}.label`, {}, { defaultValue: tier.name })}
                </p>
                {tier.key === 'pro' && (
                  <span
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                    )}
                  >
                    {t('billing.popular', {}, { defaultValue: 'Most popular' })}
                  </span>
                )}
              </header>
              <p className={cm.cn(cm.flex({ align: 'baseline', gap: 'xs' }), cm.sp('mt', 4))}>
                <span
                  className={cm.cn(
                    cm.textSize('4xl'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                    cm.letterSpacing('tighter'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {cents === 0 ? t('nav.free', {}, { defaultValue: 'Free' }) : fmtUsd(cents)}
                </span>
                {cents > 0 && (
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    /mo
                  </span>
                )}
              </p>
              <ul className={cm.cn(cm.sp('mt', 5), cm.spaceBetween(2, 'vertical'))}>
                {features.map((f, i) => (
                  <li
                    key={f}
                    className={cm.cn(
                      cm.flex({ align: 'start', gap: 'xs' }),
                      cm.textSize('sm'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('base'),
                        cm.textColor('secondary'),
                        cm.sp('mt', 0.5),
                      )}
                    >
                      check_circle
                    </span>
                    {t(`billing.plan.${tier.key}.feature.${i}`, {}, { defaultValue: f })}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                data-test={`billing-cta-${tier.key}`}
                disabled={
                  isActive ||
                  pendingKey === tier.key ||
                  (tier.key !== 'free' && !monthly?.stripePriceId)
                }
                onClick={() => {
                  if (tier.key === 'free') {
                    void cancel()
                  } else {
                    void checkout(monthly?.stripePriceId ?? null, tier.key)
                  }
                }}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                  cm.sp('mt', 6),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.w('full'),
                  cm.cornerRadius('full'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.transition('all'),
                  isActive
                    ? cm.cn(
                        cm.bgColor('secondary', 20),
                        cm.textColor('secondary'),
                        cm.cursor('default'),
                      )
                    : cm.cn(
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.when({ on: 'hover' }).opacity(95),
                        cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
                        cm.shadow('md'),
                        cm.shadowColor('primary', 20),
                        cm.when({ on: 'disabled' }).opacity(50),
                      ),
                )}
              >
                {isActive
                  ? t('billing.currentPlan', {}, { defaultValue: 'Current plan' })
                  : pendingKey === tier.key
                    ? t('billing.checkingOut', {}, { defaultValue: 'Connecting…' })
                    : tier.key === 'free'
                      ? t('billing.cancel', {}, { defaultValue: 'Switch to Free' })
                      : t(
                          `billing.plan.${tier.key}.cta`,
                          { name: tier.name },
                          { defaultValue: `Switch to ${tier.name}` },
                        )}
              </button>
            </article>
          )
        })}
      </section>

      {status && status.category !== 'free' && (
        <section
          data-test="billing-cancel"
          className={cm.cn(
            cm.sp('p', 6),
            cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.shadow('sm'),
          )}
        >
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('billing.cancelEyebrow', {}, { defaultValue: 'Subscription' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.fontWeight('extrabold'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'billing.cancelDescription',
                {},
                { defaultValue: 'Cancel anytime — keep Pro until the period ends.' },
              )}
            </p>
          </div>
          <button
            type="button"
            data-test="billing-cancel-button"
            disabled={pendingKey === 'cancel'}
            onClick={() => void cancel()}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 40),
              cm.textColor('error'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.when({ on: 'hover' }).bgColor('error', 10),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            {pendingKey === 'cancel'
              ? t('common.cancellingEllipsis', {}, { defaultValue: 'Cancelling…' })
              : t('nav.cancelSubscription', {}, { defaultValue: 'Cancel subscription' })}
          </button>
        </section>
      )}
    </div>
  )
}
