import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_COLOR } from '../branding.js'
import { MetricStatCard } from '../components/MetricStatCard.js'
import { type Severity, SeverityPill } from '../components/SeverityPill.js'
import { unwrapList } from '../lib/unwrap.js'

interface AlertRule {
  id: string
  name: string
  service: string
  severity: Severity
  condition: string
  channels: string[]
  status: 'firing' | 'monitoring' | 'ok'
  last_fired_at: string
  fire_count_24h: number
}

const STATUS_TINT: Record<
  AlertRule['status'],
  { bg: string; text: string; defaultLabel: string; accent: string }
> = {
  firing: {
    bg: 'color-mix(in srgb, var(--color-severity-fatal) 16%, transparent)',
    text: 'var(--color-severity-fatal-light)',
    defaultLabel: 'Firing',
    accent: 'var(--color-severity-fatal)',
  },
  monitoring: {
    bg: 'color-mix(in srgb, var(--color-severity-warn) 16%, transparent)',
    text: 'var(--color-severity-warn-light)',
    defaultLabel: 'Monitoring',
    accent: 'var(--color-severity-warn)',
  },
  ok: {
    bg: 'color-mix(in srgb, var(--color-success) 16%, transparent)',
    text: 'var(--color-success-light)',
    defaultLabel: 'OK',
    accent: 'var(--color-success)',
  },
}

function fmtRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

function loadAlerts(http: ReturnType<typeof useHttpClient>): Promise<AlertRule[]> {
  return http.get('/api/alerts').then((res) => unwrapList<AlertRule>(res))
}

