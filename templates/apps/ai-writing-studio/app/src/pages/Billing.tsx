import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

interface PlanInfo {
  planKey: string
  name: string
  category: string
  limits: Record<string, unknown>
  isFree: boolean
}

interface InvoiceRow {
  id: string
  transactionId: string
  productId: string
  amountCents: number | null
  status: string
  receiptUrl: string | null
  createdAt: string
}

interface BillingSummary {
  plan: PlanInfo
  invoices: InvoiceRow[]
}

const STATUS_CLASS: Record<string, string> = {
  get paid() {
    return getClassMap().cn(
      getClassMap().bgColor('success-container'),
      getClassMap().textColor('on-success-container'),
    )
  },
  get succeeded() {
    return getClassMap().cn(
      getClassMap().bgColor('success-container'),
      getClassMap().textColor('on-success-container'),
    )
  },
  get pending() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary-container'),
      getClassMap().textColor('on-secondary-container'),
    )
  },
  get failed() {
    return getClassMap().cn(
      getClassMap().bgColor('error-container'),
      getClassMap().textColor('on-error-container'),
    )
  },
}

function statusClass(status: string): string {
  const cm = getClassMap()
  return (
    STATUS_CLASS[status.toLowerCase()] ??
    cm.cn(cm.bgColor('info-container'), cm.textColor('on-info-container'))
  )
}

function formatAmount(cents: number | null): string {
  if (cents == null || Number.isNaN(cents)) return '—'
  return `$${(cents / 100).toFixed(2)}`
}

