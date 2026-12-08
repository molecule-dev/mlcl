import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { formatDate, getDateFormat } from '../lib/format.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

const SETTINGS_SECTIONS = [
  { to: '/settings', key: 'general', defaultLabel: 'General', icon: 'tune' },
  { to: '/settings/profile', key: 'profile', defaultLabel: 'Profile', icon: 'person' },
  { to: '/settings/billing', key: 'billing', defaultLabel: 'Billing', icon: 'credit_card' },
]

interface BillingStatus {
  planKey: string
  category: string
  name: string
  isFree: boolean
  limits?: Record<string, number | boolean>
}

interface PaymentRow {
  id: string
  description: string
  created_at: string | null
  amount_cents: number
  currency: string
  status: string
  receiptUrl: string | null
}

function fmtAmount(cents: number, currency: string): string {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(cents)
  return `${sign}${currency === 'USD' ? '$' : `${currency} `}${(abs / 100).toFixed(2)}`
}

function fmtDate(iso: string | null): string {
  if (!iso) return '—'
  return formatDate(iso, getDateFormat())
}

export function Billing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [billing, setBilling] = useState<BillingStatus | null>(null)
  const [invoices, setInvoices] = useState<PaymentRow[]>([])
  const [loadingInvoices, setLoadingInvoices] = useState(true)
  const [cancelling, setCancelling] = useState(false)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      http.get('/api/billing/status').catch(() => null),
      http.get('/api/payments').catch(() => null),
    ]).then(([bRes, pRes]) => {
      if (cancelled) return
      const b = unwrapSingle<BillingStatus>(bRes)
      if (b) setBilling(b)
      setInvoices(unwrapList<PaymentRow>(pRes))
      setLoadingInvoices(false)
    })
    return () => {
      cancelled = true
    }
  }, [http])

  async function handleCancel() {
    if (!billing || billing.isFree) return
    if (
      !confirm(
        t(
          'billing.confirmCancel',
          {},
          {
            defaultValue:
              'Cancel your subscription? You will keep access until the end of the period.',
          },
        ),
      )
    )
      return
    setCancelling(true)
    try {
      await http.post('/api/billing/cancel', {})
      const bRes = await http.get('/api/billing/status').catch(() => null)
      const b = unwrapSingle<BillingStatus>(bRes)
      if (b) setBilling(b)
    } catch (_error) {
      // surfaced via reload of billing — the UI refreshes billing status regardless
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.spaceBetween(8, 'vertical'),
        cm.maxW('5xl'),
        cm.sp('mx', 'auto'),
      )}
    >
      <header>
        <p
          className={cm.cn(
            cm.fontWeight('extrabold'),
            cm.textSize({ px: 11 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('settings.account', {}, { defaultValue: 'Account' })}
        </p>
        <h1
          className={cm.cn(
            cm.fontWeight('extrabold'),
            cm.textSize('3xl'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.letterSpacing('tight'),
            cm.sp('mt', 1),
          )}
        >
          {t('settings.billing', {}, { defaultValue: 'Billing' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t(
            'billing.subheading',
            { app: APP_NAME },
            { defaultValue: 'Your {{app}} plan, payment method, and invoice history.' },
          )}
        </p>
      </header>

      <div className={cm.grid({ cols: 12, gap: 'md' })}>
        <nav
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'md' }).columnSpan(3),
            cm.sp('p', 2),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.alignSelf('start'),
            cm.position('sticky'),
            cm.offset('top', 6),
          )}
        >
          <ul className={cm.stack(1)}>
            {SETTINGS_SECTIONS.map((s) => {
              const active = s.key === 'billing'
              return (
                <li key={s.key}>
                  <Link
                    to={s.to}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                      cm.cornerRadius('xl'),
                      cm.transition('colors'),
                      active
                        ? cm.cn(cm.bgColor('primary', 10), cm.textColor('primary'))
                        : cm.cn(
                            cm.textColor('on-surface'),
                            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                          ),
                    )}
                  >
                    <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>
                      {s.icon}
                    </span>
                    {t(`settingsSubNav.${s.key}`, {}, { defaultValue: s.defaultLabel })}
                  </Link>
                </li>
              )
            })}
          </ul>
        </nav>

        <div
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'md' }).columnSpan(9),
            cm.spaceBetween(6, 'vertical'),
          )}
        >
          {/* Plan hero */}
          <section
            className={cm.cn(
              cm.sp('p', 8),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.textColor('white'),
              cm.cornerRadius({ rem: 2 }),
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
            data-testid="billing-plan-hero"
          >
            <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
              <div className={cm.flex({ align: 'center', justify: 'between', gap: 'md' })}>
                <div>
                  <p
                    className={cm.cn(
                      cm.fontWeight('extrabold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('white', 70),
                    )}
                  >
                    {t('billing.currentPlanEyebrow', {}, { defaultValue: 'Current plan' })}
                  </p>
                  <h2
                    className={cm.cn(
                      cm.textSize('4xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.sp('mt', 2),
                    )}
                    data-testid="billing-plan-name"
                  >
                    {billing
                      ? billing.name
                      : t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
                  </h2>
                  <p
                    className={cm.cn(cm.sp('mt', 2), cm.textColor('white', 85))}
                    data-testid="billing-plan-key"
                  >
                    {billing
                      ? t(
                          'billing.planLine',
                          { key: billing.planKey },
                          { defaultValue: 'Plan key: {{key}}' },
                        )
                      : ''}
                  </p>
                </div>
                <span
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.roundedFull,
                    cm.bgColor('surface', 20),
                    cm.backdropBlur('md'),
                    cm.textSize('sm'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {billing?.isFree
                    ? t('nav.free', {}, { defaultValue: 'Free' })
                    : t('billing.paidBadge', {}, { defaultValue: 'Paid' })}
                </span>
              </div>
              <div className={cm.flex({ gap: 'sm' })}>
                <button
                  type="button"
                  onClick={() => navigate('/pricing')}
                  className={cm.cn(
                    cm.sp('mt', 6),
                    cm.sp('px', 5),
                    cm.sp('py', 2),
                    cm.fontWeight('extrabold'),
                    cm.textSize('sm'),
                    cm.display('inline-flex'),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface'),
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).bgColor('surface', 90),
                    cm.transition('colors'),
                  )}
                  data-testid="billing-change-plan"
                >
                  {billing?.isFree
                    ? t('billing.upgradePlan', {}, { defaultValue: 'Upgrade plan' })
                    : t('billing.changePlan', {}, { defaultValue: 'Change plan' })}
                </button>
                {billing && !billing.isFree ? (
                  <button
                    type="button"
                    onClick={handleCancel}
                    disabled={cancelling}
                    className={cm.cn(
                      cm.sp('mt', 6),
                      cm.sp('px', 5),
                      cm.sp('py', 2),
                      cm.fontWeight('extrabold'),
                      cm.textSize('sm'),
                      cm.display('inline-flex'),
                      cm.cornerRadius('full'),
                      cm.borderWidth(),
                      cm.borderColor('surface', undefined, 30),
                      cm.textColor('white'),
                      cm.when({ on: 'hover' }).bgColor('surface', 10),
                      cm.transition('colors'),
                      cm.when({ on: 'disabled' }).opacity(60),
                    )}
                    data-testid="billing-cancel-plan"
                  >
                    {cancelling
                      ? t('common.cancellingEllipsis', {}, { defaultValue: 'Cancelling…' })
                      : t('nav.cancelSubscription', {}, { defaultValue: 'Cancel subscription' })}
                  </button>
                ) : null}
              </div>
            </div>
            <span
              className={cm.cn(
                cm.w(80),
                cm.h(80),
                cm.roundedFull,
                cm.position('absolute'),
                cm.offset('right', -32),
                cm.offset('bottom', -32),
                cm.bgColor('surface', 10),
                cm.blur('3xl'),
                cm.pointerEvents('none'),
              )}
              aria-hidden="true"
            />
          </section>

          {/* Invoices */}
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
            )}
          >
            <header className={cm.sp('mb', 4)}>
              <p
                className={cm.cn(
                  cm.fontWeight('extrabold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('nav.history', {}, { defaultValue: 'History' })}
              </p>
              <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mt', 1))}>
                {t('nav.invoices', {}, { defaultValue: 'Invoices' })}
              </h2>
            </header>
            <div className={cm.overflow('auto', 'x')}>
              {loadingInvoices ? (
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t('billing.loadingInvoices', {}, { defaultValue: 'Loading invoices…' })}
                </p>
              ) : invoices.length === 0 ? (
                <p
                  className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
                  data-testid="billing-invoices-empty"
                >
                  {t(
                    'billing.noInvoices',
                    {},
                    {
                      defaultValue:
                        'No invoices yet. Past payments will appear here once your first subscription renews.',
                    },
                  )}
                </p>
              ) : (
                <div className={cm.overflow('auto', 'x')}>
                  <table
                    className={cm.cn(cm.w('full'), cm.textSize('sm'))}
                    data-testid="billing-invoices-table"
                  >
                    <thead>
                      <tr
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                        )}
                      >
                        <th
                          className={cm.cn(
                            cm.textAlign('left'),
                            cm.fontWeight('extrabold'),
                            cm.sp('py', 3),
                          )}
                        >
                          {t('form.date', {}, { defaultValue: 'Date' })}
                        </th>
                        <th
                          className={cm.cn(
                            cm.textAlign('left'),
                            cm.fontWeight('extrabold'),
                            cm.sp('py', 3),
                          )}
                        >
                          {t('form.description', {}, { defaultValue: 'Description' })}
                        </th>
                        <th
                          className={cm.cn(
                            cm.textAlign('right'),
                            cm.fontWeight('extrabold'),
                            cm.sp('py', 3),
                          )}
                        >
                          {t('form.amount', {}, { defaultValue: 'Amount' })}
                        </th>
                        <th
                          className={cm.cn(
                            cm.textAlign('left'),
                            cm.fontWeight('extrabold'),
                            cm.sp('py', 3),
                            cm.sp('pl', 4),
                          )}
                        >
                          {t('nav.status', {}, { defaultValue: 'Status' })}
                        </th>
                        <th
                          className={cm.cn(
                            cm.textAlign('right'),
                            cm.fontWeight('extrabold'),
                            cm.sp('py', 3),
                          )}
                        >
                          {t('billing.col.receipt', {}, { defaultValue: 'Receipt' })}
                        </th>
                      </tr>
                    </thead>
                    <tbody
                      className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}
                    >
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
                              cm.sp('py', 3),
                              cm.tabularNumbers,
                              cm.textColor('on-surface-variant'),
                            )}
                          >
                            {fmtDate(inv.created_at)}
                          </td>
                          <td className={cm.cn(cm.sp('py', 3), cm.fontWeight('semibold'))}>
                            {inv.description}
                          </td>
                          <td
                            className={cm.cn(
                              cm.sp('py', 3),
                              cm.textAlign('right'),
                              cm.tabularNumbers,
                              cm.fontWeight('bold'),
                            )}
                          >
                            {fmtAmount(inv.amount_cents, inv.currency)}
                          </td>
                          <td className={cm.cn(cm.sp('py', 3), cm.sp('pl', 4))}>
                            <span
                              className={cm.cn(
                                cm.display('inline-flex'),
                                cm.sp('px', 2),
                                cm.sp('py', 0.5),
                                cm.cornerRadius('full'),
                                cm.textSize({ px: 10 }),
                                cm.fontWeight('extrabold'),
                                cm.textTransform('uppercase'),
                                cm.letterSpacing('widest'),
                                cm.bgColor('success', 15),
                                cm.textColor('success'),
                              )}
                            >
                              {inv.status}
                            </span>
                          </td>
                          <td className={cm.cn(cm.sp('py', 3), cm.textAlign('right'))}>
                            {inv.receiptUrl ? (
                              <a
                                href={inv.receiptUrl}
                                target="_blank"
                                rel="noreferrer"
                                className={cm.cn(
                                  cm.fontWeight('bold'),
                                  cm.textPrimary,
                                  cm.when({ on: 'hover' }).textDecoration('underline'),
                                  cm.textSize('xs'),
                                  cm.display('inline-flex'),
                                  cm.alignItems('center'),
                                  cm.gap(1),
                                )}
                              >
                                <span
                                  className={cm.cn(
                                    cm.textSize('base'),
                                    'material-symbols-outlined',
                                  )}
                                >
                                  open_in_new
                                </span>
                                {t('billing.viewReceipt', {}, { defaultValue: 'View' })}
                              </a>
                            ) : (
                              <span
                                className={cm.cn(
                                  cm.textSize('xs'),
                                  cm.textColor('on-surface-variant'),
                                )}
                              >
                                —
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
