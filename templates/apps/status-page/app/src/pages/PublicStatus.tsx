import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { IncidentCard, type IncidentCardData } from '../components/IncidentCard.js'
import { ServiceRow, type ServiceRowData } from '../components/ServiceRow.js'
import type { ComponentStatus } from '../components/StatusPill.js'
import type { UptimeDay, UptimeDayStatus } from '../components/UptimeBar.js'
import { aggregateUptimePct, generateUptime90 } from '../lib/sampleUptime.js'
import { unwrapList } from '../lib/unwrap.js'

interface RawComponent {
  id: string
  name: string
  description?: string | null
  group?: string | null
  status: ComponentStatus
  monitor_url?: string | null
  uptime_pct_90?: number | null
}

interface RawIncident {
  id: string
  title: string
  message?: string | null
  impact: 'minor' | 'major' | 'critical' | 'maintenance'
  status: 'investigating' | 'identified' | 'monitoring' | 'resolved'
  affected_components?: string[]
  created_at: string
  resolved_at?: string | null
  latest_update?: {
    status: 'investigating' | 'identified' | 'monitoring' | 'resolved'
    message: string
    created_at: string
  } | null
}

const STATUS_RANK: Record<ComponentStatus, number> = {
  operational: 0,
  under_maintenance: 1,
  degraded_performance: 2,
  partial_outage: 3,
  major_outage: 4,
  unknown: -1,
}

/**
 * Aggregate status → the solid banner color (design-status-page-public-status:
 * one full-width band tinted by the worst current state). Values are theme
 * tokens — no raw hex in JSX.
 */
const BANNER_BG: Record<'all_operational' | ComponentStatus, string> = {
  get all_operational() {
    return getClassMap().bgColor({ var: '--color-status-operational' })
  },
  get operational() {
    return getClassMap().bgColor({ var: '--color-status-operational' })
  },
  get degraded_performance() {
    return getClassMap().bgColor({ var: '--color-status-degraded' })
  },
  get partial_outage() {
    return getClassMap().bgColor({ var: '--color-status-partial' })
  },
  get major_outage() {
    return getClassMap().bgColor({ var: '--color-status-major' })
  },
  get under_maintenance() {
    return getClassMap().bgColor({ var: '--color-status-maintenance' })
  },
  get unknown() {
    return getClassMap().bgColor({ var: '--color-status-unknown' })
  },
}

/** Daily uptime roll-up ranks (worst day wins the page-level strip). */
const DAY_RANK: Record<UptimeDayStatus, number> = {
  major: 5,
  partial: 4,
  degraded: 3,
  maintenance: 2,
  unknown: 1,
  operational: 0,
  empty: -1,
}

const DAY_BG: Record<UptimeDayStatus, string> = {
  get operational() {
    return getClassMap().bgColor({ var: '--color-status-operational' })
  },
  get degraded() {
    return getClassMap().bgColor({ var: '--color-status-degraded' })
  },
  get partial() {
    return getClassMap().bgColor({ var: '--color-status-partial' })
  },
  get major() {
    return getClassMap().bgColor({ var: '--color-status-major' })
  },
  get maintenance() {
    return getClassMap().bgColor({ var: '--color-status-maintenance' })
  },
  get unknown() {
    return getClassMap().bgColor({ var: '--color-status-unknown' })
  },
  get empty() {
    return getClassMap().bgColor('surface-container-highest')
  },
}

function aggregate(components: RawComponent[]): {
  aggregate: 'all_operational' | ComponentStatus
  operational: number
} {
  if (components.length === 0) return { aggregate: 'unknown', operational: 0 }
  let worst: ComponentStatus = 'operational'
  let operational = 0
  for (const c of components) {
    if (c.status === 'operational') operational += 1
    if (STATUS_RANK[c.status] > STATUS_RANK[worst]) worst = c.status
  }
  return { aggregate: worst === 'operational' ? 'all_operational' : worst, operational }
}

function fmtRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  const minutes = Math.max(0, Math.floor(ms / 60_000))
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export function PublicStatusPage() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const isAuthenticated = useIsAuthenticated()

  const [components, setComponents] = useState<RawComponent[]>([])
  const [incidents, setIncidents] = useState<RawIncident[]>([])
  const [loading, setLoading] = useState(true)
  const [subscribeEmail, setSubscribeEmail] = useState('')
  const [subscribeStatus, setSubscribeStatus] = useState<
    | { kind: 'idle' }
    | { kind: 'submitting' }
    | { kind: 'success'; message: string }
    | { kind: 'error'; message: string }
  >({ kind: 'idle' })
  const subscribeInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      http.get('/api/public/components').catch(() => ({ data: [] })),
      http.get('/api/public/incidents').catch(() => ({ data: [] })),
    ]).then(([cRes, iRes]) => {
      if (cancelled) return
      setComponents(unwrapList<RawComponent>(cRes))
      setIncidents(unwrapList<RawIncident>(iRes))
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [http])

  async function handleSubscribe(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const email = subscribeEmail.trim()
    if (!email) {
      setSubscribeStatus({
        kind: 'error',
        message: t(
          'publicStatus.subscribeMissing',
          {},
          { defaultValue: 'Enter an email to subscribe.' },
        ),
      })
      subscribeInputRef.current?.focus()
      return
    }
    setSubscribeStatus({ kind: 'submitting' })
    try {
      await http.post('/api/public/subscribers', {
        email,
        channel: 'email',
        notification_type: 'all',
      })
      track({ name: 'subscriber.added', properties: { channel: 'email', source: 'public' } })
      setSubscribeStatus({
        kind: 'success',
        message: t(
          'publicStatus.subscribeSuccess',
          { email },
          { defaultValue: 'Subscribed {{email}} — confirmation email on its way.' },
        ),
      })
      setSubscribeEmail('')
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      setSubscribeStatus({
        kind: 'error',
        message: t(
          'publicStatus.subscribeError',
          { error: message },
          { defaultValue: 'Could not subscribe: {{error}}' },
        ),
      })
    }
  }

  const services = useMemo<ServiceRowData[]>(() => {
    return components.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description ?? null,
      group: c.group ?? null,
      status: c.status,
      monitor_url: c.monitor_url ?? null,
      uptime90Days: generateUptime90(c.id, c.status === 'operational' ? 'operational' : 'degraded'),
      uptimePct90: c.uptime_pct_90 ?? null,
    }))
  }, [components])

  const totals = useMemo(() => aggregate(components), [components])

  const groupedServices = useMemo(() => {
    const groups = new Map<string, ServiceRowData[]>()
    for (const s of services) {
      const g = s.group || 'platform'
      if (!groups.has(g)) groups.set(g, [])
      groups.get(g)!.push(s)
    }
    return Array.from(groups.entries())
  }, [services])

  const activeIncidents = useMemo(
    () => incidents.filter((i) => i.status !== 'resolved').slice(0, 4),
    [incidents],
  )

  const recentIncidents = useMemo(
    () => incidents.filter((i) => i.status === 'resolved').slice(0, 4),
    [incidents],
  )

  const overallUptime = useMemo(() => {
    if (services.length === 0) return null
    const days = services.flatMap((s) => s.uptime90Days ?? [])
    return aggregateUptimePct(days)
  }, [services])

  // Page-level 90-day strip: per calendar day, the WORST status across all
  // services wins the bar (design: mostly-tall emerald strip with the
  // occasional shorted degraded/major day).
  const uptimeDays = useMemo<UptimeDay[]>(() => {
    const perService = services.map((s) => s.uptime90Days ?? []).filter((d) => d.length > 0)
    if (perService.length === 0) return []
    const len = Math.max(...perService.map((d) => d.length))
    const out: UptimeDay[] = []
    for (let i = 0; i < len; i++) {
      let worst: UptimeDayStatus = 'empty'
      for (const days of perService) {
        const day = days[i]
        if (!day) continue
        if (DAY_RANK[day.status] > DAY_RANK[worst]) worst = day.status
      }
      out.push({ date: perService[0][i]?.date ?? `day-${i}`, status: worst })
    }
    return out
  }, [services])

  const lastUpdatedAt = incidents[0]?.latest_update?.created_at ?? incidents[0]?.created_at ?? null
  const isAllOperational =
    totals.aggregate === 'all_operational' || totals.aggregate === 'operational'

  return (
    <div
      className={cm.cn(cm.minH('screen'), cm.antialiased, cm.fontFamily('body'))}
      style={{ backgroundColor: 'var(--mol-color-background)', color: 'var(--mol-color-text)' }}
      data-mol-id="page-public-status"
    >
      {/* Visually-hidden H1: the visible headline lives in the status banner,
          so without this the heading outline would skip level 1. */}
      <h1 className={cm.srOnly}>
        {t('publicStatus.pageTitle', { app: APP_NAME }, { defaultValue: '{{app}} status page' })}
      </h1>

      {/* Top nav bar */}
      <nav
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(50),
          cm.bgColor('surface', 80),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
        )}
        style={{ borderColor: 'var(--color-border-card)' }}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.sp('px', 6),
            cm.sp('py', 4),
            cm.flex({ align: 'center', justify: 'between' }),
            cm.mxAuto,
          )}
        >
          <Link to="/" className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
            <BrandWordmark as="span" />
            <span
              className={cm.cn(
                cm.sp('ml', 2),
                cm.display('hidden'),
                cm.when({ from: 'md' }).display('inline'),
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {APP_TAGLINE}
            </span>
          </Link>
          <div className={cm.flex({ align: 'center', gap: 'md' })}>
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.fontFamily('mono'),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.bgColor({ var: '--color-status-operational' }),
                  cm.textColor({ var: '--color-on-status-operational' }),
                  'shadow-cta-status',
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
              >
                {t('common.goToDashboard', {}, { defaultValue: 'Go to Dashboard' })}
              </Link>
            ) : (
              <Link
                to="/login"
                className={cm.cn(
                  // Inline padding gives the text link a ~40px tall tap
                  // target on touch screens without changing its visual size.
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.sp('px', 2),
                  cm.sp('py', 2),
                  cm.sp('my', -2),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.transition('colors'),
                )}
              >
                {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
              </Link>
            )}
            <a
              href="#subscribe"
              data-mol-id="nav-subscribe"
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.fontFamily('mono'),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor({ var: '--color-status-operational' }),
                cm.textColor({ var: '--color-status-operational' }),
                cm.when({ on: 'hover' }).bgColor({ var: '--color-status-operational' }, 10),
                cm.transition('colors'),
              )}
            >
              {t('publicStatus.subscribe', {}, { defaultValue: 'Subscribe' })}
            </a>
          </div>
        </div>
      </nav>

      {/* Full-width status banner — the design's signature element. Solid
          band tinted by the worst current state, dark ink, pulsing dot. */}
      <div
        className={cm.cn(
          cm.w('full'),
          cm.sp('px', 6),
          cm.sp('py', 4),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.gap(3),
          BANNER_BG[totals.aggregate],
          cm.textColor({ var: '--color-banner-ink' }),
        )}
        data-mol-id="status-banner"
        role="status"
      >
        <span
          className={cm.cn(
            cm.w(3),
            cm.h(3),
            cm.cornerRadius('full'),
            cm.bgColor({ var: '--color-banner-ink' }),
            !isAllOperational && cm.animation('pulse'),
          )}
          aria-hidden="true"
        />
        <h2
          className={cm.cn(cm.fontFamily('headline'), cm.fontWeight('semibold'), cm.textSize('lg'))}
        >
          {isAllOperational
            ? t(
                'statusOverviewCard.allOperational',
                {},
                { defaultValue: 'All systems operational' },
              )
            : totals.aggregate === 'under_maintenance'
              ? t(
                  'statusOverviewCard.maintenance',
                  {},
                  { defaultValue: 'Scheduled maintenance in progress' },
                )
              : t(
                  'statusOverviewCard.issuesDetected',
                  {},
                  { defaultValue: 'Some systems are experiencing issues' },
                )}
        </h2>
      </div>

      <main
        className={cm.cn(
          cm.w('full'),
          cm.maxW({ px: 960 }),
          cm.mxAuto,
          cm.sp('px', 6),
          cm.sp('py', 12),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.gap(12),
        )}
      >
        {loading ? (
          <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('publicStatus.loading', {}, { defaultValue: 'Loading service health…' })}
          </p>
        ) : (
          <>
            {/* Metric summary row — the design's divided 4-up stat strip */}
            <div
              className={cm.cn(
                cm.cornerRadius('lg'),
                cm.sp('p', 5),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.when({ from: 'md' }).flexDirection('row'),
                cm.justifyContent('between'),
                cm.alignItems('center'),
                cm.bgColor('surface-container'),
                cm.borderWidth(),
                cm.divider('y'),
                cm.when({ from: 'md' }).divider('y', 0),
                cm.when({ from: 'md' }).divider('x'),
              )}
              style={{ borderColor: 'var(--color-border-card)' }}
              data-mol-id="status-metrics"
            >
              <div
                className={cm.cn(
                  cm.flexFactor(1),
                  cm.textAlign('center'),
                  cm.sp('py', 4),
                  cm.when({ from: 'md' }).sp('py', 0),
                )}
              >
                <div
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.fontWeight('bold'),
                    cm.textSize('2xl'),
                    cm.sp('mb', 1),
                  )}
                >
                  {overallUptime != null ? `${overallUptime.toFixed(2)}%` : '—'}
                </div>
                <div className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t('statusOverviewCard.uptime90', {}, { defaultValue: '90-day uptime' })}
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.flexFactor(1),
                  cm.textAlign('center'),
                  cm.sp('py', 4),
                  cm.when({ from: 'md' }).sp('py', 0),
                )}
              >
                <div
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.fontWeight('bold'),
                    cm.textSize('2xl'),
                    cm.sp('mb', 1),
                  )}
                >
                  {services.length}
                </div>
                <div className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t('publicStatus.metrics.components', {}, { defaultValue: 'Components' })}
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.flexFactor(1),
                  cm.textAlign('center'),
                  cm.sp('py', 4),
                  cm.when({ from: 'md' }).sp('py', 0),
                )}
              >
                <div
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.fontWeight('bold'),
                    cm.textSize('2xl'),
                    cm.sp('mb', 1),
                  )}
                >
                  {totals.operational}
                  <span className={cm.cn(cm.opacity(50))}>/{services.length}</span>
                </div>
                <div className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t('statusOverviewCard.servicesUp', {}, { defaultValue: 'Services up' })}
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.flexFactor(1),
                  cm.textAlign('center'),
                  cm.sp('py', 4),
                  cm.when({ from: 'md' }).sp('py', 0),
                )}
              >
                <div
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.fontWeight('bold'),
                    cm.textSize('2xl'),
                    cm.sp('mb', 1),
                  )}
                >
                  {lastUpdatedAt ? fmtRelative(lastUpdatedAt) : '—'}
                </div>
                <div className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t('statusOverviewCard.lastIncident', {}, { defaultValue: 'Last update' })}
                </div>
              </div>
            </div>

            {/* 90-day uptime strip — mostly-tall emerald bars, shorted on
                degraded/major days, "90 days ago → Today" rail labels */}
            {uptimeDays.length > 0 ? (
              <section className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(4))}>
                <div className={cm.cn(cm.flex({ align: 'end', justify: 'between' }))}>
                  <h2
                    className={cm.cn(
                      cm.fontFamily('headline'),
                      cm.fontWeight('semibold'),
                      cm.textSize('lg'),
                    )}
                  >
                    {t('publicStatus.uptime.heading', {}, { defaultValue: '90-Day Uptime' })}
                  </h2>
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.fontWeight('bold'),
                      cm.textSize('lg'),
                    )}
                  >
                    {overallUptime != null ? `${overallUptime.toFixed(2)}%` : '—'}
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.h({ px: 34 }),
                    cm.display('flex'),
                    cm.gap({ px: 2 }),
                    cm.alignItems('end'),
                    cm.w('full'),
                  )}
                >
                  {uptimeDays.map((day) => (
                    <div
                      key={day.date}
                      className={cm.cn(
                        cm.w({ px: 3 }),
                        cm.cornerRadius('sm'),
                        cm.flexGrow(),
                        cm.opacity(80),
                        cm.when({ on: 'hover' }).opacity(100),
                        cm.transition('opacity'),
                        DAY_BG[day.status],
                        day.status === 'major'
                          ? cm.h('1/2')
                          : day.status === 'degraded' || day.status === 'partial'
                            ? cm.h('4/5')
                            : cm.h('full'),
                      )}
                      title={day.date}
                    />
                  ))}
                </div>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.justifyContent('between'),
                    cm.fontFamily('mono'),
                    cm.textSize('xs'),
                    cm.textTransform('uppercase'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span>
                    {t('publicStatus.uptime.daysAgo', {}, { defaultValue: '90 days ago' })}
                  </span>
                  <span>{t('publicStatus.uptime.today', {}, { defaultValue: 'Today' })}</span>
                </div>
              </section>
            ) : null}

            {/* Active incidents */}
            {activeIncidents.length > 0 ? (
              <section className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(4))}>
                <header
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mb', 2),
                  )}
                >
                  <h2
                    className={cm.cn(
                      cm.fontFamily('headline'),
                      cm.fontWeight('semibold'),
                      cm.textSize('xl'),
                    )}
                  >
                    {t('publicStatus.activeHeading', {}, { defaultValue: 'Active incidents' })}
                  </h2>
                  <Link
                    to="/incidents"
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('primary'),
                      cm.when({ on: 'hover' }).opacity(80),
                    )}
                  >
                    {t('common.viewAllArrow', {}, { defaultValue: 'View all →' })}
                  </Link>
                </header>
                <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
                  {activeIncidents.map((i) => (
                    <li key={i.id}>
                      <IncidentCard incident={i as IncidentCardData} linked={false} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {/* Component status by group */}
            <section className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(6))}>
              <header>
                <h2
                  className={cm.cn(
                    cm.fontFamily('headline'),
                    cm.fontWeight('semibold'),
                    cm.textSize('xl'),
                  )}
                >
                  {t('publicStatus.servicesHeading', {}, { defaultValue: 'Components & services' })}
                </h2>
              </header>
              <div className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(6))}>
                {groupedServices.map(([group, list]) => (
                  <section
                    key={group}
                    className={cm.cn(
                      cm.cornerRadius('lg'),
                      cm.overflow('hidden'),
                      cm.borderWidth(),
                      cm.borderColor({ var: '--color-border-card' }),
                      cm.bgColor({ var: '--color-surface-card' }),
                    )}
                  >
                    <header
                      className={cm.cn(
                        cm.sp('px', 5),
                        cm.sp('py', 3),
                        cm.borderWidth(undefined, 'bottom'),
                        cm.fontFamily('mono'),
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                        cm.bgColor('surface-container', 50),
                      )}
                      style={{ borderColor: 'var(--color-border-card)' }}
                    >
                      {t(
                        `publicStatus.group.${group}`,
                        { count: list.length },
                        { defaultValue: '{{count}} ' + group + ' services' },
                      )}
                    </header>
                    <ul className={cm.cn(cm.sp('p', 3), cm.spaceBetween(3, 'vertical'))}>
                      {list.map((s) => (
                        <li key={s.id}>
                          <ServiceRow service={s} linked={false} />
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </section>

            {/* Recent resolved incidents */}
            {recentIncidents.length > 0 ? (
              <section className={cm.cn(cm.display('flex'), cm.flexDirection('col'), cm.gap(4))}>
                <header>
                  <h2
                    className={cm.cn(
                      cm.fontFamily('headline'),
                      cm.fontWeight('semibold'),
                      cm.textSize('xl'),
                    )}
                  >
                    {t('publicStatus.recentHeading', {}, { defaultValue: 'Recently resolved' })}
                  </h2>
                </header>
                <ul
                  className={cm.cn(
                    cm.display('grid'),
                    cm.gap(3),
                    cm.gridColumns(1),
                    cm.when({ from: 'lg' }).gridColumns(2),
                  )}
                >
                  {recentIncidents.map((i) => (
                    <li key={i.id}>
                      <IncidentCard incident={i as IncidentCardData} linked={false} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {/* Subscribe panel — the design's flat bordered widget */}
            <section
              id="subscribe"
              className={cm.cn(
                cm.cornerRadius('lg'),
                cm.sp('p', 8),
                cm.borderWidth(),
                cm.borderColor({ var: '--color-border-card' }),
                cm.bgColor('surface-container'),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.when({ from: 'md' }).flexDirection('row'),
                cm.gap(8),
                cm.alignItems('center'),
                cm.justifyContent('between'),
              )}
            >
              <div
                className={cm.cn(
                  cm.flexFactor(1),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.gap(2),
                )}
              >
                <h2
                  className={cm.cn(
                    cm.fontFamily('headline'),
                    cm.fontWeight('semibold'),
                    cm.textSize('xl'),
                  )}
                >
                  {t(
                    'publicStatus.subscribeHeading',
                    {},
                    { defaultValue: 'Get every status change as it happens.' },
                  )}
                </h2>
                <p
                  className={cm.cn(
                    cm.maxW('xl'),
                    cm.textColor('on-surface-variant'),
                    cm.textSize('sm'),
                  )}
                >
                  {t(
                    'publicStatus.subscribeBody',
                    {},
                    {
                      defaultValue:
                        'Email, SMS, webhooks, RSS — pick the channel your runbook reads. Per-component subscriptions keep the noise to a minimum.',
                    },
                  )}
                </p>
              </div>
              <form
                onSubmit={handleSubscribe}
                aria-label={t(
                  'publicStatus.subscribeFormAria',
                  {},
                  { defaultValue: 'Subscribe to status updates' },
                )}
                className={cm.cn(
                  cm.w('full'),
                  cm.when({ from: 'md' }).w('auto'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.when({ from: 'sm' }).flexDirection('row'),
                  cm.gap(3),
                )}
              >
                <label className={cm.cn(cm.srOnly)} htmlFor="public-subscribe-email">
                  {t('auth.emailAddress', {}, { defaultValue: 'Email address' })}
                </label>
                <input
                  id="public-subscribe-email"
                  data-testid="public-subscribe-email"
                  ref={subscribeInputRef}
                  type="email"
                  required
                  autoComplete="email"
                  value={subscribeEmail}
                  onChange={(e) => setSubscribeEmail(e.target.value)}
                  placeholder={t(
                    'publicStatus.subscribePlaceholder',
                    {},
                    { defaultValue: 'you@team.example' },
                  )}
                  className={cm.cn(
                    cm.flexFactor(1),
                    cm.when({ from: 'md' }).w(64),
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.cornerRadius('lg'),
                    cm.fontFamily('mono'),
                    cm.textSize('sm'),
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--color-border-card' }),
                    cm.textColor('on-surface'),
                    cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor({ var: '--color-status-operational' }),
                  )}
                  disabled={subscribeStatus.kind === 'submitting'}
                />
                <button
                  type="submit"
                  data-testid="public-subscribe-submit"
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.cornerRadius('lg'),
                    cm.fontFamily('headline'),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.bgColor({ var: '--color-status-operational' }),
                    cm.textColor({ var: '--color-on-status-operational' }),
                    'shadow-cta-status',
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.gap(2),
                    cm.whiteSpace('nowrap'),
                  )}
                  disabled={subscribeStatus.kind === 'submitting'}
                >
                  {subscribeStatus.kind === 'submitting'
                    ? t('publicStatus.subscribeSubmitting', {}, { defaultValue: 'Subscribing…' })
                    : t('publicStatus.subscribeCta', {}, { defaultValue: 'Subscribe' })}
                </button>
              </form>
              {subscribeStatus.kind === 'success' ? (
                <p
                  data-testid="public-subscribe-success"
                  role="status"
                  aria-live="polite"
                  className={cm.cn(
                    cm.sp('mt', 3),
                    cm.textSize('sm'),
                    cm.fontFamily('mono'),
                    cm.w('full'),
                    cm.textColor({ var: '--color-link-hover' }),
                  )}
                >
                  {subscribeStatus.message}
                </p>
              ) : null}
              {subscribeStatus.kind === 'error' ? (
                <p
                  data-testid="public-subscribe-error"
                  role="alert"
                  className={cm.cn(
                    cm.sp('mt', 3),
                    cm.textSize('sm'),
                    cm.fontFamily('mono'),
                    cm.textColor({ var: '--color-auth-error-text' }),
                  )}
                >
                  {subscribeStatus.message}
                </p>
              ) : null}
            </section>
          </>
        )}
      </main>

      <footer
        className={cm.cn(cm.borderWidth(undefined, 'top'))}
        style={{
          borderColor: 'var(--color-border-card)',
          color: 'var(--color-text-muted)' /* solid slate-400 — 6.9:1 on #0b1120 */,
        }}
      >
        <div
          className={cm.cn(
            cm.maxW('7xl'),
            cm.mxAuto,
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.flex({ direction: 'col', gap: 'md' }),
            cm.when({ from: 'md' }).flexDirection('row'),
            cm.when({ from: 'md' }).justifyContent('between'),
            cm.when({ from: 'md' }).alignItems('center'),
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          <p>
            {t(
              'publicStatus.footer',
              { year: new Date().getFullYear(), app: APP_NAME },
              { defaultValue: '© {{year}} {{app}}' },
            )}
            {' — Built with '}
            <a
              href="https://molecule.dev"
              target="_blank"
              rel="noopener noreferrer"
              className={cm.cn(
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.fontWeight('bold'),
                cm.textTransform('normal'),
                cm.letterSpacing('normal'),
              )}
            >
              Molecule.dev
            </a>
          </p>
          <nav className={cm.cn(cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }))}>
            <Link
              to="/about"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('nav.about', {}, { defaultValue: 'About' })}
            </Link>
            <Link
              to="/privacy"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
            </Link>
            <Link
              to="/terms"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('nav.terms', {}, { defaultValue: 'Terms' })}
            </Link>
            <a
              href="#subscribe"
              className={cm.cn(
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('publicStatus.subscribe', {}, { defaultValue: 'Subscribe' })}
            </a>
          </nav>
        </div>
      </footer>
    </div>
  )
}
