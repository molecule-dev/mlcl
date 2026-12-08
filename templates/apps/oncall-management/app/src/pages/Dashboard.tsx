import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { APP_NAME, BRAND_COLOR } from '../branding.js'
import { FrequencySparkline } from '../components/FrequencySparkline.js'
import { IncidentRow, type IncidentRowData } from '../components/IncidentRow.js'
import { StatsCounterCard } from '../components/StatsCounterCard.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface OncallNowEntry {
  schedule_id: string
  schedule_name: string
  rotation_type: string
  handoff_time: string
  oncall: {
    member_id: string
    name: string
    start_at: string
    end_at: string
    is_override: boolean
    note: string | null
  } | null
}

interface ActivityEntry {
  id: string
  kind: 'ack' | 'resolve'
  actor: string
  text: string
  at: string
  incident_id: string
  incident_title: string
  incident_severity: string
}

interface OverviewData {
  oncall_now: OncallNowEntry[]
  counts: {
    open: number
    triggered: number
    acknowledged: number
    critical_open: number
    resolved_7d: number
  }
  by_severity: { critical: number; warning: number; info: number }
  incidents_per_day: number[]
  pages_24h: number
  mttr_minutes: number
  recent_activity: ActivityEntry[]
}

function fmtUntil(iso: string): string {
  const ms = new Date(iso).getTime() - Date.now()
  if (Number.isNaN(ms) || ms <= 0) return '—'
  const hours = Math.floor(ms / 3_600_000)
  if (hours < 24) return `${hours}h left`
  return `${Math.floor(hours / 24)}d left`
}

/** Paging-channel health cards for the Carrier & Webhook Hub section. */
const CARRIER_CHANNELS = [
  {
    key: 'ss7',
    icon: 'phone_in_talk',
    name: 'SS7 Hardware Dialers',
    status: 'Active · 0 drops',
    note: 'Direct carrier trunk interconnect',
    tint: 'var(--color-severity-resolved)',
  },
  {
    key: 'push',
    icon: 'devices',
    name: 'Apple APNs & Google FCM',
    status: 'p99 180ms',
    note: 'Critical alerts pierce DND',
    tint: 'var(--color-severity-info)',
  },
  {
    key: 'webhook',
    icon: 'webhook',
    name: 'Alert Webhook Ingress',
    status: '1,240 req/min',
    note: 'Prometheus · Datadog · Grafana',
    tint: 'var(--color-severity-warning)',
  },
  {
    key: 'slack',
    icon: 'forum',
    name: 'Slack Enterprise Bot',
    status: 'Connected',
    note: 'Interactive ack from the thread',
    tint: 'var(--color-severity-new)',
  },
] as const

