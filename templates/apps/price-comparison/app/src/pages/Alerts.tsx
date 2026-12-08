import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { ConfirmButton } from '../components/ConfirmButton.js'
import { fmtUsd, unwrapList } from '../lib/unwrap.js'

interface ApiAlert {
  id: string
  product_id: string
  target_price: number
  alert_type: 'below' | 'drop'
  status: 'active' | 'paused' | 'triggered'
  channel: 'email' | 'push'
  times_triggered?: number
  product?: {
    id: string
    name: string
    brand?: string | null
    best_price?: number | null
    price?: number | null
  } | null
}

/** Per-status card tint plus the accent bar color (read by `cm.accentCard({ tone: 'custom' })`). */
const STATUS_TONE: Record<ApiAlert['status'], { tint: string; accent: string }> = {
  active: {
    get tint() {
      return getClassMap().bgColor('tertiary', 5)
    },
    accent: 'var(--color-tertiary)',
  },
  triggered: {
    get tint() {
      return getClassMap().bgColor('secondary', 10)
    },
    accent: 'var(--color-secondary)',
  },
  paused: {
    get tint() {
      return getClassMap().bgColor('surface-container', 30)
    },
    accent: 'var(--color-outline-variant)',
  },
}

const STATUS_GLYPH: Record<ApiAlert['status'], { glyph: string; tint: string }> = {
  active: {
    glyph: 'visibility',
    get tint() {
      return getClassMap().textColor('tertiary')
    },
  },
  triggered: {
    glyph: 'notifications_active',
    get tint() {
      return getClassMap().textColor('secondary')
    },
  },
  paused: {
    glyph: 'pause_circle',
    get tint() {
      return getClassMap().textColor('on-surface-variant')
    },
  },
}

