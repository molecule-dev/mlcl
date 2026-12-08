import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type EnergyKpi, EnergyKpiTriad } from '../components/EnergyKpiTriad.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface MeterRow {
  id: string
  name: string
  type: string
  location: string | null
  status: string
  unit: string
  description: string | null
  latest_reading?: { value: number | string; timestamp: string } | null
}

interface Reading {
  id: string
  value: string | number
  timestamp: string
}

interface MeterToken {
  id: string
  label: string | null
  enabled: boolean
  created_at: string
  token?: string
}

function buildSparkline(values: number[]): { fill: string; stroke: string } {
  const W = 400
  const H = 100
  if (values.length === 0) return { fill: `M0,${H} L${W},${H} Z`, stroke: '' }
  const min = Math.min(...values)
  const max = Math.max(...values)
  const range = max - min || 1
  const stroke = values
    .map((v, i) => {
      const x = values.length === 1 ? W / 2 : (i / (values.length - 1)) * W
      const y = H - ((v - min) / range) * (H * 0.85) - H * 0.1
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  const fill = `${stroke} L${W},${H} L0,${H} Z`
  return { fill, stroke }
}

export function DeviceDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()

  const [meter, setMeter] = useState<MeterRow | null>(null)
  const [readings, setReadings] = useState<Reading[]>([])
  const [tokens, setTokens] = useState<MeterToken[] | null>(null)
  const [newTokenSecret, setNewTokenSecret] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Destructive delete arms on the first click and commits on the second
  // (auto-disarm after 4s) — no modal, no lost taps on mobile.
  const [deleteArmed, setDeleteArmed] = useState(false)

  async function load(): Promise<void> {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const [m, r, tok] = await Promise.all([
        http.get<MeterRow>(`/api/meters/${id}`),
        http.get<Reading[]>(`/api/readings?meter_id=${id}&limit=24`),
        http.get<MeterToken[]>(`/api/meters/${id}/tokens`),
      ])
      const meterData = unwrapSingle<MeterRow>(m)
      setMeter(meterData)
      setReadings(unwrapList<Reading>(r))
      setTokens(unwrapList<MeterToken>(tok))
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : t('deviceDetail.loadError', {}, { defaultValue: 'Could not load this meter.' })
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    if (!id) return
    void (async () => {
      try {
        const [m, r, tok] = await Promise.all([
          http.get<MeterRow>(`/api/meters/${id}`),
          http.get<Reading[]>(`/api/readings?meter_id=${id}&limit=24`),
          http.get<MeterToken[]>(`/api/meters/${id}/tokens`),
        ])
        if (cancelled) return
        setMeter(unwrapSingle<MeterRow>(m))
        setReadings(unwrapList<Reading>(r))
        setTokens(unwrapList<MeterToken>(tok))
      } catch (err) {
        if (cancelled) return
        const msg =
          err instanceof Error
            ? err.message
            : t('deviceDetail.loadError', {}, { defaultValue: 'Could not load this meter.' })
        setError(msg)
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [http, t, id])

  if (!id) {
    return (
      <p className={cm.cn(cm.sp('p', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('deviceDetail.missingId', {}, { defaultValue: 'No meter selected.' })}
      </p>
    )
  }

  const sortedReadings = [...readings].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  )
  const sparkValues = sortedReadings.map((r) => Number(r.value) * 1000) // kWh→W
  const sparkline = buildSparkline(sparkValues)
  const latestWatts = sparkValues.length > 0 ? Math.round(sparkValues[sparkValues.length - 1]) : 0
  const todayKwh = sortedReadings
    .filter((r) => {
      const d = new Date(r.timestamp)
      const start = new Date()
      start.setHours(0, 0, 0, 0)
      return d >= start
    })
    .reduce((sum, r) => sum + Number(r.value), 0)
  const last7dKwh = sortedReadings.reduce((sum, r) => sum + Number(r.value), 0)

  const kpis: EnergyKpi[] = [
    {
      key: 'live',
      label: 'Latest hour',
      value: `${latestWatts.toLocaleString()} W`,
      icon: 'electric_bolt',
      tint: cm.textColor('primary'),
    },
    {
      key: 'today',
      label: 'Today',
      value: `${todayKwh.toFixed(1)} kWh`,
      icon: 'today',
      tint: cm.textColor('success'),
    },
    {
      key: 'recent',
      label: 'Last 24 samples',
      value: `${last7dKwh.toFixed(1)} kWh`,
      icon: 'timer',
      tint: cm.textColor('warning'),
    },
  ]

  async function deactivate(): Promise<void> {
    if (!meter) return
    setBusy('deactivate')
    try {
      await http.post(`/api/meters/${meter.id}/deactivate`, {})
      void track({ name: 'meter.deactivated', properties: { meter_id: meter.id } })
      await load()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t(
              'deviceDetail.errorDeactivate',
              {},
              { defaultValue: 'Could not deactivate the meter.' },
            ),
      )
    } finally {
      setBusy(null)
    }
  }

  async function deleteMeter(): Promise<void> {
    if (!meter) return
    if (!deleteArmed) {
      setDeleteArmed(true)
      window.setTimeout(() => setDeleteArmed(false), 4000)
      return
    }
    setDeleteArmed(false)
    setBusy('delete')
    try {
      await http.delete(`/api/meters/${meter.id}`)
      void track({ name: 'meter.deleted', properties: { meter_id: meter.id } })
      navigate('/devices')
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('deviceDetail.errorDelete', {}, { defaultValue: 'Could not delete the meter.' }),
      )
    } finally {
      setBusy(null)
    }
  }

  async function mintToken(): Promise<void> {
    if (!meter) return
    setBusy('mint')
    setNewTokenSecret(null)
    try {
      const resp = await http.post<MeterToken>(`/api/meters/${meter.id}/tokens`, {
        label: 'IDE-issued',
      })
      const data = unwrapSingle<MeterToken>(resp)
      if (data?.token) setNewTokenSecret(data.token)
      void track({ name: 'meter.token_issued', properties: { meter_id: meter.id } })
      await load()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('deviceDetail.errorMint', {}, { defaultValue: 'Could not issue a token.' }),
      )
    } finally {
      setBusy(null)
    }
  }

  return (
    <div
      data-mol-id="device-detail-page"
      className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto, cm.stack(8))}
    >
      <Link
        to="/devices"
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.textSize('sm'),
          cm.fontWeight('semibold'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textColor('on-surface'),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
          arrow_back
        </span>
        {t('deviceDetail.back', {}, { defaultValue: 'All circuits' })}
      </Link>

      {error ? (
        <p
          data-mol-id="device-detail-error"
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
            cm.cornerRadius('xl'),
            cm.textSize('sm'),
          )}
        >
          {error}
        </p>
      ) : null}

      {loading && !meter ? (
        <p
          data-mol-id="device-detail-loading"
          className={cm.cn(
            cm.sp('p', 6),
            cm.textCenter,
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('deviceDetail.loading', {}, { defaultValue: 'Loading meter\u2026' })}
        </p>
      ) : !meter ? (
        <p
          data-mol-id="device-detail-not-found"
          className={cm.cn(
            cm.sp('p', 6),
            cm.textCenter,
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('deviceDetail.notFound', {}, { defaultValue: 'Meter not found.' })}
        </p>
      ) : (
        <>
          <header className={cm.flex({ direction: 'col', gap: 'xs' })}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('deviceDetail.eyebrow', {}, { defaultValue: 'Circuit detail' })}
            </p>
            <h1
              data-mol-id="device-detail-name"
              className={cm.cn(
                cm.textSize('4xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
              )}
            >
              {meter.name}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 1),
                cm.textColor('on-surface-variant'),
              )}
            >
              {meter.type} ·{' '}
              {meter.location ?? t('status.unassigned', {}, { defaultValue: 'Unassigned' })} ·{' '}
              {meter.status}
            </p>
          </header>

          <section
            className={cm.cn(
              cm.flex({ direction: 'col', justify: 'between' }),
              cm.sp('p', 10),
              cm.minH({ px: 280 }),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.cornerRadius({ rem: 2 }),
              cm.textColor('white'),
              cm.position('relative'),
              cm.overflow('hidden'),
            )}
          >
            <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
              <p
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.sp('mb', 2),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('primary-fixed', 80),
                )}
              >
                {t('deviceDetail.heroLabel', {}, { defaultValue: 'Last 24 samples' })}
              </p>
              <div className={cm.flex({ align: 'baseline', gap: 'md' })}>
                <span
                  data-mol-id="device-detail-watts"
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize('6xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tighter'),
                    cm.tabularNumbers,
                  )}
                >
                  {latestWatts.toLocaleString()} W
                </span>
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.roundedFull,
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.bgColor('surface', 20),
                    cm.backdropBlur('md'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                    fiber_manual_record
                  </span>
                  {meter.status}
                </span>
              </div>
            </div>
            <div
              className={cm.cn(cm.position('relative'), cm.zIndex(10), cm.sp('mt', 8), cm.h(24))}
            >
              <svg
                className={cm.cn(cm.w('full'), cm.h('full'))}
                viewBox="0 0 400 100"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {sparkline.stroke ? (
                  <>
                    <path d={sparkline.fill} fill="white" opacity="0.3" />
                    <path d={sparkline.stroke} fill="none" stroke="white" strokeWidth="3" />
                  </>
                ) : null}
              </svg>
            </div>
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', -20),
                cm.offset('bottom', -20),
                cm.w(80),
                cm.h(80),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 10),
                cm.blur('3xl'),
              )}
              aria-hidden="true"
            />
          </section>

          <EnergyKpiTriad kpis={kpis} />

          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.stack(4),
            )}
          >
            <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
              {t('deviceDetail.controlsHeading', {}, { defaultValue: 'Quick controls' })}
            </h2>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}>
              <button
                type="button"
                data-mol-id="device-detail-deactivate"
                onClick={() => void deactivate()}
                disabled={busy === 'deactivate' || meter.status === 'inactive'}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.roundedFull,
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('surface-container'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  cm.transition('all'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  pause
                </span>
                {meter.status === 'inactive'
                  ? t('deviceDetail.alreadyOff', {}, { defaultValue: 'Already paused' })
                  : t('deviceDetail.deactivate', {}, { defaultValue: 'Pause meter' })}
              </button>
              <Link
                to="/alerts/rules/new"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.roundedFull,
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('surface-container'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                  cm.transition('all'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  notifications_active
                </span>
                {t('deviceDetail.newRule', {}, { defaultValue: 'Add alert rule' })}
              </Link>
              <button
                type="button"
                data-mol-id="device-detail-mint-token"
                onClick={() => void mintToken()}
                disabled={busy === 'mint'}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.roundedFull,
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.when({ on: 'hover' }).bgColor('primary', 90),
                  cm.transition('all'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  vpn_key
                </span>
                {t('deviceDetail.mintToken', {}, { defaultValue: 'Issue ingest token' })}
              </button>
              <button
                type="button"
                data-mol-id="device-detail-delete"
                onClick={() => void deleteMeter()}
                disabled={busy === 'delete'}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.roundedFull,
                  cm.fontWeight('bold'),
                  cm.textSize('xs'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('error-container'),
                  cm.textColor('on-error-container'),
                  cm.when({ on: 'hover' }).bgColor('error-container', 80),
                  cm.transition('all'),
                  cm.when({ on: 'disabled' }).opacity(60),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  delete
                </span>
                {deleteArmed
                  ? t('deviceDetail.confirmDelete', {}, { defaultValue: 'Confirm delete' })
                  : t('deviceDetail.delete', {}, { defaultValue: 'Delete meter' })}
              </button>
            </div>
            {newTokenSecret ? (
              <div
                data-mol-id="device-detail-new-token"
                className={cm.cn(
                  cm.sp('p', 4),
                  cm.textSize('sm'),
                  cm.cornerRadius('xl'),
                  cm.bgColor('success-container'),
                  cm.textColor('on-success-container'),
                  cm.stack(1),
                )}
              >
                <p className={cm.cn(cm.fontWeight('bold'))}>
                  {t(
                    'deviceDetail.tokenIssued',
                    {},
                    { defaultValue: 'New ingest token (shown once)' },
                  )}
                </p>
                <code className={cm.cn(cm.fontFamily('mono'), cm.wordBreak('all'))}>
                  {newTokenSecret}
                </code>
              </div>
            ) : null}
            {tokens && tokens.length > 0 ? (
              <div className={cm.stack(2)}>
                <p
                  className={cm.cn(
                    cm.fontWeight('bold'),
                    cm.textSize('xs'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('deviceDetail.activeTokens', {}, { defaultValue: 'Active ingest tokens' })}
                </p>
                <ul className={cm.stack(1)}>
                  {tokens.map((tok) => (
                    <li
                      key={tok.id}
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                      )}
                    >
                      {tok.label || t('deviceDetail.unnamedToken', {}, { defaultValue: 'unnamed' })}{' '}
                      · {new Date(tok.created_at).toLocaleString()} ·{' '}
                      {tok.enabled
                        ? t('deviceDetail.tokenEnabled', {}, { defaultValue: 'enabled' })
                        : t('deviceDetail.tokenRevoked', {}, { defaultValue: 'revoked' })}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.stack(4),
            )}
          >
            <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
              {t('deviceDetail.recentHeading', {}, { defaultValue: 'Recent samples' })}
            </h2>
            {sortedReadings.length === 0 ? (
              <p
                data-mol-id="device-detail-no-readings"
                className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
              >
                {t(
                  'deviceDetail.noReadings',
                  {},
                  {
                    defaultValue:
                      'No readings yet — push some via the ingest token to see them here.',
                  },
                )}
              </p>
            ) : (
              <div
                data-mol-id="device-detail-readings"
                className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}
              >
                {sortedReadings
                  .slice()
                  .reverse()
                  .slice(0, 12)
                  .map((p) => {
                    const ts = new Date(p.timestamp)
                    return (
                      <div
                        key={p.id}
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'between' }),
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.borderWidth(undefined, 'bottom'),
                          cm.borderColor('surface-container'),
                          cm.when({ last: true }).borderWidth(0),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.textColor('on-surface-variant'),
                            cm.tabularNumbers,
                          )}
                        >
                          {ts.toLocaleString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        <span
                          className={cm.cn(
                            cm.fontWeight('bold'),
                            cm.fontFamily('mono'),
                            cm.textSize('sm'),
                            cm.tabularNumbers,
                          )}
                        >
                          {(Number(p.value) * 1000).toLocaleString()} W ·{' '}
                          {Number(p.value).toFixed(3)} kWh
                        </span>
                      </div>
                    )
                  })}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}
