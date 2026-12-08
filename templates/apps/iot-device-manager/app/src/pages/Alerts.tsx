import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { FleetAlert } from '../components/AlertHighlightCard.js'
import { unwrapList } from '../lib/unwrap.js'

type AlertStatus = 'open' | 'acknowledged' | 'resolved'

interface FleetAlertRow extends FleetAlert {
  status: AlertStatus
}

const SEVERITY_ORDER: Array<FleetAlert['severity'] | 'all'> = ['all', 'critical', 'warning', 'info']

const SEVERITY_ACCENT: Record<FleetAlert['severity'], 'error' | 'warning' | 'info'> = {
  critical: 'error',
  warning: 'warning',
  info: 'info',
}

const SEVERITY_TONE: Record<FleetAlert['severity'], string> = {
  get critical() {
    return getClassMap().textColor('error')
  },
  get warning() {
    return getClassMap().textColor('warning')
  },
  get info() {
    return getClassMap().textColor('info')
  },
}

const SEVERITY_PILL: Record<FleetAlert['severity'], string> = {
  get critical() {
    return getClassMap().cn(
      getClassMap().bgColor('error-container'),
      getClassMap().textColor('on-error-container'),
    )
  },
  get warning() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-container'),
      getClassMap().textColor('on-warning-container'),
    )
  },
  get info() {
    return getClassMap().cn(
      getClassMap().bgColor('info-container'),
      getClassMap().textColor('on-info-container'),
    )
  },
}

function normalizeAlert(row: Record<string, unknown>): FleetAlertRow {
  const sevRaw = String(row.severity ?? 'info').toLowerCase()
  const severity: FleetAlert['severity'] =
    sevRaw === 'critical' || sevRaw === 'error'
      ? 'critical'
      : sevRaw === 'warning'
        ? 'warning'
        : 'info'
  const statusRaw = String(row.status ?? 'open').toLowerCase()
  const status: AlertStatus =
    statusRaw === 'acknowledged' || statusRaw === 'resolved' ? statusRaw : 'open'
  return {
    id: String(row.id),
    device_id: row.device_id ? String(row.device_id) : '',
    device_name: row.device_name ? String(row.device_name) : '',
    type: String(row.type ?? 'manual'),
    message: String(row.message ?? ''),
    severity,
    created_at: String(row.created_at ?? new Date().toISOString()),
    status,
  }
}

