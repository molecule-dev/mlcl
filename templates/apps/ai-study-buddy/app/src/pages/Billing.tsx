import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PageBody, PageHeader } from '../components/PageHeader.js'

interface TierPrice {
  period: 'month' | 'year'
  price: string
  stripePriceId: string | null
  savings?: string
}

interface Tier {
  key: string
  name: string
  prices: TierPrice[]
  limits?: Record<string, unknown>
  perSeat?: boolean
}

interface PlanSummary {
  plan: {
    key: string
    label: string
    price: string
    expires_at: string | null
    auto_renews: boolean
  }
  history: Array<{
    id: string
    date: string
    description: string
    amount: string
    status: string
  }>
}

interface PlanFeature {
  key: string
  defaultValue: string
}

const FEATURES_BY_KEY: Record<string, PlanFeature[]> = {
  free: [
    { key: 'billing.features.free.topics', defaultValue: 'Up to 5 topics' },
    { key: 'billing.features.free.quizzes', defaultValue: 'Up to 5 quizzes' },
    { key: 'billing.features.free.history', defaultValue: '90-day study history' },
    { key: 'billing.features.free.tutor', defaultValue: 'AI tutor (basic)' },
  ],
  pro: [
    { key: 'billing.features.pro.topics', defaultValue: 'Up to 500 topics' },
    { key: 'billing.features.pro.quizzes', defaultValue: 'Up to 500 quizzes' },
    { key: 'billing.features.pro.history', defaultValue: 'Full study history (1 year)' },
    { key: 'billing.features.pro.tutor', defaultValue: 'Advanced AI tutor' },
    { key: 'billing.features.pro.export', defaultValue: 'Export decks & notes' },
  ],
  team: [
    { key: 'billing.features.team.unlimited', defaultValue: 'Unlimited topics & quizzes' },
    { key: 'billing.features.team.collaboration', defaultValue: 'Team collaboration' },
    { key: 'billing.features.team.priority', defaultValue: 'Priority AI processing' },
    { key: 'billing.features.team.admin', defaultValue: 'Admin dashboard' },
    { key: 'billing.features.team.sso', defaultValue: 'SSO & dedicated support' },
  ],
}

const formatDate = (iso: string): string => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

/**
 * Pull display strings out of the API's price string (e.g. `'$15/mo'` or
 * `'$0'`). Splits on `/` so the cadence renders separately from the
 * dollar amount. `freeLabel` is the translated fallback shown when the
 * tier has no price string at all.
 */
const formatPrice = (
  price: TierPrice | undefined,
  freeLabel: string,
): { price: string; cadence: string } => {
  if (!price?.price) return { price: freeLabel, cadence: '' }
  const [amount, period] = price.price.split('/')
  return { price: amount, cadence: period ? `/ ${period}` : '' }
}