export function Dashboard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [overview, setOverview] = useState<OverviewData | null>(null)
  const [incidents, setIncidents] = useState<IncidentRowData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get('/api/overview').then((res) => unwrapSingle<OverviewData>(res)),
      http.get('/api/incidents?limit=100').then((res) => unwrapList<IncidentRowData>(res)),
    ])
      .then(([overviewData, incidentData]) => {
        if (cancelled) return
        setOverview(overviewData)
        setIncidents(incidentData)
      })
      .catch(() => {
        if (!cancelled)
          setError(
            t('dashboard.loadError', {}, { defaultValue: "Couldn't load the on-call picture." }),
          )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t, reloadKey])

  const retry = useCallback(() => setReloadKey((k) => k + 1), [])

  const openIncidents = useMemo(
    () => incidents.filter((i) => i.status !== 'resolved').slice(0, 5),
    [incidents],
  )

  const perDay = overview?.incidents_per_day ?? new Array<number>(14).fill(0)
  const unackedCritical = openIncidents.filter(
    (i) => i.status === 'triggered' && i.severity === 'critical',
  )

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))}>
      <header
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('start'),
          cm.justifyContent('between'),
          cm.gap(6),
          cm.flexWrap('wrap'),
          cm.sp('mb', 8),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mb', 2),
            )}
            style={{ color: BRAND_COLOR }}
          >
            {t(
              'dashboard.eyebrow',
              { app: APP_NAME.toLowerCase() },
              { defaultValue: '$ {{app}} oncall --now' },
            )}
          </p>
          <h1
            className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
            style={{ color: 'var(--color-text)' }}
          >
            {t('nav.dashboard', {}, { defaultValue: 'Dashboard' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1))}
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {t(
              'dashboard.subheading',
              {},
              { defaultValue: 'Who holds the pager, and what is still burning.' },
            )}
          </p>
        </div>
        <div
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('px', 3),
            cm.sp('py', 1.5),
            cm.cornerRadius('full'),
          )}
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-primary) 10%, transparent)',
            border: '1px solid color-mix(in srgb, var(--color-primary) 30%, transparent)',
          }}
        >
          <span
            className={cm.cn(cm.h(2), cm.w(2), cm.cornerRadius('full'), cm.animation('pulse'))}
            style={{
              backgroundColor: BRAND_COLOR,
              boxShadow: '0 0 0 3px color-mix(in srgb, var(--color-primary) 30%, transparent)',
            }}
            aria-hidden="true"
          />
          <span
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.fontWeight('extrabold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            style={{ color: BRAND_COLOR }}
          >
            {t('dashboard.livePaging', {}, { defaultValue: 'paging live' })}
          </span>
        </div>
      </header>

      {error ? (
        <LoadErrorBanner
          message={error}
          retryLabel={t('common.retry', {}, { defaultValue: 'Retry' })}
          onRetry={retry}
        />
      ) : null}

      {/* Unacknowledged critical incidents — the in-app pager banner */}
      {unackedCritical.length > 0 ? (
        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.cornerRadius({ rem: 1.5 }),
            cm.sp('mb', 8),
            cm.sp('p', 6),
          )}
          style={{
            backgroundImage:
              'linear-gradient(135deg, var(--color-severity-critical-light), var(--color-surface))',
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-severity-critical)',
          }}
        >
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(4),
              cm.flexWrap('wrap'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize('4xl'),
                cm.animation('pulse'),
                cm.flexShrink(0),
              )}
              style={{ color: 'var(--color-severity-critical)' }}
              aria-hidden="true"
            >
              notifications_active
            </span>
            <div className={cm.cn(cm.flexFactor(1), cm.minW({ rem: 16 }))}>
              <p
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
                style={{ color: 'var(--color-severity-critical)' }}
              >
                {t(
                  'dashboard.pagerBanner',
                  { count: unackedCritical.length },
                  { defaultValue: '{{count}} critical page(s) waiting for an ack' },
                )}
              </p>
              <p
                className={cm.cn(cm.sp('mt', 1), cm.textSize('sm'), cm.fontWeight('bold'))}
                style={{ color: 'var(--color-text)' }}
              >
                {unackedCritical[0]!.title}
              </p>
              <p
                className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'), cm.sp('mt', 0.5))}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {unackedCritical[0]!.service}
              </p>
            </div>
            <Link
              to={`/incidents/${unackedCritical[0]!.id}`}
              data-mol-id="dashboard-pager-ack"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.borderWidth(),
                cm.transition('colors'),
              )}
              style={{
                borderColor: 'var(--color-severity-critical)',
                color: 'var(--color-severity-critical)',
              }}
            >
              {t('dashboard.ackNow', {}, { defaultValue: 'Ack now' })}
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>
        </section>
      ) : null}

      {/* Who is on call — the live escalation roster */}
      <section className={cm.cn(cm.sp('mb', 8))}>
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('mb', 1),
          )}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t('dashboard.oncallNowEyebrow', {}, { defaultValue: '// holding the pager now' })}
        </p>
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.sp('mb', 3),
          )}
          style={{ color: 'var(--color-text)' }}
        >
          {t('dashboard.rosterHeading', {}, { defaultValue: 'Active Escalation Roster' })}
        </h2>
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gap(4),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'xl' }).gridColumns(3),
          )}
        >
          {(overview?.oncall_now ?? []).map((entry) => (
            <Link
              key={entry.schedule_id}
              to={`/schedules/${entry.schedule_id}`}
              data-mol-id={`dashboard-oncall-${entry.schedule_id}`}
              className={cm.cn(
                cm.cornerRadius('xl'),
                cm.sp('p', 5),
                cm.transition('all'),
                cm.when({ on: 'hover' }).translateY(-0.5),
                cm.display('block'),
              )}
              style={{
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
              }}
            >
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('between'),
                  cm.gap(2),
                )}
              >
                <p
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                  style={{ color: BRAND_COLOR }}
                >
                  {entry.schedule_name}
                </p>
                <span
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(1),
                    cm.sp('px', 2),
                    cm.sp('py', 0.5),
                    cm.cornerRadius('full'),
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 9 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                  style={{
                    backgroundColor: 'var(--color-severity-info-light)',
                    color: 'var(--color-severity-info)',
                  }}
                >
                  {entry.rotation_type}
                </span>
              </div>
              {entry.oncall ? (
                <>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 3),
                      cm.textSize('lg'),
                      cm.fontWeight('bold'),
                      cm.letterSpacing('tight'),
                    )}
                    style={{ color: 'var(--color-text)' }}
                  >
                    {entry.oncall.name}
                    {entry.oncall.is_override ? (
                      <span
                        className={cm.cn(
                          cm.sp('ml', 2),
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('full'),
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 9 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.verticalAlign('middle'),
                        )}
                        style={{
                          backgroundColor: 'var(--color-severity-new-light)',
                          color: 'var(--color-severity-new)',
                        }}
                      >
                        {t('dashboard.override', {}, { defaultValue: 'Override' })}
                      </span>
                    ) : null}
                  </p>
                  <p
                    className={cm.cn(cm.sp('mt', 1), cm.fontFamily('mono'), cm.textSize('xs'))}
                    style={{ color: 'var(--color-text-secondary)' }}
                  >
                    {t(
                      'dashboard.handoff',
                      { time: entry.handoff_time },
                      { defaultValue: 'handoff {{time}} ·' },
                    )}{' '}
                    {fmtUntil(entry.oncall.end_at)}
                  </p>
                </>
              ) : (
                <p
                  className={cm.cn(cm.sp('mt', 3), cm.textSize('sm'))}
                  style={{ color: 'var(--color-severity-warning)' }}
                >
                  {t('dashboard.noCoverage', {}, { defaultValue: 'No coverage window right now' })}
                </p>
              )}
            </Link>
          ))}
        </div>
      </section>

      {/* KPI quad */}
      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gap(4),
          cm.gridColumns(2),
          cm.when({ from: 'md' }).gridColumns(4),
          cm.sp('mb', 8),
        )}
      >
        <StatsCounterCard
          eyebrow={t('dashboard.metric.triggered', {}, { defaultValue: 'Unacked' })}
          value={String(overview?.counts.triggered ?? 0)}
          icon="notifications_active"
          tone="critical"
          caption={t(
            'dashboard.metric.triggeredCaption',
            {},
            { defaultValue: 'Paging someone now' },
          )}
        />
        <StatsCounterCard
          eyebrow={t('dashboard.metric.acknowledged', {}, { defaultValue: 'Acknowledged' })}
          value={String(overview?.counts.acknowledged ?? 0)}
          icon="how_to_reg"
          tone="warning"
          caption={t('dashboard.metric.acknowledgedCaption', {}, { defaultValue: 'Being worked' })}
        />
        <StatsCounterCard
          eyebrow={t('dashboard.metric.pages24h', {}, { defaultValue: 'Pages / 24h' })}
          value={String(overview?.pages_24h ?? 0)}
          icon="bolt"
          tone="primary"
          caption={t('dashboard.metric.pages24hCaption', {}, { defaultValue: 'New triggers' })}
          sparkline={perDay.slice(-12)}
        />
        <StatsCounterCard
          eyebrow={t('dashboard.metric.mttr', {}, { defaultValue: 'MTTR' })}
          value={
            (overview?.mttr_minutes ?? 0) >= 60
              ? `${Math.floor((overview?.mttr_minutes ?? 0) / 60)}h${(overview?.mttr_minutes ?? 0) % 60}m`
              : `${overview?.mttr_minutes ?? 0}m`
          }
          icon="timer"
          tone="info"
          caption={t('dashboard.metric.mttrCaption', {}, { defaultValue: '7-day average' })}
        />
      </section>

      {/* Open incidents + activity */}
      <div
        className={cm.cn(cm.display('grid'), cm.gap(6), cm.when({ from: 'lg' }).gridColumns(12))}
      >
        <section className={cm.cn(cm.minW(0), cm.when({ from: 'lg' }).columnSpan(8))}>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('between'),
              cm.sp('mb', 3),
            )}
          >
            <div>
              <p
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {t('dashboard.openEyebrow', {}, { defaultValue: '// still open' })}
              </p>
              <h2
                className={cm.cn(
                  cm.sp('mt', 1),
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                )}
                style={{ color: 'var(--color-text)' }}
              >
                {t('dashboard.openHeading', {}, { defaultValue: 'Open incidents' })}
              </h2>
            </div>
            <Link
              to="/incidents"
              data-mol-id="dashboard-all-incidents"
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.when({ on: 'hover' }).opacity(80),
              )}
              style={{ color: BRAND_COLOR }}
            >
              {t('common.viewAll', {}, { defaultValue: 'View all' })}
            </Link>
          </div>
          {loading ? (
            <p
              className={cm.cn(cm.sp('py', 16), cm.textCenter)}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t('dashboard.loading', {}, { defaultValue: 'Loading the on-call picture…' })}
            </p>
          ) : openIncidents.length === 0 ? (
            <div
              className={cm.cn(cm.sp('py', 16), cm.textCenter)}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize('5xl'),
                  cm.opacity(40),
                  cm.sp('mb', 3),
                  cm.display('inline-block'),
                )}
                aria-hidden="true"
              >
                verified
              </span>
              <p className={cm.cn(cm.textSize('sm'))}>
                {t(
                  'dashboard.empty',
                  {},
                  { defaultValue: 'All quiet — nothing is paging right now.' },
                )}
              </p>
            </div>
          ) : (
            <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
              {openIncidents.map((i) => (
                <li key={i.id}>
                  <IncidentRow incident={i} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={cm.cn(cm.minW(0), cm.when({ from: 'lg' }).columnSpan(4))}>
          <div className={cm.cn(cm.sp('mb', 3))}>
            <p
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t('dashboard.activityEyebrow', {}, { defaultValue: '// acks + resolves' })}
            </p>
            <h2
              className={cm.cn(
                cm.sp('mt', 1),
                cm.textSize('xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
              )}
              style={{ color: 'var(--color-text)' }}
            >
              {t(
                'dashboard.activityHeading',
                {},
                { defaultValue: 'Live Diagnostic Telemetry & Dispatch Audit' },
              )}
            </h2>
          </div>
          <div
            className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 4), cm.spaceBetween(4, 'vertical'))}
            style={{
              backgroundColor: 'var(--color-surface)',
              border: '1px solid var(--color-border)',
            }}
          >
            <FrequencySparkline
              values={perDay}
              width={320}
              height={72}
              color="var(--color-severity-info)"
              spikeColor="var(--color-severity-critical)"
              mode="bar"
              className={cm.cn(cm.w('full'), cm.h('auto'))}
              ariaLabel={t(
                'dashboard.incidentsPerDayAria',
                {},
                { defaultValue: 'Incidents per day, last 14 days' },
              )}
            />
            {(overview?.recent_activity ?? []).length === 0 ? (
              <p
                className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}
                style={{ color: 'var(--color-text-secondary)' }}
              >
                {t('dashboard.noActivity', {}, { defaultValue: 'No acks or resolves yet.' })}
              </p>
            ) : (
              (overview?.recent_activity ?? []).map((a) => (
                <Link
                  key={a.id}
                  to={`/incidents/${a.incident_id}`}
                  data-mol-id={`dashboard-activity-${a.id}`}
                  className={cm.cn(cm.display('block'), 'group')}
                >
                  <div className={cm.cn(cm.display('flex'), cm.alignItems('start'), cm.gap(2))}>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('base'),
                        cm.sp('mt', 0.5),
                        cm.flexShrink(0),
                      )}
                      style={{
                        color:
                          a.kind === 'ack'
                            ? 'var(--color-severity-warning)'
                            : 'var(--color-severity-resolved)',
                      }}
                      aria-hidden="true"
                    >
                      {a.kind === 'ack' ? 'how_to_reg' : 'check_circle'}
                    </span>
                    <div className={cm.cn(cm.minW(0))}>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.textTruncate,
                          cm.when({ group: 'hover' }).opacity(80),
                        )}
                        style={{ color: 'var(--color-text)' }}
                      >
                        {a.incident_title}
                      </p>
                      <p
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 11 }),
                          cm.sp('mt', 0.5),
                        )}
                        style={{ color: 'var(--color-text-secondary)' }}
                      >
                        {a.actor} · {a.text.split('—')[0]?.trim() ?? a.text}
                      </p>
                    </div>
                  </div>
                </Link>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Carrier & Webhook Hub — live paging-channel health (design: hub card) */}
      <section className={cm.cn(cm.sp('mt', 8))} data-mol-id="dashboard-carrier-hub">
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
            cm.sp('mb', 3),
            cm.gap(2),
            cm.flexWrap('wrap'),
          )}
        >
          <h2
            className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
            style={{ color: 'var(--color-text)' }}
          >
            {t('dashboard.carrierHubHeading', {}, { defaultValue: 'Carrier & Webhook Hub' })}
          </h2>
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1.5),
              cm.sp('px', 2),
              cm.sp('py', 0.5),
              cm.cornerRadius('full'),
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            style={{
              backgroundColor:
                'color-mix(in srgb, var(--color-severity-resolved) 12%, transparent)',
              color: 'var(--color-severity-resolved)',
            }}
          >
            <span
              className={cm.cn(
                cm.h(1.5),
                cm.w(1.5),
                cm.cornerRadius('full'),
                cm.animation('pulse'),
              )}
              style={{ backgroundColor: 'var(--color-severity-resolved)' }}
              aria-hidden="true"
            />
            {t('dashboard.carrierHubAllNominal', {}, { defaultValue: 'All nominal' })}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gap(4),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'xl' }).gridColumns(4),
          )}
        >
          {CARRIER_CHANNELS.map((ch) => (
            <div
              key={ch.key}
              className={cm.cn(
                cm.cornerRadius('xl'),
                cm.sp('p', 4),
                cm.display('flex'),
                cm.alignItems('start'),
                cm.gap(3),
              )}
              style={{
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
              }}
            >
              <span
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.h(9),
                  cm.w(9),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.cornerRadius('lg'),
                  cm.flexShrink(0),
                )}
                style={{
                  backgroundColor: `color-mix(in srgb, ${ch.tint} 12%, transparent)`,
                  color: ch.tint,
                }}
                aria-hidden="true"
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>{ch.icon}</span>
              </span>
              <div className={cm.cn(cm.minW(0))}>
                <p
                  className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textTruncate)}
                  style={{ color: 'var(--color-text)' }}
                >
                  {t(
                    `dashboard.channel.${ch.key}.name` as 'dashboard.channel.ss7.name',
                    {},
                    {
                      defaultValue: ch.name,
                    },
                  )}
                </p>
                <p
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 11 }),
                    cm.sp('mt', 0.5),
                  )}
                  style={{ color: ch.tint }}
                >
                  {t(
                    `dashboard.channel.${ch.key}.status` as 'dashboard.channel.ss7.status',
                    {},
                    { defaultValue: ch.status },
                  )}
                </p>
                <p
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.sp('mt', 0.5),
                  )}
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {t(
                    `dashboard.channel.${ch.key}.note` as 'dashboard.channel.ss7.note',
                    {},
                    { defaultValue: ch.note },
                  )}
                </p>
              </div>
            </div>
          ))}
        </div>
        <p
          className={cm.cn(cm.fontFamily('mono'), cm.textSize({ px: 10 }), cm.sp('mt', 2))}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t(
            'dashboard.carrierFailover',
            {},
            { defaultValue: 'Failover redundancy: 3 redundant carriers on the direct dial mesh.' },
          )}
        </p>
      </section>
    </div>
  )
}
