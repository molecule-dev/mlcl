import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'

interface BillingStatus {
  planKey: string
  category: string
  name: string
  limits: Record<string, number | boolean>
  isFree: boolean
}

interface BillingPrice {
  period: 'month' | 'year'
  price: string
  stripePriceId: string | null
}

interface BillingTier {
  key: string
  name: string
  prices: BillingPrice[]
  limits: Record<string, number | boolean>
}

const TIER_TAGLINES: Record<string, string> = {
  free: 'For the page that just needs to be written.',
  pro: 'For drafts that turn into something serious.',
  team: 'For editors, writing rooms, and longform desks.',
}

/**
 * Billing — current plan + tier ladder, all server-driven.
 *
 * `/api/billing/status` resolves the live entitlement; `/api/billing/tiers`
 * supplies the available plans (with real Stripe priceIds resolved from
 * the entitlements registry). Selecting a non-current tier POSTs to
 * `/api/billing/checkout` and follows the returned URL when Stripe
 * supplies one — exactly what a real upgrade flow does.
 */
export function Billing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [status, setStatus] = useState<BillingStatus | null>(null)
  const [tiers, setTiers] = useState<BillingTier[]>([])
  const [cycle, setCycle] = useState<'month' | 'year'>('month')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionMsg, setActionMsg] = useState<string | null>(null)
  const [pendingKey, setPendingKey] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [statusRes, tiersRes] = await Promise.all([
        http.get<BillingStatus>('/billing/status'),
        http.get<{ data: BillingTier[] }>('/billing/tiers'),
      ])
      setStatus(statusRes.data ?? null)
      setTiers(Array.isArray(tiersRes.data?.data) ? tiersRes.data.data : [])
    } catch (error) {
      logError('billing.reload', error)
      setError(t('billing.loadFailed', {}, { defaultValue: 'Could not load billing.' }))
    } finally {
      setLoading(false)
    }
  }, [http, t])

  useEffect(() => {
    void reload()
  }, [reload])

  const currentTier = useMemo(
    () => tiers.find((t) => t.key === status?.category) ?? null,
    [tiers, status],
  )

  const handleSelect = useCallback(
    async (priceId: string | null, key: string) => {
      if (!priceId) {
        setActionMsg(
          t('billing.freeNoOp', {}, { defaultValue: 'Free is the default — nothing to charge.' }),
        )
        return
      }
      setPendingKey(key)
      setActionMsg(null)
      try {
        const res = await http.post<{ checkoutUrl?: string; updated?: boolean }>(
          '/billing/checkout',
          { priceId },
        )
        if (res.data?.checkoutUrl) {
          void track({
            name: 'billing.checkout_started',
            properties: { tier: key, price_id: priceId },
          })
          window.location.href = res.data.checkoutUrl
          return
        }
        if (res.data?.updated) {
          void track({ name: 'billing.plan_updated', properties: { tier: key, price_id: priceId } })
          setActionMsg(t('nav.subscriptionUpdated', {}, { defaultValue: 'Subscription updated.' }))
          await reload()
        } else {
          setActionMsg(
            t('nav.couldNotStartCheckout', {}, { defaultValue: 'Could not start checkout.' }),
          )
        }
      } catch (error) {
        logError('billing.handleSelect', error)
        setActionMsg(
          t('nav.couldNotStartCheckout', {}, { defaultValue: 'Could not start checkout.' }),
        )
      } finally {
        setPendingKey(null)
      }
    },
    [http, reload, t],
  )

  // ConfirmButton owns the arm/confirm step (and its own pending state) —
  // this callback is only the commit path. Errors are swallowed into
  // actionMsg here because ConfirmButton hands error reporting to the caller.
  const commitCancel = useCallback(async () => {
    try {
      await http.post('/billing/cancel', {})
      void track({ name: 'billing.subscription_cancelled' })
      setActionMsg(t('nav.subscriptionCancelled', {}, { defaultValue: 'Subscription cancelled.' }))
      await reload()
    } catch (error) {
      logError('billing.handleCancel', error)
      setActionMsg(t('billing.cancelFailed', {}, { defaultValue: 'Could not cancel.' }))
    }
  }, [http, reload, t])

  if (loading) {
    return (
      <div
        className={cm.cn(
          cm.sp('p', 12),
          cm.textAlign('center'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('billing.loading', {}, { defaultValue: 'Loading billing…' })}
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 10),
        cm.sp('mx', 'auto'),
        cm.w('full'),
        cm.maxW('7xl'),
        cm.spaceBetween(12, 'vertical'),
      )}
    >
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.32 }),
            cm.textColor('on-surface-variant'),
            cm.sp('mb', 2),
          )}
        >
          {t('billing.eyebrow', { appName: APP_NAME }, { defaultValue: '{{appName}} · Billing' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.when({ from: 'md' }).textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
          style={{
            fontFamily:
              'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
          }}
        >
          {t(
            'billing.heading',
            {},
            { defaultValue: 'A pen, a page, and a quiet bill at the end of the month.' },
          )}
        </h1>
        <p
          className={cm.cn(
            cm.sp('mt', 2),
            cm.textSize('base'),
            cm.textColor('on-surface-variant'),
            cm.maxW('xl'),
          )}
        >
          {t(
            'billing.subtitle',
            {},
            {
              defaultValue:
                'Free is enough to get the words down. Pro unlocks focus mode, version history, and the export formats your editor will actually accept.',
            },
          )}
        </p>
      </header>

      {error ? (
        <div
          role="alert"
          className={cm.cn(
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 40),
            cm.bgColor('error', 5),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.textColor('error'),
          )}
        >
          {error}
        </div>
      ) : null}

      {actionMsg ? (
        <div
          role="status"
          data-testid="billing-action-msg"
          className={cm.cn(
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('primary', undefined, 30),
            cm.bgColor('primary', 5),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.textColor('primary'),
          )}
        >
          {actionMsg}
        </div>
      ) : null}

      {status ? (
        <section
          data-testid="billing-current"
          className={cm.cn(
            cm.sp('p', 8),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between', wrap: 'wrap' }),
              cm.gap(4),
            )}
          >
            <div className={cm.flex({ align: 'center', gap: 'sm' })}>
              <span
                className={cm.cn(
                  cm.w(11),
                  cm.h(11),
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.cornerRadius('xl'),
                  cm.bgColor('primary', 10),
                  cm.textColor('primary'),
                )}
              >
                <span
                  className={cm.cn('material-symbols-outlined')}
                  style={{ fontVariationSettings: "'FILL' 1" }}
                  aria-hidden="true"
                >
                  workspace_premium
                </span>
              </span>
              <div>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.32 }),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('nav.currentPlan', {}, { defaultValue: 'Current plan' })}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                  style={{
                    fontFamily:
                      'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
                  }}
                >
                  {status.name}
                </p>
                <p
                  className={cm.cn(
                    cm.sp('mt', 0.5),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {status.isFree
                    ? t(
                        'billing.current.freeNote',
                        {},
                        { defaultValue: 'Upgrade any time — no card on file.' },
                      )
                    : t(
                        'billing.current.activeNote',
                        { plan: status.planKey },
                        { defaultValue: 'Active subscription · {{plan}}' },
                      )}
                </p>
              </div>
            </div>
            <div className={cm.flex({ align: 'center', gap: 'sm' })}>
              <Link
                to="/settings"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('xl'),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                {t('billing.current.manage', {}, { defaultValue: 'Manage profile' })}
              </Link>
              {!status.isFree ? (
                <ConfirmButton
                  label={t('nav.cancelSubscription', {}, { defaultValue: 'Cancel subscription' })}
                  confirmLabel={t(
                    'billing.cancelConfirm',
                    {},
                    { defaultValue: 'Cancel your active subscription?' },
                  )}
                  pendingLabel={t('common.cancellingEllipsis', {}, { defaultValue: 'Cancelling…' })}
                  onConfirm={commitCancel}
                  disarmSeconds={6}
                  color="error"
                  variant="outline"
                  data-testid="billing-cancel"
                />
              ) : null}
            </div>
          </div>
          {currentTier ? (
            <ul
              data-testid="billing-current-limits"
              className={cm.cn(
                cm.sp('mt', 6),
                cm.display('grid'),
                cm.gridColumns(2),
                cm.when({ from: 'md' }).gridColumns(3),
                cm.gap(3),
                cm.textSize({ px: 12 }),
                cm.textColor('on-surface-variant'),
              )}
            >
              {Object.entries(currentTier.limits).map(([key, value]) => (
                <li
                  key={key}
                  className={cm.cn(
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container', 40),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.display('flex'),
                    cm.justifyContent('between'),
                    cm.gap(2),
                  )}
                >
                  <span className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
                    {key}
                  </span>
                  <span className={cm.cn(cm.fontWeight('bold'), cm.tabularNumbers)}>
                    {typeof value === 'boolean'
                      ? value
                        ? '✓'
                        : '—'
                      : value >= 999_999
                        ? '∞'
                        : value.toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      <section>
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'center' }), cm.sp('mb', 8))}>
          <div
            className={cm.cn(
              cm.sp('p', 1),
              cm.display('inline-flex'),
              cm.cornerRadius('full'),
              cm.bgColor('surface-container'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            {(['month', 'year'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCycle(c)}
                data-testid={`billing-cycle-${c}`}
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.cornerRadius('full'),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.transition('colors'),
                  cycle === c
                    ? cm.cn(
                        cm.gradientDirection('br'),
                        cm.gradientFrom('primary'),
                        cm.gradientTo('primary-container'),
                        cm.textColor('white'),
                        cm.shadow('md'),
                      )
                    : cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).textColor('on-surface'),
                      ),
                )}
              >
                {c === 'month'
                  ? t('status.monthly', {}, { defaultValue: 'Monthly' })
                  : t('billing.cycle.yearly', {}, { defaultValue: 'Yearly' })}
              </button>
            ))}
          </div>
        </div>

        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(3),
            cm.gap(6),
          )}
        >
          {tiers.map((tier) => {
            const price = tier.prices.find((p) => p.period === cycle) ?? tier.prices[0] ?? null
            const isCurrent = status?.category === tier.key
            const isHighlight = tier.key === 'pro'
            return (
              <div
                key={tier.key}
                data-testid={`billing-tier-${tier.key}`}
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.position('relative'),
                  cm.overflow('hidden'),
                  cm.cornerRadius('2xl'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  isHighlight
                    ? cm.cn(
                        cm.gradientDirection('br'),
                        cm.gradientFrom('primary'),
                        cm.gradientVia('primary'),
                        cm.gradientTo('primary-container'),
                        cm.textColor('white'),
                        cm.shadow({
                          x: 0,
                          y: 30,
                          blur: 70,
                          spread: -30,
                          color: { rgb: [124, 58, 237], alpha: 0.55 },
                        }),
                      )
                    : cm.cn(
                        cm.bgColor('surface-container-lowest'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 30),
                      ),
                )}
              >
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.zIndex(10),
                    cm.flexFactor(1),
                    cm.display('flex'),
                    cm.flexDirection('col'),
                  )}
                >
                  {isHighlight ? (
                    <span
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.w('fit'),
                        cm.sp('px', 2.5),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('full'),
                        cm.textSize({ px: 9 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.bgColor('surface', 20),
                        cm.textColor('white'),
                        cm.sp('mb', 3),
                      )}
                    >
                      {t('status.mostPopular', {}, { defaultValue: 'Most popular' })}
                    </span>
                  ) : null}
                  <p
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      isHighlight ? cm.textColor('white') : cm.textColor('on-surface'),
                    )}
                    style={{
                      fontFamily:
                        'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
                    }}
                  >
                    {tier.name}
                  </p>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 1),
                      cm.textSize('sm'),
                      isHighlight ? cm.textColor('white', 80) : cm.textColor('on-surface-variant'),
                    )}
                  >
                    {TIER_TAGLINES[tier.key] ?? ''}
                  </p>

                  <div
                    className={cm.cn(
                      cm.sp('mt', 6),
                      cm.display('flex'),
                      cm.alignItems('baseline'),
                      cm.gap(1),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize('5xl'),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('tighter'),
                        cm.tabularNumbers,
                        isHighlight ? cm.textColor('white') : cm.textColor('on-surface'),
                      )}
                      style={{
                        fontFamily:
                          'Charter, Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
                      }}
                    >
                      {price?.price ?? '—'}
                    </span>
                  </div>

                  <ul
                    className={cm.cn(
                      cm.sp('mt', 6),
                      cm.spaceBetween(2.5, 'vertical'),
                      cm.flexFactor(1),
                    )}
                  >
                    {Object.entries(tier.limits).map(([key, value]) => (
                      <li
                        key={key}
                        className={cm.cn(
                          cm.display('flex'),
                          cm.alignItems('start'),
                          cm.gap(2),
                          cm.textSize({ px: 14 }),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textSize({ px: 16 }),
                            cm.sp('mt', 0.5),
                            isHighlight ? cm.textColor('white') : cm.textColor('primary'),
                          )}
                          aria-hidden="true"
                        >
                          {typeof value === 'boolean' && !value ? 'remove' : 'check'}
                        </span>
                        <span
                          className={
                            isHighlight ? cm.textColor('white', 95) : cm.textColor('on-surface')
                          }
                        >
                          {key}:{' '}
                          {typeof value === 'boolean'
                            ? value
                              ? '✓'
                              : '—'
                            : value >= 999_999
                              ? '∞'
                              : value.toLocaleString()}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => void handleSelect(price?.stripePriceId ?? null, tier.key)}
                    disabled={pendingKey === tier.key || isCurrent}
                    data-testid={`billing-select-${tier.key}`}
                    className={cm.cn(
                      cm.sp('mt', 6),
                      cm.sp('py', 3),
                      cm.w('full'),
                      cm.cornerRadius('xl'),
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.transition('opacity'),
                      isCurrent
                        ? cm.cn(
                            cm.bgColor('surface-container-low'),
                            cm.textColor('on-surface-variant'),
                            cm.cursor('default'),
                          )
                        : isHighlight
                          ? cm.cn(
                              cm.bgColor('surface'),
                              cm.textColor('primary'),
                              cm.shadow('md'),
                              cm.when({ on: 'hover' }).opacity(95),
                            )
                          : cm.cn(
                              cm.gradientDirection('br'),
                              cm.gradientFrom('primary'),
                              cm.gradientTo('primary-container'),
                              cm.textColor('white'),
                              cm.shadow('md'),
                              cm.when({ on: 'hover' }).opacity(95),
                            ),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                  >
                    {isCurrent
                      ? t('nav.currentPlan', {}, { defaultValue: 'Current plan' })
                      : pendingKey === tier.key
                        ? t('billing.checkingOut', {}, { defaultValue: 'Opening checkout…' })
                        : tier.key === 'free'
                          ? t('billing.freeCta', {}, { defaultValue: 'Stay on Free' })
                          : t(
                              'billing.upgradeCta',
                              { name: tier.name },
                              { defaultValue: 'Upgrade to {{name}}' },
                            )}
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}

export default Billing
