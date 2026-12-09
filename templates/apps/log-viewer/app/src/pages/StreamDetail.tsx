import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BRAND_COLOR } from '../branding.js'
import { type LogLine, LogLineRow } from '../components/LogLineRow.js'
import { LogVolumeSparkline } from '../components/LogVolumeSparkline.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface StreamDetailData {
  id: string
  name: string
  source: string
  format: string
  rate_per_sec: number
  retention_days: number
  status: 'active' | 'paused'
  last_event_at: string
}

const SAMPLE_RATES = [180, 220, 240, 260, 290, 310, 340, 360, 380, 410, 412, 412]

const PARSING_RULES = [
  { field: 'severity', example: 'INFO|WARN|ERROR|FATAL', mapping: 'severity' },
  { field: 'service', example: '[checkout]', mapping: 'service' },
  { field: 'timestamp', example: 'ISO-8601', mapping: '@timestamp' },
  { field: 'trace_id', example: 'trc-xxxxx', mapping: 'trace.trace_id' },
]

function fmtRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

export function StreamDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const [stream, setStream] = useState<StreamDetailData | null>(null)
  const [logs, setLogs] = useState<LogLine[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([http.get(`/api/streams/${id}`), http.get('/api/logs')])
      .then(([streamRes, logsRes]) => {
        if (cancelled) return
        setStream(unwrapSingle<StreamDetailData>(streamRes))
        setLogs(unwrapList<LogLine>(logsRes).slice(0, 8))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('streamDetail.loadError', {}, { defaultValue: 'Failed to load stream.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id, http, t])

  const isActive = stream?.status === 'active'

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))}>
      <Link
        to="/streams"
        className={cm.cn(
          cm.display('inline-flex'),
          cm.alignItems('center'),
          cm.gap(1),
          cm.textSize('xs'),
          cm.fontFamily('mono'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.transition('colors'),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
          arrow_back
        </span>
        {t('streamDetail.back', {}, { defaultValue: 'All streams' })}
      </Link>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textColor('on-surface-variant'))}>
          {t('streamDetail.loading', {}, { defaultValue: 'Loading stream…' })}
        </p>
      ) : !stream ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textColor('on-surface-variant'))}>
          {t('streamDetail.notFound', {}, { defaultValue: 'Stream not found.' })}
        </p>
      ) : (
        <>
          <header
            className={cm.cn(
              cm.position('relative'),
              cm.overflow('hidden'),
              cm.cornerRadius({ rem: 1.5 }),
              cm.sp('mt', 4),
              cm.sp('p', 6),
              cm.when({ from: 'md' }).sp('p', 8),
            )}
            style={{
              backgroundImage:
                'linear-gradient(135deg, color-mix(in srgb, var(--color-primary) 32%, transparent), color-mix(in srgb, var(--color-accent) 18%, transparent))',
              backgroundColor: 'var(--color-background-tertiary)',
              border: '1px solid var(--color-border)',
            }}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('right', -16),
                cm.offset('bottom', -20),
                cm.h(56),
                cm.w(56),
                cm.cornerRadius('full'),
                cm.blur('3xl'),
                cm.pointerEvents('none'),
              )}
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-primary) 45%, transparent)',
              }}
              aria-hidden="true"
            />
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.gap(8),
                cm.alignItems('center'),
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
                  style={{ color: BRAND_COLOR }}
                >
                  {t('streamDetail.eyebrow', {}, { defaultValue: 'live stream' })}
                </p>
                <h1
                  className={cm.cn(
                    cm.sp('mt', 2),
                    cm.fontFamily('mono'),
                    cm.textSize('3xl'),
                    cm.when({ from: 'md' }).textSize('4xl'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tighter'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {stream.name}
                </h1>
                <p
                  className={cm.cn(
                    cm.sp('mt', 1),
                    cm.fontFamily('mono'),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span className={cm.cn(cm.opacity(70))}>source </span>
                  {stream.source}
                </p>
                <div
                  className={cm.cn(
                    cm.sp('mt', 4),
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.cornerRadius('full'),
                  )}
                  style={{
                    backgroundColor: isActive
                      ? 'color-mix(in srgb, var(--color-success) 16%, transparent)'
                      : 'color-mix(in srgb, var(--color-severity-warn) 16%, transparent)',
                  }}
                >
                  <span
                    className={cm.cn(
                      cm.h(2),
                      cm.w(2),
                      cm.cornerRadius('full'),
                      isActive && cm.animation('pulse'),
                    )}
                    style={{
                      backgroundColor: isActive
                        ? 'var(--color-live-tail-active)'
                        : 'var(--color-live-tail-paused)',
                    }}
                    aria-hidden="true"
                  />
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={{
                      color: isActive
                        ? 'var(--color-success-light)'
                        : 'var(--color-severity-warn-light)',
                    }}
                  >
                    {isActive
                      ? t('streamDetail.statusActive', {}, { defaultValue: 'ingesting' })
                      : t('streamDetail.statusPaused', {}, { defaultValue: 'paused' })}
                  </span>
                </div>
              </div>
              <div>
                <LogVolumeSparkline
                  values={SAMPLE_RATES}
                  width={420}
                  height={100}
                  stroke="var(--color-primary)"
                  fill="var(--color-primary)"
                  strokeWidth={2.5}
                  ariaLabel={t(
                    'streamDetail.sparkAria',
                    {},
                    { defaultValue: 'Last hour ingest rate' },
                  )}
                />
                <p
                  className={cm.cn(
                    cm.sp('mt', 2),
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textAlign('right'),
                  )}
                  style={{ color: 'var(--color-on-surface-variant)' }}
                >
                  {t(
                    'streamDetail.lastEventAt',
                    { when: fmtRelative(stream.last_event_at) },
                    { defaultValue: 'last event {{when}}' },
                  )}
                </p>
              </div>
            </div>
          </header>

          <div
            className={cm.cn(
              cm.sp('mt', 8),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(3),
              cm.gap(6),
            )}
          >
            <section className={cm.cn(cm.when({ from: 'lg' }).columnSpan(2))}>
              <h2
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mb', 3),
                )}
              >
                {t('streamDetail.recentEventsHeading', {}, { defaultValue: 'Recent events' })}
              </h2>
              <div
                className={cm.cn(cm.cornerRadius('xl'), cm.overflow('hidden'))}
                style={{
                  backgroundColor: 'var(--color-background)',
                  border: '1px solid var(--color-border)',
                }}
              >
                {logs.map((line) => (
                  <LogLineRow key={line.id} line={line} />
                ))}
              </div>
            </section>

            <aside className={cm.cn(cm.spaceBetween(6, 'vertical'))}>
              <div
                className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 5))}
                style={{
                  backgroundColor: 'var(--color-surface-container)',
                  border: '1px solid var(--color-border)',
                }}
              >
                <h3
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 3),
                  )}
                >
                  {t('streamDetail.statsHeading', {}, { defaultValue: 'Ingestion stats' })}
                </h3>
                <dl className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('baseline'),
                      cm.justifyContent('between'),
                    )}
                  >
                    <dt
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('streamDetail.rate', {}, { defaultValue: 'Rate / sec' })}
                    </dt>
                    <dd
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize('lg'),
                        cm.fontWeight('extrabold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {stream.rate_per_sec.toLocaleString()}
                    </dd>
                  </div>
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('baseline'),
                      cm.justifyContent('between'),
                    )}
                  >
                    <dt
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('form.format', {}, { defaultValue: 'Format' })}
                    </dt>
                    <dd
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {stream.format.toUpperCase()}
                    </dd>
                  </div>
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('baseline'),
                      cm.justifyContent('between'),
                    )}
                  >
                    <dt
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('streamDetail.retention', {}, { defaultValue: 'Retention' })}
                    </dt>
                    <dd
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {stream.retention_days}d
                    </dd>
                  </div>
                </dl>
              </div>

              <div
                className={cm.cn(cm.cornerRadius('xl'), cm.sp('p', 5))}
                style={{
                  backgroundColor: 'var(--color-surface-container)',
                  border: '1px solid var(--color-border)',
                }}
              >
                <h3
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 3),
                  )}
                >
                  {t('streamDetail.parsingHeading', {}, { defaultValue: 'Parsing rules' })}
                </h3>
                <ul className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
                  {PARSING_RULES.map((r) => (
                    <li
                      key={r.field}
                      className={cm.cn(
                        cm.display('grid'),
                        cm.gridColumns(12),
                        cm.gap(2),
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.cornerRadius('md'),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                      )}
                      style={{ backgroundColor: 'var(--color-input-background)' }}
                    >
                      <span
                        className={cm.cn(cm.columnSpan(3), cm.fontWeight('bold'))}
                        style={{ color: 'var(--color-accent)' }}
                      >
                        {r.field}
                      </span>
                      <span
                        className={cm.cn(
                          cm.columnSpan(5),
                          cm.textColor('on-surface-variant'),
                          cm.textTruncate,
                        )}
                      >
                        {r.example}
                      </span>
                      <span
                        className={cm.cn(
                          cm.columnSpan(4),
                          cm.textAlign('right'),
                          cm.textColor('on-surface'),
                        )}
                      >
                        {r.mapping}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  )
}
