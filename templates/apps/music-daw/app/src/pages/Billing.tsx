import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { unwrapList, unwrapSingle } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface TierPrice {
  period: 'month' | 'year'
  price: string
  stripePriceId: string | null
}

interface Tier {
  key: string
  name: string
  prices: TierPrice[]
  limits: Record<string, unknown>
}

interface BillingStatus {
  planKey: string
  category: string
  name: string
  isFree: boolean
  limits: Record<string, unknown>
}

interface UsageMeter {
  key: string
  label: string
  caption: string
  pct: number
  accent?: boolean
}

const PLAN_BLURBS: Record<string, string> = {
  free: 'For tinkering — limited tracks and exports.',
  pro: 'Studio-grade workflow for solo creators.',
  team: 'Real-time co-writing for up to five.',
}

// Mirrors api/src/tiers.ts limits — keep the two in sync.
const PLAN_HIGHLIGHTS: Record<string, Array<{ key: string; defaultLabel: string }>> = {
  free: [
    { key: 'projects', defaultLabel: '5 projects' },
    { key: 'tracks', defaultLabel: '5 tracks per project' },
    { key: 'export', defaultLabel: 'MP3 export' },
  ],
  pro: [
    { key: 'projects', defaultLabel: '500 projects' },
    { key: 'tracks', defaultLabel: '500 tracks per project' },
    { key: 'export', defaultLabel: 'Lossless WAV export' },
    { key: 'advanced', defaultLabel: 'Advanced features' },
  ],
  team: [
    { key: 'everything', defaultLabel: 'Unlimited everything' },
    { key: 'retention', defaultLabel: 'Unlimited version history' },
    { key: 'collab', defaultLabel: 'Collaboration features' },
    { key: 'stems', defaultLabel: 'Stem delivery' },
  ],
}

