import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { WhiteboardLayout } from '../components/WhiteboardLayout.js'

interface BillingStatus {
  planKey: string
  category: string
  name: string
  isFree: boolean
  limits: {
    maxBoards?: number
    maxCollaborators?: number
    maxElements?: number
    advancedFeatures?: boolean
    canExport?: boolean
    retentionDays?: number
  }
}

interface PricingTier {
  key: string
  name: string
  description?: string
  prices: Array<{
    period: string
    price: string
    stripePriceId?: string | null
  }>
  limits?: BillingStatus['limits']
}

interface BoardRow {
  id: string
}

interface CollaboratorRow {
  id: string
  user_id?: string | null
  email?: string | null
}

export function Billing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [status, setStatus] = useState<BillingStatus | null>(null)
  const [tiers, setTiers] = useState<PricingTier[]>([])
  const [boardCount, setBoardCount] = useState(0)
  const [collabCount, setCollabCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [actionStatus, setActionStatus] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const [s, p, boards] = await Promise.all([
        http.get<BillingStatus>('/api/billing/status'),
        http.get<{ data: PricingTier[] }>('/api/billing/tiers'),
        http.get<BoardRow[]>('/api/boards'),
      ])
      setStatus(s.data ?? null)
      setTiers(Array.isArray(p.data?.data) ? p.data.data : [])
      const list = Array.isArray(boards.data) ? boards.data : []
      setBoardCount(list.length)
      let c = 0
      await Promise.all(
        list.map(async (b) => {
          try {
            const cr = await http.get<CollaboratorRow[]>(`/api/collaborators/${b.id}`)
            c += Array.isArray(cr.data) ? cr.data.length : 0
          } catch (_error) {
            // best-effort: a failed per-board collab fetch is excluded from the count
          }
        }),
      )
      setCollabCount(c)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }, [http])

  useEffect(() => {
    refresh()
  }, [refresh])

  const handleSwitch = useCallback(
    async (priceId: string) => {
      setBusy(true)
      setActionStatus(null)
      try {
        const res = await http.post<{ checkoutUrl?: string; updated?: boolean }>(
          '/api/billing/checkout',
          { priceId },
        )
        if (res.data?.checkoutUrl) {
          window.location.href = res.data.checkoutUrl
        } else if (res.data?.updated) {
          setActionStatus(t('billing.updated', {}, { defaultValue: 'Plan updated.' })!)
          await refresh()
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        setBusy(false)
      }
    },
    [http, refresh, t],
  )

  const handleCancel = useCallback(async () => {
    setBusy(true)
    setActionStatus(null)
    try {
      await http.post('/api/billing/cancel', {})
      setActionStatus(t('billing.canceled', {}, { defaultValue: 'Subscription canceled.' })!)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }, [http, refresh, t])

  const usage = [
    {
      label: 'boards',
      title: t('billing.usage.boards', {}, { defaultValue: 'Active boards' })!,
      value: boardCount,
      max: status?.limits?.maxBoards ?? 0,
      icon: 'space_dashboard',
    },
    {
      label: 'collaborators',
      title: t('billing.usage.collaborators', {}, { defaultValue: 'Collaborators' })!,
      value: collabCount,
      max: status?.limits?.maxCollaborators ?? 0,
      icon: 'group',
    },
  ]

  return (
    <WhiteboardLayout
      eyebrow={t('billing.eyebrow', {}, { defaultValue: 'Workspace billing' })}
      title={t('billing.title', {}, { defaultValue: 'Plan & invoices' })}
      actions={
        <Link
          to="/pricing"
          data-mol-id="billing-compare"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.bgColor('surface-container'),
            cm.textColor('on-surface'),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.when({ on: 'hover' }).bgColor('surface-container-high'),
            cm.transition('colors'),
          )}
        >
          {t('billing.comparePlans', {}, { defaultValue: 'Compare plans' })}
        </Link>
      }
    >
      <div className={cm.stack(8)}>
        {error && (
          <div
            role="alert"
            data-mol-id="billing-error"
            className={cm.cn(
              cm.sp('p', 3),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('error-container', 40),
              cm.textColor('on-error-container'),
            )}
          >
            {error}
          </div>
        )}
        {actionStatus && (
          <div
            role="status"
            data-mol-id="billing-status"
            className={cm.cn(
              cm.sp('p', 3),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('secondary-container', 40),
              cm.textColor('on-secondary-container'),
            )}
          >
            {actionStatus}
          </div>
        )}

        <section
          data-mol-id="billing-current"
          className={cm.cn(
            cm.sp('p', 8),
            cm.flex({ direction: 'col', gap: 'lg' }),
            cm.cornerRadius({ rem: 2 }),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-hover'),
            cm.textColor('white'),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'start', justify: 'between', gap: 'md' }),
              cm.position('relative'),
              cm.zIndex(10),
              cm.flexWrap('wrap'),
            )}
          >
            <div className={cm.stack(3)}>
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.roundedFull,
                  cm.fontWeight('bold'),
                  cm.w('fit'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('surface', 20),
                  cm.backdropBlur('md'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
                  workspace_premium
                </span>
                {t('nav.currentPlan', {}, { defaultValue: 'Current plan' })}
              </span>
              <h2
                data-mol-id="billing-plan-name"
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tighter'),
                )}
              >
                {status?.name ??
                  (loading
                    ? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })
                    : t('billing.freePlanName', {}, { defaultValue: 'Free' }))}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('white', 80),
                )}
              >
                {status?.isFree
                  ? t('billing.freePlanBody', {}, { defaultValue: 'Forever-free starter tier.' })
                  : t('billing.paidPlanBody', {}, { defaultValue: 'Active subscription.' })}
              </p>
            </div>
            {!status?.isFree && (
              <button
                type="button"
                data-mol-id="billing-cancel"
                onClick={handleCancel}
                disabled={busy}
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.bgColor('surface', 20),
                  cm.backdropBlur('md'),
                  cm.textColor('white'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 30),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                {t('billing.cancelPlan', {}, { defaultValue: 'Cancel plan' })}
              </button>
            )}
          </div>
        </section>

        <section data-mol-id="billing-usage" className={cm.cn(cm.grid({ cols: 2, gap: 'lg' }))}>
          {usage.map((u) => {
            const pct = u.max > 0 ? Math.min(100, (u.value / u.max) * 100) : 0
            return (
              <article
                key={u.label}
                data-mol-id={`billing-usage-${u.label}`}
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.stack(4),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(4, 'top'),
                  cm.borderColor('primary'),
                  cm.shadow('sm'),
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(10),
                      cm.h(10),
                      cm.roundedFull,
                      cm.bgColor('primary-fixed', 40),
                      cm.textColor('primary-dark'),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                      {u.icon}
                    </span>
                  </span>
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {u.title}
                  </span>
                </div>
                <div className={cm.stack(1)}>
                  <p
                    className={cm.cn(
                      cm.textSize('3xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {u.value}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('medium'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('billing.usageOf', { max: u.max }, { defaultValue: 'of {{max}} included' })}
                  </p>
                </div>
                <div
                  className={cm.cn(
                    cm.h(2),
                    cm.w('full'),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container'),
                    cm.overflow('hidden'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.h('full'),
                      cm.gradientDirection('r'),
                      cm.gradientFrom('primary'),
                      cm.gradientTo('primary-hover'),
                      cm.cornerRadius('full'),
                    )}
                    style={{ width: `${pct}%` }}
                  ></div>
                </div>
              </article>
            )
          })}
        </section>

        {tiers.length > 0 && (
          <section
            data-mol-id="billing-tiers"
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 30),
              cm.shadow('sm'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {t('billing.upgradeTitle', {}, { defaultValue: 'Available plans' })}
            </h3>
            <div className={cm.cn(cm.grid({ cols: tiers.length > 2 ? 3 : 2, gap: 'lg' }))}>
              {tiers.map((tier) => (
                <article
                  key={tier.key}
                  data-mol-id={`billing-tier-${tier.key}`}
                  className={cm.cn(
                    cm.sp('p', 5),
                    cm.stack(3),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                    cm.bgColor('surface-container-low'),
                    status?.planKey === tier.key
                      ? cm.cn(cm.ring(2), cm.ringColor('primary', 50))
                      : '',
                  )}
                >
                  <h4
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                    )}
                  >
                    {tier.name}
                  </h4>
                  {tier.description && (
                    <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      {tier.description}
                    </p>
                  )}
                  <div className={cm.stack(1)}>
                    {tier.prices.map((pr) => (
                      <button
                        key={pr.stripePriceId ?? `${tier.key}-${pr.period}`}
                        type="button"
                        data-mol-id={`billing-buy-${tier.key}-${pr.period}`}
                        disabled={busy || !pr.stripePriceId || status?.planKey === tier.key}
                        onClick={() => pr.stripePriceId && handleSwitch(pr.stripePriceId)}
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.sp('py', 2),
                          cm.fontWeight('bold'),
                          cm.textSize('sm'),
                          cm.cornerRadius('lg'),
                          cm.bgColor('primary'),
                          cm.textColor('white'),
                          cm.when({ on: 'disabled' }).opacity(50),
                        )}
                      >
                        {status?.planKey === tier.key
                          ? t('nav.current', {}, { defaultValue: 'Current' })
                          : t(
                              'billing.priceLabel',
                              { price: pr.price, period: pr.period },
                              { defaultValue: '{{price}} / {{period}}' },
                            )}
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}
      </div>
    </WhiteboardLayout>
  )
}

export default Billing
