import { useState } from 'react'

import {
  useBillingStatus,
  useCancelSubscription,
  usePricingTiers,
  useStartCheckout,
} from '@molecule/app-billing-react'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { CalciteKpiTile } from '../components/CalciteKpiTile.js'
import { WorkbenchLayout } from '../components/WorkbenchLayout.js'

interface SpreadsheetLimits {
  maxSpreadsheets?: number
  maxSheets?: number
  maxRows?: number
  maxColumns?: number
  retentionDays?: number
  advancedFeatures?: boolean
  canExport?: boolean
}

function fmtNum(v: number | undefined): string {
  if (v === undefined || v === null) return '—'
  if (v >= 1_000_000) return 'Unlimited'
  return v.toLocaleString()
}

function fmtBool(v: boolean | undefined): string {
  return v ? 'Yes' : 'No'
}

export function Billing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tiers = usePricingTiers<SpreadsheetLimits>()
  const status = useBillingStatus<SpreadsheetLimits>()
  const checkout = useStartCheckout()
  const cancel = useCancelSubscription()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function upgrade(priceId: string | null, key: string) {
    setError(null)
    if (!priceId) {
      setError(
        t(
          'billing.error.priceMissing',
          {},
          {
            defaultValue:
              'No Stripe price configured for this tier. Set STRIPE_*_PRICE_ID env vars.',
          },
        ),
      )
      return
    }
    setBusy(key)
    try {
      const res = await checkout.start(priceId)
      if (res?.checkoutUrl) {
        window.location.assign(res.checkoutUrl)
      } else if (res?.updated) {
        await status.execute()
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  async function doCancel() {
    setError(null)
    setBusy('cancel')
    try {
      await cancel.cancel()
      await status.execute()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(null)
    }
  }

  const planList = tiers.data?.data ?? []
  const currentCategory = status.data?.category ?? 'free'
  const limits = status.data?.limits ?? {}

  return (
    <WorkbenchLayout>
      <div
        className={cm.cn(cm.flex({ justify: 'between', align: 'end', wrap: 'wrap', gap: 'md' }))}
      >
        <div>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('settings.billing', {}, { defaultValue: 'Billing' })}
          </h1>
          <p
            className={cm.cn(cm.sp('mt', 1), cm.textSize('lg'), cm.textColor('on-surface-variant'))}
          >
            {t(
              'billing.subhead',
              {},
              { defaultValue: 'Subscription, usage, and Stripe checkout flow.' },
            )}
          </p>
        </div>
        {currentCategory !== 'free' && (
          <button
            type="button"
            onClick={doCancel}
            disabled={busy === 'cancel'}
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 5),
              cm.sp('py', 2.5),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface-variant'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).borderColor('error'),
              cm.when({ on: 'hover' }).textColor('error'),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              cancel
            </span>
            {busy === 'cancel'
              ? t('common.cancellingEllipsis', {}, { defaultValue: 'Cancelling…' })
              : t('nav.cancelSubscription', {}, { defaultValue: 'Cancel subscription' })}
          </button>
        )}
      </div>

      {(error || tiers.error || status.error) && (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('2xl'),
            cm.textSize('sm'),
            cm.bgColor('error-container', 40),
            cm.textColor('error'),
          )}
        >
          {error ?? tiers.error?.message ?? status.error?.message}
        </div>
      )}

      <div className={cm.cn(cm.grid({ cols: 4, gap: 'lg' }))}>
        <CalciteKpiTile
          icon="paid"
          accent="primary"
          label={t('billing.kpi.planLabel', {}, { defaultValue: 'Active plan' })}
          value={status.loading ? '—' : (status.data?.name ?? 'Free')}
          hint={t(
            'billing.kpi.planHint',
            { key: status.data?.planKey ?? 'free' },
            { defaultValue: 'plan: {{key}}' },
          )}
        />
        <CalciteKpiTile
          icon="grid_on"
          accent="info"
          label={t('billing.kpi.workbooksLabel', {}, { defaultValue: 'Workbooks' })}
          value={fmtNum(limits.maxSpreadsheets)}
        />
        <CalciteKpiTile
          icon="table_rows"
          accent="success"
          label={t('billing.kpi.rowsLabel', {}, { defaultValue: 'Rows / sheet' })}
          value={fmtNum(limits.maxRows)}
        />
        <CalciteKpiTile
          icon="schedule"
          accent="warning"
          label={t('nav.history', {}, { defaultValue: 'History' })}
          value={limits.retentionDays ? `${limits.retentionDays}d` : '—'}
        />
      </div>

      {tiers.loading ? (
        <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('nav.loadingPlans', {}, { defaultValue: 'Loading plans…' })}
        </p>
      ) : planList.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('billing.empty', {}, { defaultValue: 'No plans available.' })}
        </p>
      ) : (
        <div className={cm.cn(cm.grid({ cols: 3, gap: 'lg' }))}>
          {planList.map((tier) => {
            const monthly = tier.prices.find((p) => p.period === 'month') ?? tier.prices[0]
            const isCurrent = tier.key === currentCategory
            const ctaBusy = busy === tier.key
            return (
              <article
                key={tier.key}
                data-testid={`plan-${tier.key}`}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.borderWidth(),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(4),
                  cm.overflow('hidden'),
                  isCurrent
                    ? cm.cn(
                        cm.gradientDirection('br'),
                        cm.gradientFrom('primary'),
                        cm.gradientTo('primary-dark'),
                        cm.textColor('on-primary'),
                        cm.borderColor('transparent'),
                        cm.shadow('xl'),
                        cm.shadowColor('primary', 20),
                      )
                    : cm.cn(
                        cm.bgColor('surface-container-lowest'),
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.textColor('on-surface'),
                      ),
                )}
              >
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.25 }),
                    cm.fontWeight('bold'),
                    isCurrent ? cm.textColor('white', 80) : cm.textColor('on-surface-variant'),
                  )}
                >
                  {tier.name}
                </p>
                <p className={cm.cn(cm.flex({ align: 'baseline', gap: 'xs' }))}>
                  <span
                    className={cm.cn(
                      cm.textSize('5xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.tabularNumbers,
                    )}
                  >
                    {monthly?.price ?? '—'}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      isCurrent ? cm.textColor('white', 80) : cm.textColor('on-surface-variant'),
                    )}
                  >
                    {monthly?.period ? ` / ${monthly.period}` : ''}
                  </span>
                </p>
                <ul
                  className={cm.cn(
                    cm.stack(1),
                    cm.textSize('sm'),
                    cm.lineHeight('relaxed'),
                    isCurrent ? cm.textColor('white', 90) : cm.textColor('on-surface-variant'),
                  )}
                >
                  <li>
                    <span className={cm.fontWeight('bold')}>Workbooks:</span>{' '}
                    {fmtNum(tier.limits.maxSpreadsheets)}
                  </li>
                  <li>
                    <span className={cm.fontWeight('bold')}>Rows/sheet:</span>{' '}
                    {fmtNum(tier.limits.maxRows)}
                  </li>
                  <li>
                    <span className={cm.fontWeight('bold')}>Columns/sheet:</span>{' '}
                    {fmtNum(tier.limits.maxColumns)}
                  </li>
                  <li>
                    <span className={cm.fontWeight('bold')}>History retention:</span>{' '}
                    {tier.limits.retentionDays ? `${tier.limits.retentionDays}d` : '—'}
                  </li>
                  <li>
                    <span className={cm.fontWeight('bold')}>CSV export:</span>{' '}
                    {fmtBool(tier.limits.canExport)}
                  </li>
                  <li>
                    <span className={cm.fontWeight('bold')}>Advanced features:</span>{' '}
                    {fmtBool(tier.limits.advancedFeatures)}
                  </li>
                </ul>
                {isCurrent ? (
                  <button
                    type="button"
                    disabled
                    className={cm.cn(
                      cm.sp('mt', 'auto'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.gap(2),
                      cm.sp('px', 5),
                      cm.sp('py', 2.5),
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface'),
                      cm.textColor('primary'),
                      cm.cursor('default'),
                    )}
                  >
                    {t('nav.currentPlan', {}, { defaultValue: 'Current plan' })}
                  </button>
                ) : tier.key === 'free' ? (
                  <button
                    type="button"
                    disabled
                    className={cm.cn(
                      cm.sp('mt', 'auto'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.gap(2),
                      cm.sp('px', 5),
                      cm.sp('py', 2.5),
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.cornerRadius('full'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.textColor('on-surface-variant'),
                      cm.cursor('default'),
                      cm.opacity(70),
                    )}
                  >
                    {t('billing.freePlan', {}, { defaultValue: 'Free plan' })}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => upgrade(monthly?.stripePriceId ?? null, tier.key)}
                    disabled={ctaBusy || !monthly?.stripePriceId}
                    data-testid={`upgrade-${tier.key}`}
                    className={cm.cn(
                      cm.sp('mt', 'auto'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.gap(2),
                      cm.sp('px', 5),
                      cm.sp('py', 2.5),
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.when({ on: 'hover' }).bgColor('primary-dark'),
                      cm.transition('colors'),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                  >
                    {ctaBusy
                      ? t('billing.starting', {}, { defaultValue: 'Starting checkout…' })
                      : t(
                          'billing.upgrade',
                          { name: tier.name },
                          { defaultValue: 'Upgrade to {{name}}' },
                        )}
                  </button>
                )}
              </article>
            )
          })}
        </div>
      )}
    </WorkbenchLayout>
  )
}

export default Billing
