import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, BRAND_COLOR } from '../branding.js'
import { FrequencySparkline } from '../components/FrequencySparkline.js'
import { StatsCounterCard } from '../components/StatsCounterCard.js'

interface Summary {
  p50: number
  p95: number
  p99: number
  throughput_per_min: number
  error_rate: number
  sample_count: number
}

interface TimelinePoint {
  ts: string
  p95: number
  throughput: number
}

interface WorstTransaction {
  name: string
  p95: number
  throughput: number
  error_rate: number
  sample_count: number
}

interface PerformancePayload {
  summary: Summary
  timeline: TimelinePoint[]
  worst: WorstTransaction[]
}

function methodOf(name: string): string {
  const m = name.match(/^(GET|POST|PUT|PATCH|DELETE)\s/i)
  return m?.[1]?.toUpperCase() ?? 'GET'
}

function pathOf(name: string): string {
  return name.replace(/^(GET|POST|PUT|PATCH|DELETE)\s/i, '')
}

function fmtMs(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}s`
  return `${Math.round(n)}ms`
}

export function Performance() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [data, setData] = useState<PerformancePayload | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get<PerformancePayload>('/api/performance')
      .then((res) => {
        if (cancelled) return
        setData(res.data ?? null)
      })
      .catch(() => {
        if (!cancelled)
          setError(
            t('performance.loadError', {}, { defaultValue: "Couldn't load performance data." }),
          )
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const summary: Summary = data?.summary ?? {
    p50: 0,
    p95: 0,
    p99: 0,
    throughput_per_min: 0,
    error_rate: 0,
    sample_count: 0,
  }
  const timeline = data?.timeline ?? []
  const worst = data?.worst ?? []
  const trendValues = timeline.map((t) => t.p95)
  const errorPct = (summary.error_rate * 100).toFixed(1)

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
              'performance.eyebrow',
              { app: APP_NAME.toLowerCase() },
              { defaultValue: '$ {{app}} performance --txn' },
            )}
          </p>
          <h1
            className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
            style={{ color: 'var(--color-text)' }}
          >
            {t('performance.heading', {}, { defaultValue: 'Performance' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1))}
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {t(
              'performance.subheading',
              { count: summary.sample_count },
              { defaultValue: '{{count}} samples · last 24h' },
            )}
          </p>
        </div>
      </header>

      {error ? (
        <p
          role="alert"
          className={cm.cn(cm.sp('mb', 4), cm.fontFamily('mono'), cm.textSize('xs'))}
          style={{ color: 'var(--color-severity-critical)' }}
        >
          {error}
        </p>
      ) : null}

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
          eyebrow="P50"
          value={fmtMs(summary.p50)}
          tone="primary"
          icon="speed"
          caption={t('performance.median', {}, { defaultValue: 'median latency' })}
        />
        <StatsCounterCard
          eyebrow="P95"
          value={fmtMs(summary.p95)}
          tone={summary.p95 > 1000 ? 'warning' : 'info'}
          icon="schedule"
          caption={t('performance.p95caption', {}, { defaultValue: '95th percentile' })}
        />
        <StatsCounterCard
          eyebrow="P99"
          value={fmtMs(summary.p99)}
          tone={summary.p99 > 2000 ? 'critical' : 'warning'}
          icon="bolt"
          caption={t('performance.p99caption', {}, { defaultValue: '99th percentile' })}
        />
        <StatsCounterCard
          eyebrow={t('performance.errorRate', {}, { defaultValue: 'Error %' })}
          value={`${errorPct}%`}
          tone={summary.error_rate > 0.05 ? 'critical' : 'primary'}
          icon="error"
          caption={t(
            'performance.throughputCaption',
            { rpm: summary.throughput_per_min },
            { defaultValue: '{{rpm}} req/min' },
          )}
        />
      </section>

      <section
        className={cm.cn(cm.sp('mb', 8), cm.cornerRadius('2xl'), cm.sp('p', 5))}
        style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}
      >
        <p
          className={cm.cn(
            cm.fontFamily('mono'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.sp('mb', 3),
          )}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t('performance.timeline', {}, { defaultValue: '// p95 timeline · last 72 minutes' })}
        </p>
        {timeline.length === 0 ? (
          <p
            className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {t(
              'performance.noTimeline',
              {},
              { defaultValue: 'No samples yet — make a request through your tracked app.' },
            )}
          </p>
        ) : (
          <FrequencySparkline
            values={trendValues}
            width={800}
            height={56}
            color={BRAND_COLOR}
            spikeColor="var(--color-severity-error)"
            mode="bar"
            className={cm.cn(cm.w('full'), cm.h('auto'))}
            ariaLabel={t('performance.timelineAria', {}, { defaultValue: 'p95 over time' })}
          />
        )}
      </section>

      <section className={cm.cn(cm.display('grid'), cm.gap(6), cm.gridColumns(1), cm.sp('mb', 4))}>
        <div
          className={cm.cn(cm.cornerRadius('2xl'), cm.sp('p', 5))}
          style={{
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
          }}
        >
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mb', 3),
            )}
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {t('performance.slowEndpoints', {}, { defaultValue: '// slow endpoints' })}
          </p>
          {worst.length === 0 ? (
            <p
              data-testid="performance-empty"
              className={cm.cn(cm.fontFamily('mono'), cm.textSize('xs'))}
              style={{ color: 'var(--color-text-secondary)' }}
            >
              {t('performance.empty', {}, { defaultValue: 'No transactions captured yet.' })}
            </p>
          ) : (
            <ul
              data-testid="performance-worst"
              className={cm.cn(cm.divider('y'))}
              style={{ borderColor: 'var(--color-border-subtle)' }}
            >
              {worst.map((e) => {
                const method = methodOf(e.name)
                const path = pathOf(e.name)
                return (
                  <li
                    key={e.name}
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(4),
                      cm.sp('py', 3),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('default'),
                        cm.flexShrink(0),
                      )}
                      style={{
                        backgroundColor:
                          method === 'GET'
                            ? 'var(--color-severity-resolved-light)'
                            : 'var(--color-severity-new-light)',
                        color:
                          method === 'GET'
                            ? 'var(--color-severity-resolved)'
                            : 'var(--color-severity-new)',
                      }}
                    >
                      {method}
                    </span>
                    <span
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.flexFactor(1),
                        cm.textTruncate,
                      )}
                      style={{ color: 'var(--color-text)' }}
                    >
                      {path}
                    </span>
                    <span
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize('xs'),
                        cm.tabularNumbers,
                        cm.w(20),
                        cm.textAlign('right'),
                      )}
                      style={{ color: 'var(--color-severity-warning)' }}
                    >
                      p95 {fmtMs(e.p95)}
                    </span>
                    <span
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize('xs'),
                        cm.tabularNumbers,
                        cm.w(16),
                        cm.textAlign('right'),
                        cm.display('hidden'),
                        cm.when({ from: 'md' }).display('inline'),
                      )}
                      style={{ color: 'var(--color-severity-critical)' }}
                    >
                      {(e.error_rate * 100).toFixed(1)}% err
                    </span>
                    <span
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize('xs'),
                        cm.tabularNumbers,
                        cm.w(20),
                        cm.textAlign('right'),
                        cm.display('hidden'),
                        cm.when({ from: 'lg' }).display('inline'),
                      )}
                      style={{ color: 'var(--color-text-secondary)' }}
                    >
                      {e.throughput.toLocaleString()} samples
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  )
}