export function Alerts() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [alerts, setAlerts] = useState<ApiAlert[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setErrorMsg(null)
    void (async () => {
      try {
        const res = await http.get('/api/alerts')
        if (cancelled) return
        setAlerts(unwrapList<ApiAlert>(res))
      } catch (_error) {
        if (!cancelled)
          setErrorMsg(t('alerts.loadFailed', {}, { defaultValue: 'Could not load your alerts.' }))
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [http, retryKey, t])

  const togglePause = async (alert: ApiAlert) => {
    setBusyId(alert.id)
    try {
      const next = alert.status === 'paused' ? 'active' : 'paused'
      await http.put(`/api/alerts/${alert.id}`, { status: next })
      void track({
        name: 'alert.updated',
        properties: { alert_id: alert.id, status: next },
      })
      setAlerts((prev) => prev.map((a) => (a.id === alert.id ? { ...a, status: next } : a)))
    } finally {
      setBusyId(null)
    }
  }

  const remove = async (alertId: string) => {
    setBusyId(alertId)
    try {
      await http.delete(`/api/alerts/${alertId}`)
      void track({ name: 'alert.deleted', properties: { alert_id: alertId } })
      setAlerts((prev) => prev.filter((a) => a.id !== alertId))
    } finally {
      setBusyId(null)
    }
  }

  const firingCount = alerts.filter((a) => a.status === 'triggered').length
  const watchingCount = alerts.filter((a) => a.status === 'active').length

  return (
    <div
      className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(6, 'vertical'))}
      data-test="alerts-page"
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'baseline', justify: 'between', wrap: 'wrap', gap: 'md' }),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('alerts.eyebrow', {}, { defaultValue: 'Watching for you' })}
          </p>
          <h1
            className={cm.cn(
              cm.sp('mt', 1),
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t('alerts.heading', {}, { defaultValue: 'Price alerts' })}
          </h1>
          <p
            data-test="alerts-summary"
            className={cm.cn(
              cm.textSize('base'),
              cm.sp('mt', 2),
              cm.textColor('on-surface-variant'),
              cm.maxW('3xl'),
            )}
          >
            {t(
              'alerts.summary',
              { firing: firingCount, watching: watchingCount },
              {
                defaultValue:
                  '{{firing}} alerts firing right now, {{watching}} still on the lookout.',
              },
            )}
          </p>
        </div>
        <Link
          to="/search"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            cm.when({ on: 'hover' }).opacity(95),
            cm.transition('all'),
            cm.shadow('md'),
            cm.shadowColor('primary', 20),
          )}
        >
          {t('alerts.addCta', {}, { defaultValue: 'Add an alert' })}
        </Link>
      </header>

      {errorMsg ? (
        <LoadErrorBanner
          data-test="error-banner"
          message={errorMsg}
          onRetry={() => setRetryKey((k) => k + 1)}
          retryMolId="error-retry"
        />
      ) : !loading && alerts.length === 0 ? (
        <div
          data-test="alerts-empty"
          className={cm.cn(
            cm.sp('p', 12),
            cm.textCenter,
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 30),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('5xl'),
              cm.textColor('on-surface-variant', 40),
            )}
          >
            notifications_off
          </span>
          <p className={cm.cn(cm.sp('mt', 4), cm.fontWeight('semibold'))}>
            {loading
              ? t('alerts.loading', {}, { defaultValue: 'Loading your alerts…' })
              : t(
                  'alerts.empty',
                  {},
                  { defaultValue: 'No alerts yet — set one from any product page.' },
                )}
          </p>
        </div>
      ) : (
        <ul
          data-test="alerts-list"
          className={cm.cn(
            cm.grid({ gap: 'md' }),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(2),
          )}
        >
          {alerts.map((a) => {
            const tone = STATUS_TONE[a.status]
            const status = STATUS_GLYPH[a.status]
            const productName = a.product?.name ?? a.product_id
            const brand = a.product?.brand ?? '—'
            const bestPrice = a.product?.best_price ?? a.product?.price ?? 0
            return (
              <li key={a.id} data-test={`alerts-item-${a.id}`}>
                <div
                  className={cm.cn(
                    cm.sp('p', 5),
                    cm.accentCard({ tone: 'custom' }),
                    cm.display('block'),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.shadow('sm'),
                    cm.transition('all'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.when({ on: 'hover' }).shadow('md'),
                    tone.tint,
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 30),
                  )}
                  style={{ ['--mol-accent' as string]: tone.accent }}
                >
                  <header
                    className={cm.cn(cm.flex({ align: 'baseline', justify: 'between', gap: 'sm' }))}
                  >
                    <p className={cm.accentCardLabel({ tone: 'custom' })}>{brand}</p>
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        status.tint,
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                        aria-hidden="true"
                      >
                        {status.glyph}
                      </span>
                      {t(`alerts.status.${a.status}`, {}, { defaultValue: a.status })}
                    </span>
                  </header>
                  <Link
                    to={`/alerts/${a.id}`}
                    className={cm.cn(
                      cm.sp('mt', 1),
                      cm.textSize('lg'),
                      cm.fontWeight('extrabold'),
                      cm.lineHeight('snug'),
                      cm.textColor('on-surface'),
                      cm.display('block'),
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    {productName}
                  </Link>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'baseline', gap: 'lg', wrap: 'wrap' }),
                      cm.sp('mt', 4),
                    )}
                  >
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
                        {t('alerts.target', {}, { defaultValue: 'Target' })}
                      </p>
                      <p
                        className={cm.cn(
                          cm.sp('mt', 1),
                          cm.textSize('2xl'),
                          cm.fontWeight('extrabold'),
                          cm.tabularNumbers,
                          cm.letterSpacing('tight'),
                          cm.textColor('primary'),
                        )}
                      >
                        {fmtUsd(a.target_price)}
                      </p>
                    </div>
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
                        {t('alerts.current', {}, { defaultValue: 'Current best' })}
                      </p>
                      <p
                        className={cm.cn(
                          cm.sp('mt', 1),
                          cm.textSize('2xl'),
                          cm.fontWeight('extrabold'),
                          cm.tabularNumbers,
                          cm.letterSpacing('tight'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {fmtUsd(bestPrice)}
                      </p>
                    </div>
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
                        {t('alerts.channel', {}, { defaultValue: 'Channel' })}
                      </p>
                      <p
                        className={cm.cn(
                          cm.sp('mt', 1),
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                          cm.letterSpacing('tight'),
                          cm.textColor('on-surface'),
                          cm.textTransform('uppercase'),
                        )}
                      >
                        {t(`common.channel.${a.channel}`, {}, { defaultValue: a.channel })}
                      </p>
                    </div>
                  </div>
                  <footer className={cm.cn(cm.flex({ gap: 'sm' }), cm.sp('mt', 4))}>
                    <button
                      type="button"
                      onClick={() => togglePause(a)}
                      disabled={busyId === a.id}
                      data-test={
                        a.status === 'paused' ? `alert-resume-${a.id}` : `alert-pause-${a.id}`
                      }
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.cornerRadius('full'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        cm.bgColor('surface-container'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                        cm.textColor('on-surface'),
                        cm.transition('colors'),
                        cm.when({ on: 'disabled' }).opacity(50),
                      )}
                    >
                      {a.status === 'paused'
                        ? t('common.resume', {}, { defaultValue: 'Resume' })
                        : t('common.pause', {}, { defaultValue: 'Pause' })}
                    </button>
                    <ConfirmButton
                      testId={`alert-remove-${a.id}`}
                      label={t('common.remove', {}, { defaultValue: 'Remove' })}
                      confirmLabel={t(
                        'alerts.confirmRemove',
                        {},
                        { defaultValue: 'Confirm remove?' },
                      )}
                      onConfirm={() => remove(a.id)}
                      disabled={busyId === a.id}
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.cornerRadius('full'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wider'),
                        cm.bgColor('error', 10),
                        cm.when({ on: 'hover' }).bgColor('error', 20),
                        cm.textColor('error'),
                        cm.transition('colors'),
                        cm.when({ on: 'disabled' }).opacity(50),
                      )}
                    />
                  </footer>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
