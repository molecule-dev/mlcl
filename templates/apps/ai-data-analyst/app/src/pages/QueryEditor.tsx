import { useState } from 'react'

import { track } from '@molecule/app-analytics'
import { copyTextWithFallback } from '@molecule/app-clipboard'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { AskClarionBar } from '../components/AskClarionBar.js'
import { chartLinePoints } from '../lib/chart.js'
import { unwrapSingle } from '../lib/unwrap.js'

interface QueryResult {
  question: string
  generated_sql: string
  chart_type: 'bar' | 'line' | 'scatter' | 'table'
  series: { label: string; value: number }[]
  rows: { col: string; values: (string | number)[] }[]
  insight?: string
}

const SAMPLE_QUESTIONS = [
  'Top accounts by amount in the last 90 days',
  'Month-over-month event count over the past year',
  'Anomalies in conversion rate for the last 90 days',
  'Correlation between session_duration and event_count',
] as const

/** Prompt the worked example below actually runs when its CTA is pressed. */
const EXAMPLE_PROMPT = 'Average order value by segment for this quarter vs the prior two quarters'

/**
 * Worked example mirroring the QueryEditor design: AOV per customer segment
 * across the last three quarters. Purely presentational sample data — the
 * "Run this example" CTA replaces it with the real query result.
 */
const EXAMPLE_SEGMENTS = ['Enterprise', 'Mid-Market', 'SMB', 'Self-Serve'] as const
const EXAMPLE_QUARTERS = [
  { key: 'q3', label: 'Q3 2025', values: [3845, 1250, 425, 45] },
  { key: 'q2', label: 'Q2 2025', values: [3425, 1155, 434, 39] },
  { key: 'q1', label: 'Q1 2025', values: [3100, 1080, 452, 36] },
] as const
const EXAMPLE_SERIES_TONE = ['var(--chart-color-1)', 'var(--chart-color-2)', 'var(--chart-color-6)']

/**
 * Sample insights shown in the empty-state "Generated Insights" gallery — the
 * same three annotations the design mock carries, so the surface demos the
 * insight shapes before the first real query runs.
 */
const EXAMPLE_INSIGHTS = [
  {
    id: 'enterprise-growth',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('success', 10),
        getClassMap().textColor('success'),
      )
    },
    icon: 'trending_up',
    tag: 'Trend',
    headline: 'Enterprise segment shows 23% YoY growth',
    body: 'Driven primarily by the new Q2 product launch, enterprise AOV has outpaced all other segments.',
  },
  {
    id: 'smb-decline',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('tertiary-container', 15),
        getClassMap().textColor('tertiary-container'),
      )
    },
    icon: 'priority_high',
    tag: 'Anomaly',
    headline: 'SMB AOV decline warrants attention',
    body: 'Despite volume growth, average order value in the SMB tier dropped 2.1% vs Q2.',
  },
  {
    id: 'self-serve-mix',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary', 10),
        getClassMap().textColor('secondary'),
      )
    },
    icon: 'lightbulb',
    tag: 'Recommendation',
    headline: 'Self-Serve volume masking lower AOV',
    body: 'Self-serve accounts for 75% of customer count but only 15% of total revenue. Consider up-sell campaigns.',
  },
] as const

const BAR_TONE = [
  'var(--chart-color-1)',
  'var(--chart-color-2)',
  'var(--chart-color-3)',
  'var(--chart-color-4)',
  'var(--chart-color-5)',
  'var(--chart-color-6)',
  'var(--color-secondary)',
  'var(--color-success)',
  'var(--color-primary)',
  'var(--color-info)',
]

