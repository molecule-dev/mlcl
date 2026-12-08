import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { KpiTile } from '../components/KpiTile.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Invoice {
  id: string
  date: string
  amount_cents: number
  status: 'paid' | 'open' | 'failed'
  url?: string
}

interface UsageItem {
  key: string
  label: string
  value: number
  max: number | null
  hint: string
}

interface BillingPlan {
  name: string
  per_seat_cents: number
  seats: number
  total_cents: number
  next_charge_cents: number
  next_charge_date?: string | null
  card_brand?: string | null
  card_last4?: string | null
  card_exp?: string | null
  seats_max?: number | null
}

function fmtCurrency(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function Billing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [plan, setPlan] = useState<BillingPlan | null>(null)
  const [usage, setUsage] = useState<UsageItem[] | null>(null)
  const [invoices, setInvoices] = useState<Invoice[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [actionMessage, setActionMessage] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [pendingAction, setPendingAction] = useState<'seats' | 'upgrade' | 'card' | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      http.get('/api/billing/plan').catch(() => null),
      http.get('/api/billing/usage').catch(() => null),
      http.get('/api/billing/invoices').catch(() => null),
    ])
      .then(([planRes, usageRes, invoicesRes]) => {
        if (cancelled) return
        setPlan(unwrapSingle<BillingPlan>(planRes))
        setUsage(unwrapList<UsageItem>(usageRes))
        setInvoices(unwrapList<Invoice>(invoicesRes))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('billing.loadError', {}, { defaultValue: 'Could not load billing details.' }))
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  async function manageSeats() {
    setActionError(null)
    setActionMessage(null)
    setPendingAction('seats')
    try {
      const nextSeats = (plan?.seats ?? 1) + 1
      await http.post('/api/billing/seats', { seats: nextSeats })
      setPlan((p) => (p ? { ...p, seats: nextSeats } : p))
      track({ name: 'billing.seats_updated', properties: { seats: nextSeats } })
      setActionMessage(t('billing.seatsAdded', {}, { defaultValue: 'Seat count updated.' }))
    } catch (err) {
      const message = err instanceof Error ? err.message : ''
      setActionError(
        message || t('billing.seatsError', {}, { defaultValue: 'Could not update seats.' }),
      )
    } finally {
      setPendingAction(null)
    }
  }

  async function upgradePlan() {
    setActionError(null)
    setActionMessage(null)
    setPendingAction('upgrade')
    try {
      const result = await http.post<{
        checkoutUrl?: string
        updated?: boolean
        unconfigured?: boolean
      }>('/api/billing/upgrade', { plan: 'team' })
      const data =
        (result as { data?: { checkoutUrl?: string; updated?: boolean; unconfigured?: boolean } })
          .data ?? (result as { checkoutUrl?: string; updated?: boolean; unconfigured?: boolean })
      if (data?.unconfigured) {
        track({ name: 'billing.upgrade_blocked_unconfigured', properties: { plan: 'team' } })
        setActionMessage(
          t(
            'billing.upgradeUnconfigured',
            {},
            {
              defaultValue:
                'Online upgrades are disabled — this deployment has no payment provider configured.',
            },
          ),
        )
        return
      }
      if (data?.checkoutUrl) {
        track({ name: 'billing.upgrade_started', properties: { plan: 'team' } })
        window.location.assign(data.checkoutUrl)
        return
      }
      if (data?.updated) {
        track({ name: 'billing.upgrade_applied', properties: { plan: 'team' } })
        setActionMessage(
          t(
            'billing.upgradeApplied',
            {},
            { defaultValue: 'Upgrade applied to your existing subscription.' },
          ),
        )
        return
      }
      setActionError(
        t('nav.couldNotStartCheckout', {}, { defaultValue: 'Could not start checkout.' }),
      )
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : t('nav.couldNotStartCheckout', {}, { defaultValue: 'Could not start checkout.' }),
      )
    } finally {
      setPendingAction(null)
    }
  }

  async function updateCard() {
    setActionError(null)
    setActionMessage(null)
    setPendingAction('card')
    try {
      await http.post('/api/billing/card-link', {})
      setActionMessage(
        t(
          'billing.cardLinkUnavailable',
          {},
          {
            defaultValue:
              'Card updates are not available — this deployment has no payment provider configured.',
          },
        ),
      )
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : t(
              'billing.cardLinkError',
              {},
              { defaultValue: 'Could not start the update-card flow.' },
            ),
      )
    } finally {
      setPendingAction(null)
    }
  }

  return (
    <div
      data-mol-id="page-billing"
      className={cm.cn(
        cm.sp('py', 8),
        cm.stack(8),
        cm.sp('px', 4),
        cm.when({ from: 'md' }).sp('px', 8),
      )}
    >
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
          {t('billing.eyebrow', {}, { defaultValue: 'Plan & usage' })}
        </p>
        <h1
          className={cm.cn(
            cm.sp('mt', 2),
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('settings.billing', {}, { defaultValue: 'Billing' })}
        </h1>
        <p className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'billing.subheading',
            {},
            { defaultValue: 'Subscription, seats, AI screening usage, and invoices.' },
          )}
        </p>
        {error ? (
          <p className={cm.cn(cm.sp('mt', 2), cm.textSize('sm'), cm.textColor('error'))}>{error}</p>
        ) : null}
        {actionMessage ? (
          <p className={cm.cn(cm.sp('mt', 2), cm.textSize('sm'), cm.textColor('success'))}>
            {actionMessage}
          </p>
        ) : null}
        {actionError ? (
          <p className={cm.cn(cm.sp('mt', 2), cm.textSize('sm'), cm.textColor('error'))}>
            {actionError}
          </p>
        ) : null}
      </header>

      {/* Plan card — gradient hero */}
      <section
        className={cm.cn(
          cm.sp('p', 8),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-container'),
          cm.textColor('on-primary'),
          cm.shadow('md'),
          cm.shadowColor('primary', 20),
        )}
      >
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('bottom', -24),
            cm.h(80),
            cm.w(80),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
          )}
        />
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -16),
            cm.offset('top', -20),
            cm.h(64),
            cm.w(64),
            cm.cornerRadius('full'),
            cm.bgColor('secondary-fixed', 20),
            cm.blur('3xl'),
          )}
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('flex'),
            cm.flexWrap('wrap'),
            cm.alignItems('end'),
            cm.justifyContent('between'),
            cm.gap(6),
          )}
        >
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-primary', 70),
              )}
            >
              {t('nav.currentPlan', {}, { defaultValue: 'Current plan' })}
            </p>
            <p
              className={cm.cn(
                cm.sp('mt', 1),
                cm.textSize('4xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-primary'),
              )}
            >
              {plan?.name ?? t('billing.planLoading', {}, { defaultValue: 'Loading plan…' })}
            </p>
            {plan ? (
              <p
                className={cm.cn(
                  cm.sp('mt', 2),
                  cm.textSize('lg'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-primary', 80),
                )}
              >
                {t(
                  'billing.planSummary',
                  {
                    perSeat: fmtCurrency(plan.per_seat_cents),
                    seats: plan.seats,
                    total: fmtCurrency(plan.total_cents),
                  },
                  { defaultValue: '{{perSeat}} / seat · {{seats}} seats · {{total}} / mo' },
                )}
              </p>
            ) : null}
          </div>
          <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(3))}>
            <button
              type="button"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface', 15),
                cm.backdropBlur('md'),
                cm.textColor('on-primary'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 15),
                cm.when({ on: 'hover' }).bgColor('surface', 20),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
              onClick={manageSeats}
              disabled={pendingAction !== null}
              data-mol-id="billing-manage-seats"
            >
              {pendingAction === 'seats'
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('billing.manageSeats', {}, { defaultValue: 'Manage seats' })}
            </button>
            <button
              type="button"
              data-mol-id="billing-upgrade"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface', 95),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).bgColor('surface'),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
              onClick={upgradePlan}
              disabled={pendingAction !== null}
            >
              {pendingAction === 'upgrade'
                ? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })
                : t('billing.upgrade', {}, { defaultValue: 'Upgrade to Team' })}
            </button>
          </div>
        </div>
      </section>

      {/* Usage gauges */}
      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gap(4),
          cm.when({ from: 'sm' }).gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(3),
        )}
      >
        {usage === null ? (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.columnSpan(3),
            )}
          >
            {t('billing.usageLoading', {}, { defaultValue: 'Loading usage…' })}
          </p>
        ) : usage.length === 0 ? (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.columnSpan(3),
            )}
          >
            {t('billing.usageEmpty', {}, { defaultValue: 'No usage data yet.' })}
          </p>
        ) : (
          usage.map((u) => {
            const pct = u.max ? Math.min(100, Math.round((u.value / u.max) * 100)) : 0
            return (
              <div
                key={u.key}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.accentCard({ tone: 'primary' }),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 20),
                  cm.shadow('sm'),
                )}
              >
                <p className={cm.accentCardLabel({ tone: 'primary' })}>
                  {t(`billing.usage.${u.key}`, {}, { defaultValue: u.label })}
                </p>
                <p
                  className={cm.cn(
                    cm.sp('mt', 2),
                    cm.textSize('3xl'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {u.value}
                  {u.max ? (
                    <span
                      className={cm.cn(
                        cm.textSize('base'),
                        cm.fontWeight('medium'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {' '}
                      / {u.max}
                    </span>
                  ) : null}
                </p>
                {u.max ? (
                  <div
                    className={cm.cn(
                      cm.sp('mt', 3),
                      cm.h(2),
                      cm.overflow('hidden'),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface-container'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.h('full'),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary'),
                      )}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                ) : (
                  <p
                    className={cm.cn(
                      cm.sp('mt', 3),
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textColor('success'),
                    )}
                  >
                    ∞ {t('billing.unlimited', {}, { defaultValue: 'Unlimited' })}
                  </p>
                )}
                <p
                  className={cm.cn(
                    cm.sp('mt', 2),
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {u.hint}
                </p>
              </div>
            )
          })
        )}
      </div>

      {/* Payment method + invoices */}
      <div
        className={cm.cn(cm.display('grid'), cm.gap(6), cm.when({ from: 'lg' }).gridColumns(12))}
      >
        <section
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(4),
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 20),
            cm.shadow('sm'),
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
            {t('nav.paymentMethod', {}, { defaultValue: 'Payment method' })}
          </p>
          <div
            className={cm.cn(
              cm.sp('mt', 3),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(3),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.display('grid'),
                cm.h(10),
                cm.w(14),
                cm.placeItems('center'),
                cm.cornerRadius('lg'),
                cm.bgColor('primary', 10),
                cm.textColor('primary'),
                cm.iconGlyphFont,
                cm.textSize({ px: 24 }),
              )}
            >
              credit_card
            </span>
            <div className={cm.cn(cm.minW(0))}>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                )}
              >
                {plan?.card_brand && plan.card_last4
                  ? `${plan.card_brand} **** ${plan.card_last4}`
                  : t('billing.cardMissing', {}, { defaultValue: 'No card on file' })}
              </p>
              {plan?.card_exp ? (
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'billing.cardExp',
                    { exp: plan.card_exp },
                    { defaultValue: 'Expires {{exp}}' },
                  )}
                </p>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            data-mol-id="billing-update-card"
            className={cm.cn(
              cm.sp('mt', 4),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('xs'),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
            onClick={updateCard}
            disabled={pendingAction !== null}
          >
            {pendingAction === 'card'
              ? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })
              : t('billing.editCard', {}, { defaultValue: 'Update card' })}
          </button>
        </section>

        <KpiTile
          icon="receipt_long"
          label={t('billing.spentLabel', {}, { defaultValue: 'Spent year-to-date' })}
          value={invoices ? fmtCurrency(invoices.reduce((acc, i) => acc + i.amount_cents, 0)) : '—'}
        />
        <KpiTile
          icon="event_available"
          label={t('billing.nextChargeLabel', {}, { defaultValue: 'Next charge' })}
          value={plan ? fmtCurrency(plan.next_charge_cents) : '—'}
          hint={
            plan?.next_charge_date
              ? t(
                  'billing.nextChargeHint',
                  { date: fmtDate(plan.next_charge_date) },
                  { defaultValue: 'On {{date}}' },
                )
              : undefined
          }
        />
        <KpiTile
          icon="diversity_3"
          label={t('billing.seatsLabel', {}, { defaultValue: 'Active seats' })}
          value={plan?.seats ?? '—'}
          hint={
            plan?.seats_max
              ? t(
                  'billing.seatsHint',
                  { used: plan.seats, max: plan.seats_max },
                  { defaultValue: '{{used}} of {{max}} included' },
                )
              : undefined
          }
        />
      </div>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 20),
          cm.shadow('sm'),
        )}
      >
        <header className={cm.flex({ align: 'center', justify: 'between' })}>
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
              {t('nav.invoices', {}, { defaultValue: 'Invoices' })}
            </p>
            <h2
              className={cm.cn(
                cm.sp('mt', 1),
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('billing.invoiceHeading', {}, { defaultValue: 'Recent invoices' })}
            </h2>
          </div>
        </header>
        {invoices === null ? (
          <p
            className={cm.cn(cm.sp('mt', 4), cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          >
            {t('billing.invoicesLoading', {}, { defaultValue: 'Loading invoices…' })}
          </p>
        ) : invoices.length === 0 ? (
          <p
            className={cm.cn(cm.sp('mt', 4), cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          >
            {t('billing.invoicesEmpty', {}, { defaultValue: 'No invoices yet.' })}
          </p>
        ) : (
          <table className={cm.cn(cm.sp('mt', 4), cm.w('full'), cm.textSize('sm'))}>
            <thead>
              <tr
                className={cm.cn(
                  cm.textAlign('left'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <th className={cm.cn(cm.sp('py', 2))}>
                  {t('form.date', {}, { defaultValue: 'Date' })}
                </th>
                <th className={cm.cn(cm.sp('py', 2))}>
                  {t('billing.col.invoice', {}, { defaultValue: 'Invoice' })}
                </th>
                <th className={cm.cn(cm.sp('py', 2))}>
                  {t('form.amount', {}, { defaultValue: 'Amount' })}
                </th>
                <th className={cm.cn(cm.sp('py', 2))}>
                  {t('nav.status', {}, { defaultValue: 'Status' })}
                </th>
                <th className={cm.cn(cm.sp('py', 2))}>
                  <span className={cm.srOnly}>
                    {t('nav.actions', {}, { defaultValue: 'Actions' })}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 20))}>
              {invoices.map((inv) => (
                <tr key={inv.id} className={cm.cn(cm.textColor('on-surface'))}>
                  <td className={cm.cn(cm.sp('py', 3), cm.tabularNumbers)}>{fmtDate(inv.date)}</td>
                  <td className={cm.cn(cm.sp('py', 3), cm.fontFamily('mono'), cm.textSize('xs'))}>
                    {inv.id}
                  </td>
                  <td className={cm.cn(cm.sp('py', 3), cm.fontWeight('bold'), cm.tabularNumbers)}>
                    {fmtCurrency(inv.amount_cents)}
                  </td>
                  <td className={cm.cn(cm.sp('py', 3))}>
                    <span
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.cornerRadius('full'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        inv.status === 'paid'
                          ? cm.cn(cm.bgColor('success', 15), cm.textColor('success'))
                          : inv.status === 'failed'
                            ? cm.cn(cm.bgColor('error', 15), cm.textColor('error'))
                            : cm.cn(cm.bgColor('warning', 15), cm.textColor('warning')),
                      )}
                    >
                      {inv.status}
                    </span>
                  </td>
                  <td className={cm.cn(cm.sp('py', 3), cm.textAlign('right'))}>
                    {inv.url ? (
                      <a
                        href={inv.url}
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.textColor('primary'),
                          cm.when({ on: 'hover' }).textColor('primary-container'),
                          cm.transition('colors'),
                        )}
                      >
                        {t('common.download', {}, { defaultValue: 'Download' })}
                      </a>
                    ) : (
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        {t('billing.downloadUnavailable', {}, { defaultValue: '—' })}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}

export default Billing
