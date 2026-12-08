import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapSingle } from '../lib/unwrap.js'

interface Invoice {
  id: string
  date: string
  amount_cents: number
  status: string
}

interface PaymentMethod {
  brand?: string | null
  last4?: string | null
  expires?: string | null
}

interface BillingData {
  plan_name?: string | null
  monthly_cents?: number | null
  requests_used?: number | null
  requests_quota?: number | null
  payment_method?: PaymentMethod | null
  invoices?: Invoice[]
}

interface PricingTier {
  key: string
  name: string
  prices: Array<{ period: 'month' | 'year'; price: string; stripePriceId: string | null }>
}

function fmtCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`
}

export function Billing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [data, setData] = useState<BillingData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showUpdateCard, setShowUpdateCard] = useState(false)
  const [tiers, setTiers] = useState<PricingTier[]>([])
  const [tiersReady, setTiersReady] = useState(false)

  const [showPlanPicker, setShowPlanPicker] = useState(false)
  const [checkoutBusy, setCheckoutBusy] = useState<string | null>(null)
  const [checkoutError, setCheckoutError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    http
      .get('/api/billing')
      .then((res) => {
        if (!cancelled) setData(unwrapSingle<BillingData>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('billing.loadError', {}, { defaultValue: 'Failed to load billing.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  useEffect(() => {
    setTiersReady(false)

    let cancelled = false
    http
      .get<{ data: PricingTier[] }>('/api/billing/tiers')
      .then((res) => {
        if (cancelled) return
        const payload = res?.data as { data?: PricingTier[] } | undefined
        const list = Array.isArray(payload?.data) ? payload.data : []
        setTiers(list.filter((t) => t.key !== 'free'))
        setTiersReady(true)
      })
      .catch(() => {
        if (!cancelled) {
          setTiers([])
          setTiersReady(true)
        }
      })
    return () => {
      cancelled = true
    }
  }, [http])

  function handleChangePlan(priceId: string) {
    setCheckoutBusy(priceId)
    setCheckoutError(null)
    http
      .post<{ checkoutUrl?: string; updated?: boolean }>('/api/billing/checkout', { priceId })
      .then((res) => {
        const payload = res?.data as { checkoutUrl?: string; updated?: boolean } | undefined
        if (payload?.checkoutUrl && typeof window !== 'undefined') {
          track({ name: 'billing.checkout_started', properties: { price_id: priceId } })
          window.location.assign(payload.checkoutUrl)
          return
        }
        if (payload?.updated) {
          setShowPlanPicker(false)
          track({ name: 'billing.plan_updated', properties: { price_id: priceId } })
          // Re-read billing summary so plan_name reflects the upgrade.
          http
            .get('/api/billing')
            .then((r) => setData(unwrapSingle<BillingData>(r)))
            .catch(() => {
              /* ignore */
            })
        } else {
          setCheckoutError(
            t(
              'billing.checkoutError',
              {},
              { defaultValue: 'Could not start checkout. Try again.' },
            ),
          )
        }
      })
      .catch(() => {
        setCheckoutError(
          t('billing.checkoutError', {}, { defaultValue: 'Could not start checkout. Try again.' }),
        )
      })
      .finally(() => setCheckoutBusy(null))
  }

  if (loading) {
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }

  if (error) {
    return <div className={cm.cn(cm.sp('p', 8), cm.textColor('error'))}>{error}</div>
  }

  const billing: BillingData = data ?? {}
  const planName = billing.plan_name ?? t('nav.free', {}, { defaultValue: 'Free' })
  const monthlyCents = billing.monthly_cents ?? 0
  const requestsUsed = billing.requests_used ?? 0
  const requestsQuota = billing.requests_quota ?? 0
  const usagePct =
    requestsQuota > 0 ? Math.min(100, Math.round((requestsUsed / requestsQuota) * 100)) : 0
  const invoices = billing.invoices ?? []
  const paymentMethod = billing.payment_method ?? null

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('5xl'), cm.mxAuto, cm.stack(8))}>
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('emerald-400'),
            cm.fontFamily('mono'),
            cm.sp('mb', 2),
          )}
        >
          {t('billing.eyebrow', {}, { defaultValue: 'BILLING' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('billing.heading', {}, { defaultValue: 'Plan and invoices' })}
        </h1>
      </header>

      <section
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
        )}
      >
        <div
          className={cm.cn(
            cm.sp('p', 6),
            cm.when({ from: 'lg' }).columnSpan(2),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.fontFamily('mono'),
            )}
          >
            {t('billing.currentPlan', {}, { defaultValue: 'CURRENT_PLAN' })}
          </p>
          <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'md' }), cm.sp('mt', 2))}>
            <span
              className={cm.cn(
                cm.textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
              )}
            >
              {planName}
            </span>
            {monthlyCents > 0 ? (
              <span
                className={cm.cn(
                  cm.textSize('base'),
                  cm.textColor('on-surface-variant'),
                  cm.fontFamily('mono'),
                )}
              >
                {t(
                  'billing.perMonth',
                  { price: fmtCents(monthlyCents) },
                  { defaultValue: '{{price}}/mo' },
                )}
              </span>
            ) : null}
          </div>

          <div
            className={cm.cn(cm.sp('mt', 4), cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}
          >
            <button
              type="button"
              onClick={() => setShowPlanPicker((v) => !v)}
              aria-expanded={showPlanPicker}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.cornerRadius('full'),
                cm.bgColor('emerald-500'),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).bgColor('emerald-400'),
                cm.transition('colors'),
              )}
            >
              {showPlanPicker
                ? t('common.cancel', {}, { defaultValue: 'Cancel' })
                : t('billing.changePlanCta', {}, { defaultValue: 'Change plan' })}
            </button>
            {checkoutError ? (
              <span className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>
                {checkoutError}
              </span>
            ) : null}
          </div>

          {showPlanPicker ? (
            <div
              className={cm.cn(
                cm.sp('mt', 4),
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
              )}
              data-testid="plan-picker"
            >
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontFamily('mono'),
                  cm.sp('mb', 3),
                )}
              >
                {t('billing.pickPlanLabel', {}, { defaultValue: 'PICK_A_PLAN' })}
              </p>
              <ul className={cm.spaceBetween(2, 'vertical')}>
                {tiers.map((tier) => (
                  <li
                    key={tier.key}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' }),
                    )}
                  >
                    <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                      {tier.name}
                    </span>
                    <div className={cm.cn(cm.flex({ gap: 'sm', wrap: 'wrap' }))}>
                      {tier.prices.map((p) => (
                        <button
                          key={`${tier.key}-${p.period}`}
                          type="button"
                          disabled={!p.stripePriceId || checkoutBusy === p.stripePriceId}
                          onClick={() => p.stripePriceId && handleChangePlan(p.stripePriceId)}
                          className={cm.cn(
                            cm.sp('px', 3),
                            cm.sp('py', 2),
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                            cm.cornerRadius('md'),
                            cm.borderWidth(),
                            cm.borderColor('emerald-500'),
                            cm.textColor('emerald-300'),
                            cm.when({ on: 'hover' }).bgColor('emerald-500', 10),
                            cm.when({ on: 'disabled' }).opacity(50),
                          )}
                        >
                          {checkoutBusy === p.stripePriceId
                            ? t('billing.checkingOutCta', {}, { defaultValue: 'Redirecting…' })
                            : t(
                                'billing.upgradeToCta',
                                { name: tier.name, period: p.period, price: p.price },
                                { defaultValue: '{{name}} · {{price}}' },
                              )}
                        </button>
                      ))}
                    </div>
                  </li>
                ))}
                {tiersReady && tiers.length === 0 ? (
                  <li className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'billing.noTiers',
                      {},
                      { defaultValue: 'No upgrade plans available right now.' },
                    )}
                  </li>
                ) : null}
              </ul>
            </div>
          ) : null}

          <div className={cm.cn(cm.sp('mt', 6))}>
            <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.fontFamily('mono'),
                )}
              >
                {t('billing.usageLabel', {}, { defaultValue: 'REQUESTS_THIS_PERIOD' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.tabularNumbers,
                  cm.fontFamily('mono'),
                )}
              >
                {t('billing.usagePct', { pct: usagePct }, { defaultValue: '{{pct}}% of quota' })}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.sp('mt', 2),
                cm.h(2),
                cm.w('full'),
                cm.bgColor('surface-container'),
                cm.cornerRadius('full'),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(cm.h('full'), cm.bgColor('emerald-500'), cm.transition('all'))}
                style={{ width: `${usagePct}%` }}
                aria-hidden="true"
              />
            </div>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 2),
                cm.fontFamily('mono'),
                cm.tabularNumbers,
              )}
            >
              {requestsUsed.toLocaleString()} / {requestsQuota.toLocaleString()}
            </p>
          </div>
        </div>

        <div
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
          )}
        >
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.fontFamily('mono'),
            )}
          >
            {t('billing.paymentMethodLabel', {}, { defaultValue: 'PAYMENT_METHOD' })}
          </p>
          {paymentMethod && paymentMethod.last4 ? (
            <>
              <p className={cm.cn(cm.textSize('lg'), cm.sp('mt', 2), cm.fontWeight('extrabold'))}>
                {paymentMethod.brand ?? t('billing.cardFallback', {}, { defaultValue: 'Card' })}{' '}
                •••• {paymentMethod.last4}
              </p>
              {paymentMethod.expires ? (
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mt', 1),
                    cm.fontFamily('mono'),
                  )}
                >
                  {t(
                    'billing.expiresLabel',
                    { exp: paymentMethod.expires },
                    { defaultValue: 'Expires {{exp}}' },
                  )}
                </p>
              ) : null}
            </>
          ) : (
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 2),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('billing.noPaymentMethod', {}, { defaultValue: 'No payment method on file.' })}
            </p>
          )}
          <button
            type="button"
            onClick={() => setShowUpdateCard((v) => !v)}
            aria-expanded={showUpdateCard}
            className={cm.cn(
              cm.sp('mt', 4),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
            )}
          >
            {showUpdateCard
              ? t('common.cancel', {}, { defaultValue: 'Cancel' })
              : paymentMethod?.last4
                ? t('billing.updateCardCta', {}, { defaultValue: 'Update card' })
                : t('billing.addCardCta', {}, { defaultValue: 'Add card' })}
          </button>
          {showUpdateCard ? (
            <div
              className={cm.cn(
                cm.sp('mt', 4),
                cm.sp('p', 4),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
              )}
            >
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'billing.updateCardHelp',
                  {},
                  {
                    defaultValue:
                      'Card updates are processed via Stripe; you will be redirected to a secure checkout.',
                  },
                )}
              </p>
            </div>
          ) : null}
        </div>
      </section>

      <section>
        <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 4))}>
          {t('nav.invoices', {}, { defaultValue: 'Invoices' })}
        </h2>
        <div
          className={cm.cn(
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.overflow('hidden'),
          )}
        >
          {invoices.length === 0 ? (
            <p
              className={cm.cn(
                cm.sp('py', 12),
                cm.sp('px', 6),
                cm.textCenter,
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('billing.invoicesEmpty', {}, { defaultValue: 'No invoices yet.' })}
            </p>
          ) : (
            <table className={cm.cn(cm.w('full'))}>
              <thead
                className={cm.cn(
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant', undefined, 30),
                )}
              >
                <tr>
                  {(
                    [
                      ['invoiceId', 'Invoice ID'],
                      ['date', 'Date'],
                      ['amount', 'Amount'],
                      ['status', 'Status'],
                    ] as const
                  ).map(([h, label]) => (
                    <th
                      key={h}
                      className={cm.cn(
                        cm.textAlign('left'),
                        cm.sp('px', 6),
                        cm.sp('py', 3),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                        cm.fontFamily('mono'),
                      )}
                    >
                      {t(`billing.col.${h}`, {}, { defaultValue: label })}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 20))}>
                {invoices.map((inv) => (
                  <tr
                    key={inv.id}
                    className={cm.cn(
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                    )}
                  >
                    <td
                      className={cm.cn(
                        cm.sp('px', 6),
                        cm.sp('py', 4),
                        cm.textSize('sm'),
                        cm.fontFamily('mono'),
                        cm.textColor('emerald-400'),
                      )}
                    >
                      {inv.id}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 6),
                        cm.sp('py', 4),
                        cm.textSize('sm'),
                        cm.fontFamily('mono'),
                        cm.tabularNumbers,
                      )}
                    >
                      {inv.date}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 6),
                        cm.sp('py', 4),
                        cm.textSize('sm'),
                        cm.fontFamily('mono'),
                        cm.tabularNumbers,
                        cm.fontWeight('bold'),
                      )}
                    >
                      {fmtCents(inv.amount_cents)}
                    </td>
                    <td className={cm.cn(cm.sp('px', 6), cm.sp('py', 4))}>
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('full'),
                          cm.textSize({ px: 9 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.bgColor('emerald-500', 15),
                          cm.textColor('emerald-300'),
                        )}
                      >
                        {inv.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  )
}