export function QueryEditor() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const listRoute = useListRoute({ filters: { q: {} } })
  const [result, setResult] = useState<QueryResult | null>(null)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  async function ask(prompt: string) {
    setRunning(true)
    setError(null)
    try {
      const res = await http.post('/api/queries', { prompt })
      const r = unwrapSingle<QueryResult>(res)
      if (r) {
        // Domain event: the ask-analyze funnel's success point. The chart the
        // user sees is part of this event (chart_type) — the app has no
        // separate save-chart action to hang a `chart.created` on.
        void track({
          name: 'analysis.run',
          properties: {
            chart_type: r.chart_type,
            series: r.series.length,
            rows: r.rows[0]?.values.length ?? 0,
            has_insight: Boolean(r.insight),
          },
        })
        setResult(r)
      } else
        setError(
          t(
            'queryEditor.emptyResult',
            {},
            { defaultValue: 'No answer returned. Try a different question.' },
          ),
        )
    } catch (err) {
      logError(err instanceof Error ? err : new Error(String(err)))
      setError(
        t(
          'queryEditor.runFailed',
          {},
          { defaultValue: 'Could not run that query. Please try again.' },
        ),
      )
    } finally {
      setRunning(false)
    }
  }

  function downloadCsv() {
    if (!result) return
    // Domain event: export is the query funnel's conversion-like step.
    void track({
      name: 'dataset.exported',
      properties: { format: 'csv', rows: result.rows[0]?.values.length ?? 0 },
    })
    const header = result.rows.map((r) => r.col).join(',')
    const lines: string[] = [header]
    const rowCount = result.rows[0]?.values.length ?? 0
    for (let i = 0; i < rowCount; i++) {
      lines.push(
        result.rows
          .map((r) => {
            const v = r.values[i]
            const s = typeof v === 'string' ? v : String(v ?? '')
            return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
          })
          .join(','),
      )
    }
    const csv = lines.join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `clarion-query-${Date.now()}.csv`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  async function copySql() {
    if (!result) return
    if (await copyTextWithFallback(result.generated_sql)) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } else {
      setError(t('queryEditor.copyFailed', {}, { defaultValue: 'Could not copy to clipboard.' }))
    }
  }

  const max = result ? Math.max(...result.series.map((s) => s.value), 1) : 1
  const linePoints = result ? chartLinePoints(result.series.map((s) => s.value)) : ''

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.flex({ direction: 'col', gap: 6 }))}>
      <header className={cm.flex({ direction: 'col', gap: 1 })}>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.22 }),
            cm.fontWeight('black'),
            cm.textColor('primary'),
          )}
        >
          {t(
            'queryEditor.eyebrow',
            { appName: APP_NAME },
            { defaultValue: 'Ask {{appName}} · Natural-language query' },
          )}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('bold'),
            cm.fontFamily('headline'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('queryEditor.heading', {}, { defaultValue: 'What do you want to know?' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 1),
            cm.textColor('on-surface-variant'),
            cm.maxW('2xl'),
            cm.lineHeight('relaxed'),
          )}
        >
          {t(
            'queryEditor.subhead',
            { appName: APP_NAME },
            {
              defaultValue:
                'Type a question in plain English. {{appName}} picks the chart, runs the SQL, and shows you the lineage.',
            },
          )}
        </p>
      </header>

      <AskClarionBar
        value={listRoute.filters.q ?? ''}
        suggestions={SAMPLE_QUESTIONS}
        loading={running}
        onSubmit={ask}
      />

      {error ? (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('2xl'),
            cm.bgColor('error-container', 30),
            cm.textColor('error'),
            cm.textAlign('center'),
          )}
        >
          {error}
        </div>
      ) : null}

      {!result ? (
        <>
          <section
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', gap: 4 }),
              cm.sp('p', 12),
              cm.textCenter,
              cm.cornerRadius('3xl'),
              cm.bgColor('surface-container-low'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('outline-variant'),
            )}
          >
            <span
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(16),
                cm.h(16),
                cm.roundedFull,
                cm.gradientDirection('br'),
                cm.gradientFrom('primary', 15),
                cm.gradientTo('secondary', 15),
                cm.textColor('primary'),
              )}
            >
              <span
                className={cm.cn('material-symbols-outlined', cm.textSize('3xl'))}
                aria-hidden="true"
              >
                auto_awesome
              </span>
            </span>
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.fontFamily('headline'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'queryEditor.emptyHeading',
                {},
                { defaultValue: 'Pick a suggestion or type your own' },
              )}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.maxW('md'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'queryEditor.emptyBody',
                { appName: APP_NAME },
                {
                  defaultValue:
                    '{{appName}} answers in three pieces: a chart, the underlying data table, and the SQL that ran.',
                },
              )}
            </p>
          </section>

          {/* Worked example — the design's sample analysis, runnable for real.
              Rendered only before the first result so it never competes with
              live output. */}
          <section
            aria-labelledby="query-example-heading"
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 5 }),
              cm.sp('p', 6),
              cm.cornerRadius('3xl'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.shadow('sm'),
            )}
          >
            <header
              className={cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 3 })}
            >
              <div className={cm.flex({ direction: 'col', gap: 1 })}>
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 1 }),
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.roundedFull,
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.fontWeight('black'),
                    cm.bgColor('primary', 10),
                    cm.textColor('primary'),
                    cm.alignSelf('start'),
                  )}
                >
                  <span
                    className={cm.cn('material-symbols-outlined', cm.textSize('xs'))}
                    aria-hidden="true"
                  >
                    auto_awesome
                  </span>
                  {t('queryEditor.exampleBadge', {}, { defaultValue: 'Example analysis' })}
                </span>
                <h3
                  id="query-example-heading"
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('semibold'),
                    cm.fontFamily('headline'),
                    cm.textColor('on-surface'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t(
                    'queryEditor.exampleChartTitle',
                    {},
                    { defaultValue: 'Average Order Value by Segment Q3 2025' },
                  )}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => void ask(EXAMPLE_PROMPT)}
                disabled={running}
                data-mol-id="query-example-run"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.roundedFull,
                  cm.gradientDirection('br'),
                  cm.gradientFrom('primary'),
                  cm.gradientTo('primary-container'),
                  cm.textColor('on-primary'),
                  cm.shadow('sm'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.when({ on: 'disabled' }).opacity(50),
                  cm.transition('opacity'),
                  cm.flexShrink(0),
                )}
              >
                <span
                  className={cm.cn('material-symbols-outlined', cm.textSize('base'))}
                  aria-hidden="true"
                >
                  play_arrow
                </span>
                {running
                  ? t('askClarionBar.thinking', {}, { defaultValue: 'Thinking…' })
                  : t('queryEditor.exampleRunCta', {}, { defaultValue: 'Run this example' })}
              </button>
            </header>

            <div className={cm.flex({ align: 'center', gap: 4, wrap: 'wrap' })}>
              {EXAMPLE_QUARTERS.map((q, i) => (
                <span
                  key={q.key}
                  className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.textSize('xs'))}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(
                      cm.display('inline-block'),
                      cm.h(2.5),
                      cm.w(2.5),
                      cm.cornerRadius('sm'),
                    )}
                    style={{ background: EXAMPLE_SERIES_TONE[i] }}
                  />
                  {q.label}
                </span>
              ))}
            </div>

            {/* Grouped bars: one column per segment, one bar per quarter,
                scaled against the largest AOV in the example series. */}
            <div className={cm.flex({ align: 'end', gap: 6 })} aria-hidden="true">
              {EXAMPLE_SEGMENTS.map((seg, si) => (
                <div
                  key={seg}
                  className={cm.cn(
                    cm.flex({ direction: 'col', align: 'center', gap: 2 }),
                    cm.flexFactor(1),
                    cm.minW(0),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'end', justify: 'center', gap: 1 }),
                      cm.h(36),
                      cm.w('full'),
                    )}
                  >
                    {EXAMPLE_QUARTERS.map((q, qi) => {
                      const maxAov = Math.max(...EXAMPLE_QUARTERS[0].values)
                      const pct = Math.max(4, Math.round((q.values[si] / maxAov) * 100))
                      return (
                        <div
                          key={q.key}
                          className={cm.cn(
                            cm.w(4),
                            cm.cornerRadius('md', 'top'),
                            cm.transition('all'),
                            cm.duration(500),
                          )}
                          style={{ height: `${pct}%`, background: EXAMPLE_SERIES_TONE[qi] }}
                        />
                      )
                    })}
                  </div>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface-variant'),
                      cm.textTruncate,
                    )}
                  >
                    {seg}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Generated Insights — the sample annotations from the design, so
              the insight shapes are visible before the first real run. */}
          <section
            aria-labelledby="query-insights-heading"
            className={cm.flex({ direction: 'col', gap: 4 })}
          >
            <h2
              id="query-insights-heading"
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.22 }),
                cm.fontWeight('black'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'queryEditor.generatedInsightsHeading',
                {},
                { defaultValue: 'Generated Insights' },
              )}
            </h2>
            <div
              className={cm.cn(
                cm.grid({ cols: 1, gap: 4 }),
                cm.when({ from: 'md' }).gridColumns(3),
              )}
            >
              {EXAMPLE_INSIGHTS.map((ix) => (
                <article
                  key={ix.id}
                  className={cm.cn(
                    cm.flex({ direction: 'col', gap: 2 }),
                    cm.sp('p', 5),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.shadow('sm'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 1 }),
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.roundedFull,
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.fontWeight('black'),
                      cm.alignSelf('start'),
                      ix.tone,
                    )}
                  >
                    <span
                      className={cm.cn('material-symbols-outlined', cm.textSize('xs'))}
                      aria-hidden="true"
                    >
                      {ix.icon}
                    </span>
                    {t(`queryEditor.exampleInsight.${ix.id}.tag`, {}, { defaultValue: ix.tag })}
                  </span>
                  <h3
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                      cm.lineHeight('snug'),
                    )}
                  >
                    {t(
                      `queryEditor.exampleInsight.${ix.id}.headline`,
                      {},
                      { defaultValue: ix.headline },
                    )}
                  </h3>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.lineHeight('relaxed'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t(`queryEditor.exampleInsight.${ix.id}.body`, {}, { defaultValue: ix.body })}
                  </p>
                </article>
              ))}
            </div>
          </section>
        </>
      ) : (
        <>
          {/* Result hero — gradient frame containing the chart */}
          <section
            className={cm.cn(
              cm.cornerRadius('3xl'),
              cm.sp('p', { px: 1 }),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary', 40),
              cm.gradientVia('secondary', 30),
              cm.gradientTo('tertiary-container', 30),
            )}
          >
            <article
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 5 }),
                cm.sp('p', 6),
                cm.cornerRadius({ rem: 1.45 }),
                cm.bgColor('surface-container-lowest'),
              )}
            >
              <header
                className={cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 3 })}
              >
                <div className={cm.flex({ direction: 'col', gap: 1 })}>
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing({ em: 0.22 }),
                      cm.fontWeight('black'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('queryEditor.questionEyebrow', {}, { defaultValue: 'You asked' })}
                  </span>
                  <h2
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('semibold'),
                      cm.fontFamily('headline'),
                      cm.textColor('on-surface'),
                      cm.lineHeight('snug'),
                    )}
                  >
                    {result.question}
                  </h2>
                </div>
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 1 }),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.roundedFull,
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.bgColor('secondary', 10),
                    cm.textColor('secondary'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                >
                  <span
                    className={cm.cn('material-symbols-outlined', cm.textSize('sm'))}
                    aria-hidden="true"
                  >
                    auto_awesome
                  </span>
                  {t('queryEditor.aiBadge', {}, { defaultValue: 'AI generated' })}
                </span>
              </header>

              {/* Chart — honor the server-chosen chart_type (line/scatter → line, table → table,
                  otherwise a horizontal-bar list), matching the report chart surfaces. */}
              {result.chart_type === 'line' || result.chart_type === 'scatter' ? (
                <div>
                  <svg
                    viewBox="0 0 200 80"
                    preserveAspectRatio="none"
                    className={cm.cn(cm.w('full'), cm.h(48))}
                    aria-hidden="true"
                  >
                    <path
                      d={`M0,80 L${linePoints.split(' ').join(' L')} L200,80 Z`}
                      fill="var(--chart-color-1)"
                      opacity="0.12"
                    />
                    <polyline
                      points={linePoints}
                      fill="none"
                      stroke="var(--chart-color-1)"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <div
                    className={cm.cn(
                      cm.flex({ justify: 'between' }),
                      cm.textSize('xs'),
                      cm.sp('mt', 2),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {result.series.map((s) => (
                      <span key={s.label}>{s.label}</span>
                    ))}
                  </div>
                </div>
              ) : result.chart_type === 'table' ? (
                <div className={cm.overflow('auto', 'x')}>
                  <table className={cm.cn(cm.w('full'), cm.textSize('sm'))}>
                    <thead>
                      <tr>
                        {result.rows.map((c) => (
                          <th
                            key={c.col}
                            className={cm.cn(
                              cm.fontWeight('semibold'),
                              cm.sp('px', 3),
                              cm.sp('py', 2),
                              cm.textAlign('left'),
                              cm.borderWidth(undefined, 'bottom'),
                              cm.borderColor('outline-variant', undefined, 50),
                              cm.textColor('on-surface-variant'),
                            )}
                          >
                            {c.col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({
                        length: result.rows.reduce((n, c) => Math.max(n, c.values.length), 0),
                      }).map((_row, rowIndex) => (
                        <tr key={rowIndex}>
                          {result.rows.map((c) => (
                            <td
                              key={c.col}
                              className={cm.cn(
                                cm.sp('px', 3),
                                cm.sp('py', 2),
                                cm.borderWidth(undefined, 'bottom'),
                                cm.borderColor('outline-variant', undefined, 30),
                                cm.tabularNumbers,
                              )}
                            >
                              {String(c.values[rowIndex] ?? '')}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <ul className={cm.flex({ direction: 'col', gap: 3 })}>
                  {result.series.map((s, i) => (
                    <li key={s.label} className={cm.flex({ direction: 'col', gap: 1 })}>
                      <div
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'between' }),
                          cm.textSize('sm'),
                        )}
                      >
                        <span className={cm.fontWeight('medium')}>{s.label}</span>
                        <span
                          className={cm.cn(
                            cm.tabularNumbers,
                            cm.fontFamily('mono'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {s.value.toLocaleString()}
                        </span>
                      </div>
                      <div
                        className={cm.cn(
                          cm.h(3),
                          cm.cornerRadius('full'),
                          cm.bgColor('surface-container'),
                          cm.overflow('hidden'),
                        )}
                      >
                        <div
                          className={cm.cn(
                            cm.h('full'),
                            cm.cornerRadius('full'),
                            cm.transition('all'),
                            cm.duration(500),
                          )}
                          style={{
                            width: `${(s.value / max) * 100}%`,
                            background: BAR_TONE[i % BAR_TONE.length],
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              {result.insight ? (
                <div
                  className={cm.cn(
                    cm.flex({ gap: 3 }),
                    cm.sp('p', 4),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('secondary', 10),
                    cm.accentCard({ tone: 'custom' }),
                  )}
                  style={{ ['--mol-accent' as string]: 'var(--color-secondary)' }}
                >
                  <span
                    className={cm.cn(
                      'material-symbols-outlined',
                      cm.textSize('lg'),
                      cm.textColor('secondary'),
                      cm.flexShrink(0),
                    )}
                    aria-hidden="true"
                  >
                    auto_awesome
                  </span>
                  <div className={cm.flex({ direction: 'col', gap: 1 })}>
                    <p className={cm.cn(cm.accentCardLabel({ tone: 'custom' }))}>
                      {t('queryEditor.aiSummary', {}, { defaultValue: 'AI summary' })}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.lineHeight('relaxed'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {result.insight}
                    </p>
                  </div>
                </div>
              ) : null}
            </article>
          </section>

          {/* Two-column: data table + SQL */}
          <div
            className={cm.cn(cm.grid({ cols: 1, gap: 5 }), cm.when({ from: 'lg' }).gridColumns(5))}
          >
            <section
              className={cm.cn(
                cm.when({ from: 'lg' }).columnSpan(3),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.overflow('hidden'),
              )}
            >
              <header
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.bgColor('surface-container'),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant', undefined, 40),
                )}
              >
                <h3
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.22 }),
                    cm.fontWeight('black'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('queryEditor.dataHeading', {}, { defaultValue: 'Data' })}
                </h3>
                <button
                  type="button"
                  onClick={downloadCsv}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 1 }),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.roundedFull,
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                    cm.transition('colors'),
                  )}
                >
                  <span
                    className={cm.cn('material-symbols-outlined', cm.textSize('xs'))}
                    aria-hidden="true"
                  >
                    download
                  </span>
                  {t('queryEditor.exportCsv', {}, { defaultValue: 'CSV' })}
                </button>
              </header>
              <div className={cm.overflow('auto', 'x')}>
                <table className={cm.w('full')}>
                  <thead>
                    <tr>
                      {result.rows.map((c) => (
                        <th
                          key={c.col}
                          className={cm.cn(
                            cm.sp('px', 4),
                            cm.sp('py', 3),
                            cm.textAlign('left'),
                            cm.textSize({ px: 10 }),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.fontWeight('black'),
                            cm.fontFamily('mono'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {c.col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
                    {result.rows[0]?.values.map((_, rowIdx) => (
                      <tr
                        key={rowIdx}
                        className={cm.cn(
                          cm.when({ on: 'hover' }).bgColor('surface-container', 50),
                          cm.transition('colors'),
                        )}
                      >
                        {result.rows.map((c) => (
                          <td
                            key={c.col}
                            className={cm.cn(
                              cm.sp('px', 4),
                              cm.sp('py', 3),
                              cm.textSize('sm'),
                              cm.tabularNumbers,
                              cm.fontFamily('mono'),
                              cm.textColor('on-surface'),
                            )}
                          >
                            {c.values[rowIdx]}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section
              className={cm.cn(
                cm.when({ from: 'lg' }).columnSpan(2),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 40),
                cm.overflow('hidden'),
              )}
            >
              <header
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.bgColor('surface-container'),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant', undefined, 40),
                )}
              >
                <h3
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing({ em: 0.22 }),
                    cm.fontWeight('black'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('queryEditor.sqlHeading', {}, { defaultValue: 'Generated SQL' })}
                </h3>
                <button
                  type="button"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 1 }),
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.roundedFull,
                    cm.bgColor('surface-container-lowest'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                    cm.transition('colors'),
                  )}
                  onClick={copySql}
                >
                  <span
                    className={cm.cn('material-symbols-outlined', cm.textSize('xs'))}
                    aria-hidden="true"
                  >
                    {copied ? 'check' : 'content_copy'}
                  </span>
                  {copied
                    ? t('common.copied', {}, { defaultValue: 'Copied' })
                    : t('common.copy', {}, { defaultValue: 'Copy' })}
                </button>
              </header>
              <pre
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.textSize('xs'),
                  cm.fontFamily('mono'),
                  cm.textColor('on-surface'),
                  cm.bgColor('surface-container-low'),
                  cm.overflow('auto', 'x'),
                  cm.lineHeight('relaxed'),
                  cm.whiteSpace('pre'),
                )}
              >
                {result.generated_sql}
              </pre>
            </section>
          </div>
        </>
      )}
    </div>
  )
}

export default QueryEditor