export function Alerts() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [list, setList] = useState<FleetAlertRow[]>([])
  const [filter, setFilter] = useState<(typeof SEVERITY_ORDER)[number]>('all')
  const [showResolved, setShowResolved] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null)

  const refresh = useCallback(async () => {
    try {
      const res = await http.get('/api/alerts')
      const fetched = unwrapList<Record<string, unknown>>(res)
      setList(fetched.map(normalizeAlert))
    } catch (error) {
      logError('alerts.refresh', error)
      setList([])
    }
  }, [http])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    refresh().finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [refresh])

  const updateStatus = useCallback(
    async (id: string, status: 'acknowledged' | 'resolved') => {
      if (busyId) return
      setBusyId(id)
      setFeedback(null)
      try {
        await http.put(`/api/alerts/${id}`, { status })
        void track({ name: `alert.${status}`, properties: { alert_id: id } })
        await refresh()
        setFeedback({
          kind: 'success',
          text:
            status === 'resolved'
              ? t('alerts.resolved', {}, { defaultValue: 'Alert resolved.' })
              : t('alerts.acked', {}, { defaultValue: 'Alert acknowledged.' }),
        })
      } catch (err) {
        setFeedback({
          kind: 'error',
          text:
            err instanceof Error
              ? err.message
              : t('common.failed', {}, { defaultValue: 'Failed.' }),
        })
      } finally {
        setBusyId(null)
      }
    },
    [busyId, http, refresh, t],
  )

  const evaluateNow = useCallback(async () => {
    setFeedback(null)
    try {
      const res = await http.post('/api/alerts/check', { offline_threshold_minutes: 10 })
      const data = (res as { data?: { created?: number } })?.data ?? (res as { created?: number })
      const created = Number(data?.created ?? 0)
      void track({ name: 'alert.check_run', properties: { alerts_created: created } })
      await refresh()
      setFeedback({
        kind: 'success',
        text: t(
          'alerts.evaluated',
          { count: created },
          { defaultValue: 'Evaluation complete · {{count}} new alert(s) created.' },
        ),
      })
    } catch (err) {
      setFeedback({
        kind: 'error',
        text:
          err instanceof Error ? err.message : t('common.failed', {}, { defaultValue: 'Failed.' }),
      })
    }
  }, [http, refresh, t])

  const visible = useMemo(() => {
    return list.filter((a) => {
      if (!showResolved && a.status === 'resolved') return false
      if (filter !== 'all' && a.severity !== filter) return false
      return true
    })
  }, [list, filter, showResolved])

  const counts = useMemo(
    () => ({
      critical: list.filter((a) => a.severity === 'critical' && a.status !== 'resolved').length,
      warning: list.filter((a) => a.severity === 'warning' && a.status !== 'resolved').length,
      info: list.filter((a) => a.severity === 'info' && a.status !== 'resolved').length,
    }),
    [list],
  )

  if (loading) {
    return (
      <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </p>
    )
  }

  const activeCount = list.filter((a) => a.status !== 'resolved').length

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}>
      <header
        className={cm.flex({ align: 'baseline', justify: 'between', wrap: 'wrap', gap: 'md' })}
      >
        <div>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('nav.alerts', {}, { defaultValue: 'Alerts' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'alerts.subheading',
              { count: activeCount },
              { defaultValue: '{{count}} active across the fleet · escalated by severity' },
            )}
          </p>
        </div>
        <div className={cm.flex({ gap: 'sm', align: 'center', wrap: 'wrap' })}>
          <button
            type="button"
            onClick={() => setShowResolved((s) => !s)}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            )}
            aria-pressed={showResolved}
          >
            {showResolved
              ? t('alerts.hideResolved', {}, { defaultValue: 'Hide resolved' })
              : t('alerts.showResolved', {}, { defaultValue: 'Show resolved' })}
          </button>
          <button
            type="button"
            onClick={evaluateNow}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              cm.textColor('white'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
            )}
            style={{
              background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
            }}
          >
            {t('alerts.evaluateNow', {}, { defaultValue: 'Run offline check' })}
          </button>
        </div>
      </header>

      {feedback && (
        <div
          role={feedback.kind === 'error' ? 'alert' : 'status'}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.cornerRadius('lg'),
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.borderWidth(),
            feedback.kind === 'success'
              ? cm.cn(
                  cm.bgColor('success-container'),
                  cm.textColor('on-success-container'),
                  cm.borderColor('success'),
                )
              : cm.cn(
                  cm.bgColor('error-container'),
                  cm.textColor('on-error-container'),
                  cm.borderColor('error'),
                ),
          )}
        >
          {feedback.text}
        </div>
      )}

      <div className={cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' })}>
        <nav className={cm.flex({ gap: 'xs', align: 'center', wrap: 'wrap' })}>
          {SEVERITY_ORDER.map((s) => {
            const active = filter === s
            return (
              <button
                key={s}
                type="button"
                onClick={() => setFilter(s)}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.cornerRadius('full'),
                  active
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.shadow('sm'))
                    : cm.cn(
                        cm.bgColor('surface-container-lowest'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      ),
                )}
                aria-pressed={active}
                data-mol-id={`alerts-filter-${s}`}
              >
                {t(`alerts.filter.${s}`, {}, { defaultValue: s })}
                {s !== 'all' && (
                  <span
                    className={cm.cn(
                      cm.sp('ml', 2),
                      cm.fontFamily('mono'),
                      cm.tabularNumbers,
                      active ? cm.textColor('on-primary') : cm.textColor('on-surface-variant'),
                    )}
                  >
                    {counts[s]}
                  </span>
                )}
              </button>
            )
          })}
        </nav>
      </div>

      {visible.length === 0 ? (
        <p
          className={cm.cn(
            cm.sp('py', 16),
            cm.textCenter,
            cm.textColor('on-surface-variant'),
            cm.textSize('sm'),
          )}
          data-mol-id="alerts-empty"
        >
          {list.length === 0
            ? t('alerts.empty', {}, { defaultValue: 'No alerts. All devices are healthy.' })
            : t(
                'alerts.emptyForFilter',
                {},
                { defaultValue: 'No alerts match the current filter.' },
              )}
        </p>
      ) : (
        <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))} data-mol-id="alerts-list">
          {visible.map((a) => (
            <li key={a.id} data-mol-id={`alerts-row-${a.id}`}>
              <div
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(4),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('xl'),
                  cm.shadow('sm'),
                  cm.accentCard({ tone: SEVERITY_ACCENT[a.severity] }),
                  a.status === 'resolved' && cm.opacity(60),
                )}
              >
                <Link
                  to={a.device_id ? `/devices/${a.device_id}` : '/alerts'}
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(4),
                    cm.flexFactor(1),
                    cm.minW(0),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                  )}
                  aria-label={t(
                    'alerts.viewDeviceAria',
                    { message: a.message },
                    { defaultValue: 'View device for alert: {{message}}' },
                  )}
                >
                  <div className={cm.cn(cm.flexShrink(0))}>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('3xl'),
                        SEVERITY_TONE[a.severity],
                      )}
                      aria-hidden="true"
                    >
                      {a.severity === 'critical'
                        ? 'error'
                        : a.severity === 'warning'
                          ? 'warning'
                          : 'info'}
                    </span>
                  </div>
                  <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                    <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('full'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          SEVERITY_PILL[a.severity],
                        )}
                      >
                        {t(`alerts.filter.${a.severity}`, {}, { defaultValue: a.severity })}
                      </span>
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.sp('py', 0.5),
                          cm.cornerRadius('full'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          a.status === 'resolved'
                            ? cm.cn(
                                cm.bgColor('success-container'),
                                cm.textColor('on-success-container'),
                              )
                            : a.status === 'acknowledged'
                              ? cm.cn(
                                  cm.bgColor('info-container'),
                                  cm.textColor('on-info-container'),
                                )
                              : cm.cn(
                                  cm.bgColor('warning-container'),
                                  cm.textColor('on-warning-container'),
                                ),
                        )}
                        data-mol-id={`alerts-status-${a.id}`}
                      >
                        {t(`alerts.status.${a.status}`, {}, { defaultValue: a.status })}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.fontFamily('mono'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {a.device_name}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        ·
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 10 }),
                          cm.fontFamily('mono'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {a.type}
                      </span>
                    </div>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.sp('mt', 1),
                        cm.textColor('on-surface'),
                        cm.lineClamp(2),
                      )}
                    >
                      {a.message}
                    </p>
                  </div>
                </Link>
                <div className={cm.cn(cm.flexShrink(0), cm.textAlign('right'))}>
                  <span
                    className={cm.cn(
                      cm.display('block'),
                      cm.textSize({ px: 10 }),
                      cm.fontFamily('mono'),
                      cm.textColor('on-surface-variant'),
                      cm.tabularNumbers,
                    )}
                  >
                    {new Date(a.created_at).toLocaleString()}
                  </span>
                  <div className={cm.flex({ gap: 'xs', justify: 'end', align: 'center' })}>
                    {a.status === 'open' && (
                      <button
                        type="button"
                        disabled={busyId === a.id || !!busyId}
                        onClick={() => updateStatus(a.id, 'acknowledged')}
                        className={cm.cn(
                          cm.sp('mt', 2),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('info'),
                          cm.when({ on: 'hover' }).textDecoration('underline'),
                          cm.when({ on: 'disabled' }).opacity(50),
                        )}
                        data-mol-id={`alerts-ack-${a.id}`}
                      >
                        {t('alerts.acknowledge', {}, { defaultValue: 'Acknowledge' })}
                      </button>
                    )}
                    {a.status !== 'resolved' && (
                      <button
                        type="button"
                        disabled={busyId === a.id || !!busyId}
                        onClick={() => updateStatus(a.id, 'resolved')}
                        className={cm.cn(
                          cm.sp('mt', 2),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('success'),
                          cm.when({ on: 'hover' }).textDecoration('underline'),
                          cm.when({ on: 'disabled' }).opacity(50),
                        )}
                        data-mol-id={`alerts-resolve-${a.id}`}
                      >
                        {t('alerts.resolve', {}, { defaultValue: 'Resolve' })}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