export function Billing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [summary, setSummary] = useState<PlanSummary | null>(null)
  const [tiers, setTiers] = useState<Tier[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const refresh = () => {
    Promise.all([
      http.get<PlanSummary>('/api/billing/summary'),
      http.get<{ data: Tier[] }>('/api/billing/tiers'),
    ])
      .then(([summaryRes, tiersRes]) => {
        setSummary(summaryRes.data ?? null)
        setTiers(tiersRes.data?.data ?? [])
        setError(null)
      })
      .catch((e: unknown) => {
        setError(
          e instanceof Error
            ? e.message
            : t('billing.error', {}, { defaultValue: 'Could not load billing info.' }),
        )
      })
  }

  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http])

  const handlePlan = async (priceId: string | undefined) => {
    if (!priceId) return
    setBusy(true)
    try {
      const res = await http.post<{ checkoutUrl?: string; updated?: boolean }>(
        '/api/billing/checkout',
        { priceId },
      )
      if (res.data?.checkoutUrl) {
        window.location.assign(res.data.checkoutUrl)
        return
      }
      refresh()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('nav.couldNotStartCheckout', {}, { defaultValue: 'Could not start checkout.' }),
      )
    } finally {
      setBusy(false)
    }
  }

  const currentKey = summary?.plan?.key ?? 'free'

  return (
    <div
      data-mol-id="page-billing"
      className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.bgColor('background'))}
    >
      <PageHeader
        eyebrow={t('settings.account', {}, { defaultValue: 'Account' })}
        title={t('nav.planAndBilling', {}, { defaultValue: 'Plan & billing' })}
        subtitle={t(
          'billing.subtitle',
          {},
          { defaultValue: 'Choose the plan that fits your study cadence.' },
        )}
        actions={
          <Link
            to="/pricing"
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('billing.viewPricing', {}, { defaultValue: 'See full pricing →' })}
          </Link>
        }
      />

      <PageBody>
        {error ? <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{error}</p> : null}

        {summary === null && !error ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('billing.loading', {}, { defaultValue: 'Loading plan info…' })}
          </p>
        ) : (
          <>
            {(tiers ?? []).length > 0 ? (
              <section
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(1),
                  cm.gap(4),
                  cm.when({ from: 'lg' }).gridColumns(3),
                )}
              >
                {(tiers ?? []).map((p, idx) => {
                  const priceObj = p.prices?.[0]
                  const { price, cadence } = formatPrice(
                    priceObj,
                    t('billing.freeLabel', {}, { defaultValue: 'Free' }),
                  )
                  const isCurrent = p.key === currentKey
                  const isFeatured = !isCurrent && idx === (tiers ?? []).length - 1
                  const features = FEATURES_BY_KEY[p.key] ?? []
                  return (
                    <article
                      key={p.key}
                      className={cm.cn(
                        cm.sp('p', 6),
                        cm.flex({ direction: 'col', gap: 'md' }),
                        cm.cornerRadius('3xl'),
                        cm.borderWidth(2),
                        cm.transition('all'),
                        isFeatured
                          ? cm.cn(
                              cm.borderColor('primary'),
                              cm.gradientDirection('br'),
                              cm.gradientFrom('primary'),
                              cm.gradientTo('primary-container'),
                              cm.textColor('white'),
                              cm.shadow('2xl'),
                            )
                          : isCurrent
                            ? cm.cn(
                                cm.borderColor('primary'),
                                cm.bgColor('surface-container-lowest'),
                                'shadow-ambient',
                              )
                            : cm.cn(
                                cm.borderColor('outline-variant', undefined, 20),
                                cm.bgColor('surface-container-lowest'),
                              ),
                      )}
                    >
                      <div className={cm.cn(cm.flex({ justify: 'between', align: 'center' }))}>
                        <h3
                          className={cm.cn(
                            cm.textSize('lg'),
                            cm.fontWeight('bold'),
                            isFeatured ? cm.textColor('white') : cm.textColor('on-surface'),
                          )}
                        >
                          {p.name}
                        </h3>
                        {isCurrent ? (
                          <span
                            className={cm.cn(
                              cm.sp('px', 3),
                              cm.sp('py', 1),
                              cm.textSize('xs'),
                              cm.fontWeight('bold'),
                              cm.cornerRadius('full'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('wider'),
                              cm.bgColor('primary'),
                              cm.textColor('on-primary'),
                            )}
                          >
                            {t('nav.current', {}, { defaultValue: 'Current' })}
                          </span>
                        ) : isFeatured ? (
                          <span
                            className={cm.cn(
                              cm.sp('px', 3),
                              cm.sp('py', 1),
                              cm.textSize('xs'),
                              cm.fontWeight('bold'),
                              cm.cornerRadius('full'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('wider'),
                              cm.bgColor('surface', 25),
                              cm.textColor('white'),
                            )}
                          >
                            {t('billing.popular', {}, { defaultValue: 'Most loved' })}
                          </span>
                        ) : null}
                      </div>
                      <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'xs' }))}>
                        <span
                          className={cm.cn(
                            cm.textSize('4xl'),
                            cm.fontWeight('extrabold'),
                            cm.letterSpacing('tighter'),
                            cm.tabularNumbers,
                            isFeatured ? cm.textColor('white') : cm.textColor('on-surface'),
                          )}
                        >
                          {price}
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('sm'),
                            'serif-text',
                            cm.italic,
                            isFeatured
                              ? cm.textColor('primary-fixed', 80)
                              : cm.textColor('on-surface-variant'),
                          )}
                        >
                          {cadence}
                        </span>
                      </div>
                      <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.flex1)}>
                        {features.map((f) => (
                          <li
                            key={f.key}
                            className={cm.cn(
                              cm.flex({ align: 'start', gap: 'xs' }),
                              cm.textSize('sm'),
                            )}
                          >
                            <span
                              className={cm.cn(
                                cm.iconGlyphFont,
                                cm.textSize('base'),
                                cm.sp('mt', 0.5),
                                isFeatured
                                  ? cm.textColor('primary-fixed')
                                  : cm.textColor('primary'),
                              )}
                              aria-hidden="true"
                            >
                              check
                            </span>
                            <span
                              className={
                                isFeatured ? cm.textColor('white', 95) : cm.textColor('on-surface')
                              }
                            >
                              {t(f.key, {}, { defaultValue: f.defaultValue })}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        data-mol-id={`pricing-cta-${p.key}`}
                        disabled={isCurrent || busy || !priceObj?.stripePriceId}
                        onClick={() => handlePlan(priceObj?.stripePriceId ?? undefined)}
                        className={cm.cn(
                          cm.sp('py', 3),
                          cm.fontWeight('bold'),
                          cm.textSize('sm'),
                          cm.cornerRadius('xl'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                          cm.transition('opacity'),
                          isFeatured
                            ? cm.cn(
                                cm.bgColor('surface'),
                                cm.textColor('primary'),
                                cm.when({ on: 'hover' }).opacity(90),
                              )
                            : isCurrent
                              ? cm.cn(
                                  cm.bgColor('surface-container-high'),
                                  cm.textColor('on-surface-variant'),
                                  cm.cursor('not-allowed'),
                                )
                              : cm.cn(
                                  cm.bgColor('primary'),
                                  cm.textColor('on-primary'),
                                  cm.when({ on: 'hover' }).opacity(90),
                                ),
                          cm.when({ on: 'disabled' }).opacity(50),
                        )}
                      >
                        {isCurrent
                          ? t('nav.currentPlan', {}, { defaultValue: 'Current plan' })
                          : t('billing.cta.upgrade', {}, { defaultValue: 'Choose plan' })}
                      </button>
                    </article>
                  )
                })}
              </section>
            ) : null}

            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.cornerRadius('3xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 15),
              )}
            >
              <h3
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                  cm.sp('mb', 4),
                )}
              >
                {t('billing.history', {}, { defaultValue: 'Billing history' })}
              </h3>
              {(summary?.history ?? []).length === 0 ? (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    'serif-text',
                    cm.italic,
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('billing.history.empty', {}, { defaultValue: 'No payments yet.' })}
                </p>
              ) : (
                <table className={cm.w('full')}>
                  <thead>
                    <tr
                      className={cm.cn(
                        cm.textAlign('left'),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant', 70),
                      )}
                    >
                      <th className={cm.sp('pb', 3)}>
                        {t('form.date', {}, { defaultValue: 'Date' })}
                      </th>
                      <th className={cm.sp('pb', 3)}>
                        {t('form.description', {}, { defaultValue: 'Description' })}
                      </th>
                      <th className={cm.cn(cm.sp('pb', 3), cm.textAlign('right'))}>
                        {t('form.amount', {}, { defaultValue: 'Amount' })}
                      </th>
                      <th className={cm.cn(cm.sp('pb', 3), cm.textAlign('right'))}>
                        {t('nav.status', {}, { defaultValue: 'Status' })}
                      </th>
                    </tr>
                  </thead>
                  <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 15))}>
                    {(summary?.history ?? []).map((row) => (
                      <tr key={row.id}>
                        <td
                          className={cm.cn(
                            cm.sp('py', 3),
                            cm.textSize('sm'),
                            cm.textColor('on-surface'),
                          )}
                        >
                          {formatDate(row.date)}
                        </td>
                        <td
                          className={cm.cn(
                            cm.sp('py', 3),
                            cm.textSize('sm'),
                            cm.textColor('on-surface'),
                          )}
                        >
                          {row.description}
                        </td>
                        <td
                          className={cm.cn(
                            cm.sp('py', 3),
                            cm.textSize('sm'),
                            cm.tabularNumbers,
                            cm.textColor('on-surface'),
                            cm.textAlign('right'),
                          )}
                        >
                          {row.amount}
                        </td>
                        <td className={cm.cn(cm.sp('py', 3), cm.textAlign('right'))}>
                          <span
                            className={cm.cn(
                              cm.display('inline-block'),
                              cm.sp('px', 2),
                              cm.sp('py', 0.5),
                              cm.textSize('xs'),
                              cm.fontWeight('bold'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('wider'),
                              cm.cornerRadius('full'),
                              cm.bgColor('success-light', 60),
                              cm.textColor('success'),
                            )}
                          >
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>
          </>
        )}
      </PageBody>
    </div>
  )
}