function formatDate(value: string): string {
  if (!value) return ''
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function Billing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [summary, setSummary] = useState<BillingSummary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [actionMessage, setActionMessage] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get<BillingSummary>('/billing/summary')
      .then((res) => {
        if (cancelled) return
        setSummary(res.data ?? null)
        setError(null)
      })
      .catch(() => {
        if (cancelled) return
        setError(t('billing.loadError', {}, { defaultValue: 'Could not load billing summary.' }))
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const plan = summary?.plan
  const invoices = summary?.invoices ?? []
  const aiLimit =
    typeof plan?.limits?.maxGenerate === 'number' ? (plan.limits.maxGenerate as number) : null

  async function handleCancel() {
    setActionMessage(null)
    try {
      await http.post('/billing/cancel', {})
      setActionMessage(
        t(
          'billing.cancelSuccess',
          {},
          { defaultValue: 'Subscription cancelled. Refresh to update plan.' },
        ),
      )
    } catch (error) {
      logError('billing.cancel', error)
      setActionMessage(
        t('billing.cancelFailed', {}, { defaultValue: 'Could not cancel subscription.' }),
      )
    }
  }

  return (
    <div className={cm.cn(cm.sp('p', 8), cm.bgColor('background'), cm.minH('screen'))}>
      <div className={cm.cn(cm.maxW('5xl'), cm.mxAuto, cm.stack(8))}>
        <div>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.fontFamily('serif'),
              cm.textColor('on-background'),
            )}
          >
            {t('settings.billing', {}, { defaultValue: 'Billing' })}
          </h1>
          <p className={cm.cn(cm.sp('mt', 1), cm.textMuted)}>
            {t(
              'billing.subtitle',
              {},
              { defaultValue: 'Manage your plan, AI usage, and payment history.' },
            )}
          </p>
        </div>

        {error ? (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('p', 4),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
            )}
          >
            {error}
          </div>
        ) : null}
        {actionMessage ? (
          <div
            role="status"
            className={cm.cn(
              cm.sp('p', 4),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.bgColor('info-container'),
              cm.textColor('on-info-container'),
            )}
          >
            {actionMessage}
          </div>
        ) : null}

        <section
          className={cm.cn(
            cm.sp('p', 8),
            cm.cornerRadius('2xl'),
            cm.textColor('white'),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-dark'),
            cm.shadow('lg'),
          )}
        >
          <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('mb', 2),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 70),
              )}
            >
              {t('nav.currentPlan', {}, { defaultValue: 'Current plan' })}
            </p>
            <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'md' }), cm.sp('mb', 6))}>
              <span
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.fontFamily('serif'),
                )}
              >
                {plan?.name ?? t('billing.loadingPlan', {}, { defaultValue: 'Loading plan…' })}
              </span>
            </div>
            {aiLimit !== null ? (
              <div className={cm.cn(cm.stack(2), cm.sp('mb', 6))}>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.textSize('sm'),
                  )}
                >
                  <span className={cm.cn(cm.fontWeight('medium'), cm.textColor('white', 80))}>
                    {t('billing.aiWordsLabel', {}, { defaultValue: 'AI generations included' })}
                  </span>
                  <span className={cm.cn(cm.fontFamily('mono'), cm.tabularNumbers)}>
                    {aiLimit >= 999_999
                      ? t('billing.unlimited', {}, { defaultValue: 'Unlimited' })
                      : aiLimit.toLocaleString()}
                  </span>
                </div>
              </div>
            ) : null}
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
              )}
            >
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 80))}>
                {plan?.isFree
                  ? t('billing.freePlan', {}, { defaultValue: 'You are on the free plan.' })
                  : t('billing.activePlan', {}, { defaultValue: 'Subscription active.' })}
              </p>
              <div className={cm.cn(cm.flex({ gap: 'sm' }))}>
                <button
                  type="button"
                  onClick={() => navigate('/pricing')}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface', 20),
                    cm.backdropBlur('md'),
                    cm.when({ on: 'hover' }).bgColor('surface', 30),
                    cm.transition('colors'),
                  )}
                >
                  {plan?.isFree
                    ? t('billing.viewPlans', {}, { defaultValue: 'View plans' })
                    : t('billing.changePlan', {}, { defaultValue: 'Change plan' })}
                </button>
                {plan && !plan.isFree ? (
                  <ConfirmButton
                    label={t('billing.cancelPlan', {}, { defaultValue: 'Cancel plan' })}
                    confirmLabel={t(
                      'billing.cancelPlanConfirm',
                      {},
                      { defaultValue: 'Confirm cancel?' },
                    )}
                    pendingLabel={t(
                      'common.cancellingEllipsis',
                      {},
                      { defaultValue: 'Cancelling…' },
                    )}
                    onConfirm={handleCancel}
                    data-mol-id="billing-cancel-plan"
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.fontWeight('semibold'),
                      cm.textSize('sm'),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface'),
                      cm.textColor('primary'),
                      cm.when({ on: 'hover' }).bgColor('surface', 90),
                      cm.transition('colors'),
                      cm.when({ on: 'disabled' }).opacity(60),
                    )}
                  />
                ) : null}
              </div>
            </div>
          </div>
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
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('right', 12),
              cm.offset('top', 8),
              cm.w(20),
              cm.h(20),
              cm.cornerRadius('full'),
              cm.bgColor('secondary', 30),
              cm.blur('xl'),
            )}
            aria-hidden="true"
          />
        </section>

        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
          )}
        >
          <h2
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('mb', 4),
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.fontFamily('serif'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))} aria-hidden="true">
              receipt_long
            </span>
            {t('billing.history', {}, { defaultValue: 'Invoice history' })}
          </h2>
          {summary === null ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
              {t('billing.loading', {}, { defaultValue: 'Loading invoices…' })}
            </p>
          ) : invoices.length === 0 ? (
            <p
              className={cm.cn(cm.textSize('sm'), cm.textMuted, cm.fontFamily('serif'), cm.italic)}
            >
              {t(
                'billing.noInvoices',
                {},
                {
                  defaultValue: 'No invoices yet. Invoices appear here after a successful payment.',
                },
              )}
            </p>
          ) : (
            <table className={cm.cn(cm.w('full'), cm.textSize('sm'))}>
              <thead>
                <tr
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <th className={cm.cn(cm.textAlign('left'), cm.sp('pb', 3))}>
                    {t('form.date', {}, { defaultValue: 'Date' })}
                  </th>
                  <th className={cm.cn(cm.textAlign('left'), cm.sp('pb', 3))}>
                    {t('billing.col.invoice', {}, { defaultValue: 'Invoice' })}
                  </th>
                  <th className={cm.cn(cm.textAlign('right'), cm.sp('pb', 3))}>
                    {t('form.amount', {}, { defaultValue: 'Amount' })}
                  </th>
                  <th className={cm.cn(cm.textAlign('right'), cm.sp('pb', 3))}>
                    {t('nav.status', {}, { defaultValue: 'Status' })}
                  </th>
                </tr>
              </thead>
              <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant'))}>
                {invoices.map((inv) => (
                  <tr
                    key={inv.id}
                    className={cm.cn(
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      cm.transition('colors'),
                    )}
                  >
                    <td className={cm.cn(cm.sp('py', 3), cm.fontFamily('serif'))}>
                      {formatDate(inv.createdAt)}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('py', 3),
                        cm.fontFamily('mono'),
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {inv.transactionId || inv.id.slice(0, 8)}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('py', 3),
                        cm.textAlign('right'),
                        cm.fontFamily('mono'),
                        cm.tabularNumbers,
                      )}
                    >
                      {formatAmount(inv.amountCents)}
                    </td>
                    <td className={cm.cn(cm.sp('py', 3), cm.textAlign('right'))}>
                      <span
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.sp('px', 2),
                          cm.roundedFull,
                          cm.textSize({ px: 10 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.sp('py', 0.5),
                          statusClass(inv.status),
                        )}
                      >
                        {t(
                          `billing.status.${inv.status.toLowerCase()}`,
                          {},
                          { defaultValue: inv.status },
                        )}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className={cm.cn(cm.sp('mt', 6), cm.flex({ align: 'center', justify: 'between' }))}>
            <span className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
              {t('billing.helpHint', {}, { defaultValue: 'Need help with billing?' })}
            </span>
            <Link
              to="/settings"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textColor('primary-dark'),
              )}
            >
              {t('billing.openSettings', {}, { defaultValue: 'Open account settings' })}
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}

export default Billing
export { Billing as BillingPage }