export function Alerts() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [alerts, setAlerts] = useState<AlertRule[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [newName, setNewName] = useState('')
  const [newService, setNewService] = useState('')
  const [newSeverity, setNewSeverity] = useState<Severity>('error')
  const [newCondition, setNewCondition] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    loadAlerts(http)
      .then((items) => {
        if (!cancelled) setAlerts(items)
      })
      .catch(() => {
        if (!cancelled)
          setError(t('alerts.loadError', {}, { defaultValue: 'Failed to load alerts.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  function openCreate() {
    setNewName('')
    setNewService('')
    setNewSeverity('error')
    setNewCondition('')
    setCreateError(null)
    setShowCreate(true)
  }

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault()
    if (!newName.trim() || !newService.trim() || !newCondition.trim()) return
    setSubmitting(true)
    setCreateError(null)
    try {
      const created = (await http.post('/api/alerts', {
        name: newName.trim(),
        service: newService.trim(),
        severity: newSeverity,
        condition: newCondition.trim(),
        channels: ['email'],
      })) as { id?: string; data?: { id?: string } }
      track({
        name: 'alert.created',
        properties: {
          alert_id: created?.id ?? created?.data?.id ?? null,
          name: newName.trim(),
          severity: newSeverity,
        },
      })
      setShowCreate(false)
      const items = await loadAlerts(http)
      setAlerts(items)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      setCreateError(
        msg || t('alerts.createError', {}, { defaultValue: 'Could not create alert rule.' }),
      )
    } finally {
      setSubmitting(false)
    }
  }

  const counts = useMemo(() => {
    return alerts.reduce(
      (acc, a) => {
        acc.total += 1
        if (a.status === 'firing') acc.firing += 1
        else if (a.status === 'monitoring') acc.monitoring += 1
        else acc.ok += 1
        acc.fired24h += a.fire_count_24h
        return acc
      },
      { total: 0, firing: 0, monitoring: 0, ok: 0, fired24h: 0 },
    )
  }, [alerts])

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))}>
      <header
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('end'),
          cm.justifyContent('between'),
          cm.flexWrap('wrap'),
          cm.gap(6),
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
            {t('alerts.eyebrow', {}, { defaultValue: '$ signalink alerts --watch' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('alerts.heading', {}, { defaultValue: 'Alert rules' })}
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreate}
          data-mol-id="alerts-new"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.cornerRadius('md'),
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.when({ on: 'hover' }).opacity(90),
          )}
          style={{ backgroundColor: BRAND_COLOR, color: 'var(--color-background)' }}
        >
          {t('alerts.newCta', {}, { defaultValue: '+ New rule' })}
        </button>
      </header>

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gap(4),
          cm.gridColumns(2),
          cm.when({ from: 'md' }).gridColumns(4),
          cm.sp('mb', 8),
        )}
      >
        <MetricStatCard
          eyebrow={t('alerts.metric.firing', {}, { defaultValue: 'Firing' })}
          value={String(counts.firing)}
          icon="notifications_active"
          tone="error"
          caption={t('alerts.metric.firingCaption', {}, { defaultValue: 'on call now' })}
        />
        <MetricStatCard
          eyebrow={t('alerts.metric.monitoring', {}, { defaultValue: 'Monitoring' })}
          value={String(counts.monitoring)}
          icon="visibility"
          tone="warning"
          caption={t('alerts.metric.monitoringCaption', {}, { defaultValue: 'soft thresholds' })}
        />
        <MetricStatCard
          eyebrow={t('alerts.metric.ok', {}, { defaultValue: 'Quiet' })}
          value={String(counts.ok)}
          icon="check_circle"
          tone="success"
          caption={t('alerts.metric.okCaption', {}, { defaultValue: 'all green' })}
        />
        <MetricStatCard
          eyebrow={t('alerts.metric.fired24h', {}, { defaultValue: 'Fires / 24h' })}
          value={counts.fired24h.toLocaleString()}
          icon="bolt"
          tone="primary"
          caption={t('alerts.metric.fired24hCaption', {}, { defaultValue: 'rolling window' })}
        />
      </section>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('alerts.loading', {}, { defaultValue: 'Loading alerts…' })}
        </p>
      ) : alerts.length === 0 ? (
        <div
          className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.cornerRadius('xl'))}
          data-mol-id="alerts-empty"
          style={{
            backgroundColor: 'var(--color-surface-container)',
            border: '1px dashed var(--color-border)',
          }}
        >
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('alerts.empty', {}, { defaultValue: 'No alert rules yet.' })}
          </p>
          <p
            className={cm.cn(
              cm.sp('mt', 1),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'alerts.emptyBody',
              {},
              { defaultValue: 'Create a rule to page yourself when a service misbehaves.' },
            )}
          </p>
          <button
            type="button"
            onClick={openCreate}
            data-mol-id="alerts-empty-create"
            className={cm.cn(
              cm.sp('mt', 4),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('md'),
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.when({ on: 'hover' }).opacity(90),
            )}
            style={{ backgroundColor: BRAND_COLOR, color: 'var(--color-background)' }}
          >
            {t('alerts.newCta', {}, { defaultValue: '+ New rule' })}
          </button>
        </div>
      ) : (
        <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
          {alerts.map((a) => {
            const tint = STATUS_TINT[a.status]
            return (
              <li key={a.id}>
                <Link
                  to={`/alerts/${a.id}`}
                  className={cm.cn(
                    cm.accentCard({ tone: 'custom' }),
                    cm.display('block'),
                    cm.cornerRadius('xl'),
                    cm.sp('px', 5),
                    cm.sp('py', 4),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.when({ on: 'hover' }).shadow('lg'),
                  )}
                  style={{
                    backgroundColor: 'var(--color-surface-container)',
                    border: '1px solid var(--color-border)',
                    ['--mol-accent' as string]: tint.accent,
                  }}
                >
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                      cm.gap(4),
                      cm.flexWrap('wrap'),
                    )}
                  >
                    <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                      <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
                        <SeverityPill severity={a.severity} />
                        <span
                          className={cm.cn(
                            cm.display('inline-flex'),
                            cm.alignItems('center'),
                            cm.sp('px', 2.5),
                            cm.sp('py', 0.5),
                            cm.cornerRadius('full'),
                            cm.fontFamily('mono'),
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('black'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                          )}
                          style={{ backgroundColor: tint.bg, color: tint.text }}
                        >
                          {t(`alerts.status.${a.status}`, {}, { defaultValue: tint.defaultLabel })}
                        </span>
                        <p
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize('base'),
                            cm.fontWeight('bold'),
                            cm.textColor('on-surface'),
                            cm.textTruncate,
                          )}
                        >
                          {a.name}
                        </p>
                      </div>
                      <p
                        className={cm.cn(
                          cm.sp('mt', 1),
                          cm.fontFamily('mono'),
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.textTruncate,
                        )}
                      >
                        <span
                          className={cm.cn(cm.fontWeight('semibold'))}
                          style={{ color: 'var(--color-accent)' }}
                        >
                          {a.service}
                        </span>
                        <span className={cm.cn(cm.sp('mx', 1.5), cm.opacity(50))}>·</span>
                        {a.condition}
                      </p>
                    </div>

                    <div className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(5))}>
                      <div className={cm.cn(cm.textAlign('right'))}>
                        <p
                          className={cm.cn(
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('black'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t('alerts.col.lastFired', {}, { defaultValue: 'Last fired' })}
                        </p>
                        <p
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize('xs'),
                            cm.fontWeight('semibold'),
                            cm.textColor('on-surface'),
                            cm.sp('mt', 0.5),
                          )}
                        >
                          {fmtRelative(a.last_fired_at)}
                        </p>
                      </div>
                      <div className={cm.cn(cm.textAlign('right'))}>
                        <p
                          className={cm.cn(
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('black'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {t('alerts.col.fired24h', {}, { defaultValue: 'Fires 24h' })}
                        </p>
                        <p
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize('xs'),
                            cm.fontWeight('extrabold'),
                            cm.textColor('on-surface'),
                            cm.sp('mt', 0.5),
                          )}
                        >
                          {a.fire_count_24h}
                        </p>
                      </div>
                      <div
                        className={cm.cn(
                          cm.display('hidden'),
                          cm.when({ from: 'md' }).display('flex'),
                          cm.flexWrap('wrap'),
                          cm.gap(1),
                        )}
                      >
                        {a.channels.map((ch) => (
                          <span
                            key={ch}
                            className={cm.cn(
                              cm.display('inline-flex'),
                              cm.alignItems('center'),
                              cm.gap(1),
                              cm.sp('px', 2),
                              cm.sp('py', 0.5),
                              cm.cornerRadius('default'),
                              cm.fontFamily('mono'),
                              cm.textSize({ px: 10 }),
                              cm.fontWeight('medium'),
                            )}
                            style={{
                              backgroundColor: 'var(--color-surface-container)',
                              color: 'var(--color-severity-trace-light)',
                            }}
                          >
                            <span
                              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))}
                              aria-hidden="true"
                            >
                              forum
                            </span>
                            {ch}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      {showCreate ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="alerts-create-title"
          className={cm.cn(
            cm.position('fixed'),
            cm.inset(0),
            cm.zIndex(50),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.sp('px', 4),
          )}
          style={{
            backgroundColor: 'color-mix(in srgb, var(--color-background) 65%, transparent)',
          }}
        >
          <form
            onSubmit={submitCreate}
            className={cm.cn(
              cm.w('full'),
              cm.maxW('md'),
              cm.cornerRadius('xl'),
              cm.sp('p', 6),
              cm.spaceBetween(4, 'vertical'),
            )}
            style={{
              backgroundColor: 'var(--color-input-background)',
              border: '1px solid var(--color-border)',
            }}
          >
            <h2
              id="alerts-create-title"
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('semibold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('alerts.create.title', {}, { defaultValue: 'New alert rule' })}
            </h2>
            <div>
              <label
                htmlFor="alerts-new-name"
                className={cm.cn(
                  cm.display('block'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.sp('mb', 2),
                  cm.fontFamily('mono'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('form.name', {}, { defaultValue: 'Name' })}
              </label>
              <input
                id="alerts-new-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                required
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('py', 2.5),
                  cm.sp('px', 3),
                  cm.cornerRadius('md'),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                )}
                style={{
                  backgroundColor: 'var(--color-background)',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-severity-debug-light)',
                }}
              />
            </div>
            <div>
              <label
                htmlFor="alerts-new-service"
                className={cm.cn(
                  cm.display('block'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.sp('mb', 2),
                  cm.fontFamily('mono'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('alerts.create.serviceLabel', {}, { defaultValue: 'Service' })}
              </label>
              <input
                id="alerts-new-service"
                value={newService}
                onChange={(e) => setNewService(e.target.value)}
                required
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('py', 2.5),
                  cm.sp('px', 3),
                  cm.cornerRadius('md'),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                )}
                style={{
                  backgroundColor: 'var(--color-background)',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-severity-debug-light)',
                }}
              />
            </div>
            <div>
              <label
                htmlFor="alerts-new-severity"
                className={cm.cn(
                  cm.display('block'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.sp('mb', 2),
                  cm.fontFamily('mono'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('alerts.create.severityLabel', {}, { defaultValue: 'Severity' })}
              </label>
              <select
                id="alerts-new-severity"
                value={newSeverity}
                onChange={(e) => setNewSeverity(e.target.value as Severity)}
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('py', 2.5),
                  cm.sp('px', 3),
                  cm.cornerRadius('md'),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                )}
                style={{
                  backgroundColor: 'var(--color-background)',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-severity-debug-light)',
                }}
              >
                <option value="fatal">fatal</option>
                <option value="error">error</option>
                <option value="warn">warn</option>
                <option value="info">info</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="alerts-new-condition"
                className={cm.cn(
                  cm.display('block'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.sp('mb', 2),
                  cm.fontFamily('mono'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('alerts.create.conditionLabel', {}, { defaultValue: 'Condition' })}
              </label>
              <input
                id="alerts-new-condition"
                value={newCondition}
                onChange={(e) => setNewCondition(e.target.value)}
                required
                placeholder={t(
                  'alerts.create.conditionPlaceholder',
                  {},
                  { defaultValue: 'rate(severity:error) > 5/min' },
                )}
                className={cm.cn(
                  cm.w('full'),
                  cm.sp('py', 2.5),
                  cm.sp('px', 3),
                  cm.cornerRadius('md'),
                  cm.fontFamily('mono'),
                  cm.textSize('sm'),
                )}
                style={{
                  backgroundColor: 'var(--color-background)',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-severity-debug-light)',
                }}
              />
            </div>
            {createError ? (
              <div className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>
                {createError}{' '}
                {/maxAlerts|alert limit|Upgrade/i.test(createError) ? (
                  <button
                    type="button"
                    onClick={() => navigate('/pricing')}
                    className={cm.cn(cm.textDecoration('underline'), cm.fontWeight('bold'))}
                    style={{ color: BRAND_COLOR }}
                  >
                    {t('alerts.create.upgradeLink', {}, { defaultValue: 'Upgrade plan' })}
                  </button>
                ) : null}
              </div>
            ) : null}
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('end'),
                cm.gap(3),
                cm.sp('pt', 2),
              )}
            >
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('md'),
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                )}
              >
                {t('common.cancel', {}, { defaultValue: 'Cancel' })}
              </button>
              <button
                type="submit"
                disabled={
                  submitting || !newName.trim() || !newService.trim() || !newCondition.trim()
                }
                data-mol-id="alerts-create-submit"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('md'),
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.when({ on: 'disabled' }).opacity(50),
                  cm.when({ on: 'disabled' }).cursor('not-allowed'),
                )}
                style={{ backgroundColor: BRAND_COLOR, color: 'var(--color-background)' }}
              >
                {submitting
                  ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                  : t('alerts.create.submit', {}, { defaultValue: 'Create rule' })}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  )
}