export function Billing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [tiers, setTiers] = useState<Tier[]>([])
  const [status, setStatus] = useState<BillingStatus | null>(null)
  const [counts, setCounts] = useState({ projects: 0, samples: 0, exports: 0 })
  const [loading, setLoading] = useState(true)
  const [pendingKey, setPendingKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.allSettled([
      http.get<unknown>('/api/billing/tiers'),
      http.get<unknown>('/api/billing/status'),
      http.get<unknown>('/api/projects'),
      http.get<unknown>('/api/samples'),
      http.get<unknown>('/api/exports'),
    ]).then(([tiersRes, statusRes, projectsRes, samplesRes, exportsRes]) => {
      if (cancelled) return
      if (tiersRes.status === 'fulfilled') {
        setTiers(unwrapList<Tier>(tiersRes.value.data))
      }
      if (statusRes.status === 'fulfilled') {
        const s = unwrapSingle<BillingStatus>(statusRes.value.data)
        if (s) setStatus(s)
      }
      // Usage meters are computed from the user's REAL resource counts
      // against the plan's limits — never hardcoded demo percentages.
      setCounts({
        projects:
          projectsRes.status === 'fulfilled'
            ? unwrapList<unknown>(projectsRes.value.data).length
            : 0,
        samples:
          samplesRes.status === 'fulfilled' ? unwrapList<unknown>(samplesRes.value.data).length : 0,
        exports:
          exportsRes.status === 'fulfilled' ? unwrapList<unknown>(exportsRes.value.data).length : 0,
      })
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [http])

  const handleCheckout = async (priceId: string | null, key: string) => {
    if (!priceId) {
      setError(
        t('billing.error.unavailable', {}, { defaultValue: 'This plan is not yet available.' }),
      )
      return
    }
    setPendingKey(key)
    setError(null)
    try {
      const res = await http.post<unknown>('/api/billing/checkout', { priceId })
      const body = res.data as { checkoutUrl?: string; updated?: boolean; error?: string }
      if (body?.checkoutUrl) {
        window.location.href = body.checkoutUrl
        return
      }
      if (body?.updated) {
        const refreshed = await http.get<unknown>('/api/billing/status')
        const s = unwrapSingle<BillingStatus>(refreshed.data)
        if (s) setStatus(s)
      } else if (body?.error) {
        setError(body.error)
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('nav.couldNotStartCheckout', {}, { defaultValue: 'Could not start checkout.' }),
      )
    } finally {
      setPendingKey(null)
    }
  }

  const limits = (status?.limits ?? {}) as {
    maxProjects?: number
    maxExports?: number
  }
  const projectLimit = typeof limits.maxProjects === 'number' ? limits.maxProjects : undefined
  const exportLimit = typeof limits.maxExports === 'number' ? limits.maxExports : undefined
  const pctOf = (used: number, limit: number | undefined) =>
    limit && limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0

  const usageMeters: UsageMeter[] = [
    {
      key: 'storage',
      label: t('billing.usage.projectStorage', {}, { defaultValue: 'Project storage' }),
      caption: projectLimit
        ? t(
            'billing.usage.projectsOfLimit',
            { used: counts.projects, limit: projectLimit },
            { defaultValue: '{{used}} / {{limit}} projects' },
          )
        : t(
            'billing.usage.projectsCount',
            { count: counts.projects },
            { defaultValue: '{{count}} projects' },
          ),
      pct: pctOf(counts.projects, projectLimit),
    },
    {
      key: 'library',
      label: t('billing.usage.sampleLibrary', {}, { defaultValue: 'Sample library' }),
      caption: t(
        'billing.usage.soundsCount',
        { count: counts.samples },
        { defaultValue: '{{count}} sounds' },
      ),
      // The library has no per-tier cap, so the meter tracks library size
      // instead of a percentage of a limit.
      pct: Math.min(100, counts.samples),
    },
    {
      key: 'render',
      label: t('billing.usage.renderMinutes', {}, { defaultValue: 'Render minutes' }),
      caption: exportLimit
        ? t(
            'billing.usage.exportsOfLimit',
            { used: counts.exports, limit: exportLimit },
            { defaultValue: '{{used}} / {{limit}} exports' },
          )
        : t(
            'billing.usage.exportsCount',
            { count: counts.exports },
            { defaultValue: '{{count}} exports' },
          ),
      pct: pctOf(counts.exports, exportLimit),
      accent: true,
    },
  ]

  return (
    <div
      className={cm.cn(
        cm.maxW('6xl'),
        cm.mxAuto,
        cm.sp('px', 6),
        cm.sp('py', 8),
        cm.spaceBetween(10, 'vertical'),
      )}
    >
      <header>
        <Link
          to="/settings"
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(1),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_back
          </span>
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </Link>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.sp('mt', 3),
          )}
        >
          {t('billing.title', {}, { defaultValue: 'Subscription & billing' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 2))}>
          {t(
            'billing.subtitle',
            {},
            { defaultValue: 'Pick a plan that matches your studio. Cancel anytime.' },
          )}
        </p>
        {status && (
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'), cm.sp('mt', 3))}
            data-testid="current-plan"
          >
            {t('billing.currentPlan', {}, { defaultValue: 'Current plan:' })}{' '}
            <strong>{status.name}</strong>
          </p>
        )}
      </header>

      <section
        data-testid="billing-usage"
        aria-labelledby="billing-usage-title"
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant'),
          cm.bgColor('surface-container-lowest'),
          cm.sp('p', 6),
          cm.spaceBetween(5, 'vertical'),
        )}
      >
        <h2
          id="billing-usage-title"
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('bold'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))} aria-hidden="true">
            data_usage
          </span>
          {t('billing.usage.title', {}, { defaultValue: 'Usage' })}
        </h2>
        <div className={cm.cn(cm.spaceBetween(5, 'vertical'))}>
          {usageMeters.map((meter) => (
            <div key={meter.key} data-testid={`usage-${meter.key}`}>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.justifyContent('between'),
                  cm.alignItems('baseline'),
                  cm.textSize('sm'),
                  cm.sp('mb', 2),
                  cm.gap(3),
                )}
              >
                <span className={cm.cn(cm.textColor('on-surface-variant'))}>{meter.label}</span>
                <span
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textColor('primary'),
                    cm.tabularNumbers,
                    cm.textAlign('right'),
                  )}
                >
                  {meter.caption}
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.h(1.5),
                  cm.w('full'),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface-container-highest'),
                  cm.overflow('hidden'),
                )}
                role="presentation"
              >
                <div
                  className={cm.cn(
                    cm.h('full'),
                    cm.cornerRadius('full'),
                    cm.transition('all'),
                    meter.accent ? cm.bgColor('tertiary') : cm.bgColor('primary'),
                  )}
                  style={{ width: `${meter.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {error && (
        <p
          role="alert"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-error-container'),
            cm.bgColor('error-container'),
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.cornerRadius('lg'),
          )}
        >
          {error}
        </p>
      )}

      {loading ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
          {t('nav.loadingPlans', {}, { defaultValue: 'Loading plans…' })}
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
            const monthly = tier.prices.find((p) => p.period === 'month')
            const isCurrent = status?.category === tier.key
            const highlight = tier.key === 'pro'
            const blurb = PLAN_BLURBS[tier.key] ?? ''
            const highlights = PLAN_HIGHLIGHTS[tier.key] ?? []
            const ctaLabel = isCurrent
              ? t('nav.currentPlan', {}, { defaultValue: 'Current plan' })
              : tier.key === 'free'
                ? t(
                    'billing.downgradeCta',
                    { name: tier.name },
                    { defaultValue: 'Switch to {{name}}' },
                  )
                : t(
                    'billing.upgradeCta',
                    { name: tier.name },
                    { defaultValue: 'Upgrade to {{name}}' },
                  )
            return (
              <article
                key={tier.key}
                data-testid={`plan-${tier.key}`}
                className={cm.cn(
                  cm.cornerRadius('2xl'),
                  cm.sp('p', 6),
                  cm.borderWidth(),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  highlight
                    ? cm.cn(cm.shadow('2xl'), cm.textColor('white'))
                    : cm.cn(
                        cm.bgColor('surface-container-lowest'),
                        cm.borderColor('outline-variant'),
                      ),
                )}
                style={
                  highlight
                    ? {
                        background:
                          'linear-gradient(135deg, var(--daw-primary) 0%, var(--mol-color-primary-dark) 50%, var(--daw-secondary) 100%)',
                        borderColor: 'var(--daw-primary)',
                        boxShadow: '0 24px 64px rgba(139, 92, 246, 0.3)',
                      }
                    : undefined
                }
              >
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    highlight ? cm.textColor('white', 70) : cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(`billing.plan.${tier.key}.eyebrow`, {}, { defaultValue: 'Plan' })}
                </p>
                <h2
                  className={cm.cn(
                    cm.textSize('2xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.sp('mt', 1),
                    highlight ? cm.textColor('white') : cm.textColor('on-surface'),
                  )}
                >
                  {tier.name}
                </h2>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.lineHeight('relaxed'),
                    cm.sp('mt', 1),
                    highlight ? cm.textColor('white', 85) : cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(`billing.plan.${tier.key}.blurb`, {}, { defaultValue: blurb })}
                </p>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('baseline'),
                    cm.gap(1),
                    cm.sp('mt', 4),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('3xl'),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                      highlight ? cm.textColor('white') : cm.textColor('on-surface'),
                    )}
                  >
                    {monthly?.price ?? '—'}
                  </span>
                </div>
                <ul className={cm.cn(cm.sp('mt', 4), cm.spaceBetween(2, 'vertical'))}>
                  {highlights.map((h) => (
                    <li
                      key={h.key}
                      className={cm.cn(
                        cm.display('flex'),
                        cm.alignItems('start'),
                        cm.gap(2),
                        cm.textSize('sm'),
                        highlight ? cm.textColor('white') : cm.textColor('on-surface'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.sp('mt', 0.5))}
                        aria-hidden="true"
                      >
                        check_circle
                      </span>
                      {t(
                        `billing.plan.${tier.key}.highlight.${h.key}`,
                        {},
                        { defaultValue: h.defaultLabel },
                      )}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  data-testid={`checkout-${tier.key}`}
                  disabled={isCurrent || pendingKey !== null}
                  onClick={() => handleCheckout(monthly?.stripePriceId ?? null, tier.key)}
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('mt', 6),
                    cm.sp('px', 4),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('full'),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.transition('colors'),
                    cm.when({ on: 'disabled' }).opacity(60),
                    highlight
                      ? cm.cn(
                          cm.bgColor('surface'),
                          cm.textColor('on-surface'),
                          cm.when({ on: 'hover' }).bgColor('surface', 90),
                          cm.shadow('lg'),
                        )
                      : cm.cn(
                          cm.bgColor('surface-container'),
                          cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                          cm.textColor('on-surface'),
                        ),
                  )}
                >
                  {pendingKey === tier.key
                    ? t('billing.pending', {}, { defaultValue: 'Loading…' })
                    : ctaLabel}
                </button>
              </article>
            )
          })}
        </section>
      )}
    </div>
  )
}
