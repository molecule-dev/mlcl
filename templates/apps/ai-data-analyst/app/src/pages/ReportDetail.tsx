import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { unwrapSingle } from '../lib/unwrap.js'

interface ReportDetail {
  id: string
  title: string
  description: string
  hero: { type: 'bar' | 'line'; series: { label: string; value: number }[] }
  kpis: { label: string; value: string; delta_pct?: number }[]
  sub_charts: { title: string; series: { label: string; value: number }[]; color: string }[]
  ai_summary: string
  data_table: { col: string; values: (string | number)[] }[]
}

function deltaClass(n: number): string {
  const cm = getClassMap()
  if (n > 0) return cm.textColor('success')
  if (n < 0) return cm.textColor('error')
  return ''
}

export function ReportDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()
  const [report, setReport] = useState<ReportDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Extracted so the LoadErrorBanner's Retry re-runs the same load the mount
  // effect uses (the banner owns the retry's pending/disabled state).
  const load = useCallback(async (): Promise<void> => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const res = await http.get(`/api/saved_reports/${id}`)
      setReport(unwrapSingle<ReportDetail>(res))
    } catch (_error) {
      // The request failed — the LoadErrorBanner carries the localized
      // message; nothing further to do with the thrown value.
      setError(t('reportDetail.loadError', {}, { defaultValue: 'Failed to load report.' }))
    } finally {
      setLoading(false)
    }
  }, [http, id, t])

  useEffect(() => {
    void load()
  }, [load])

  if (loading)
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  if (error)
    return (
      <div className={cm.sp('p', 8)}>
        <LoadErrorBanner data-mol-id="report-detail-load-error" message={error} onRetry={load} />
      </div>
    )
  if (!report)
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('error'))}>
        {t('reportDetail.notFound', {}, { defaultValue: 'Report not found.' })}
      </div>
    )

  const heroMax = Math.max(...report.hero.series.map((s) => s.value), 1)
  // Honor the report's stored hero.type: 'line' renders a line chart (mirroring
  // the thumbnail's line render), 'bar' keeps the horizontal-bar list. The type
  // was persisted + served but the detail view always drew bars.
  const heroMin = Math.min(...report.hero.series.map((s) => s.value), 0)
  const heroRange = Math.max(1, heroMax - heroMin)
  const isHeroLine = report.hero.type === 'line'
  const heroLinePoints = report.hero.series
    .map((s, i, arr) => {
      const x = (i / Math.max(1, arr.length - 1)) * 200
      const y = 80 - ((s.value - heroMin) / heroRange) * 72
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(6, 'vertical'))}>
      <Link
        to="/reports"
        className={cm.cn(
          cm.textSize('sm'),
          cm.textPrimary,
          cm.when({ on: 'hover' }).textDecoration('underline'),
        )}
      >
        ← {t('reportDetail.back', {}, { defaultValue: 'All reports' })}
      </Link>

      <div>
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>{report.title}</h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {report.description}
        </p>
      </div>

      <section className={cm.cn(cm.card(), cm.sp('p', 6))}>
        <h2 className={cm.cn(cm.sectionHeading, cm.sp('mb', 4))}>
          {t('reportDetail.heroHeading', {}, { defaultValue: 'Hero chart' })}
        </h2>
        {isHeroLine ? (
          <div>
            <svg
              viewBox="0 0 200 80"
              preserveAspectRatio="none"
              className={cm.cn(cm.w('full'), cm.h(48))}
              aria-hidden="true"
            >
              <path
                d={`M0,80 L${heroLinePoints.split(' ').join(' L')} L200,80 Z`}
                fill="var(--chart-color-1)"
                opacity="0.12"
              />
              <polyline
                points={heroLinePoints}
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
              {report.hero.series.map((s) => (
                <span key={s.label}>{s.label}</span>
              ))}
            </div>
          </div>
        ) : (
          <ul className={cm.spaceBetween(2, 'vertical')}>
            {report.hero.series.map((s) => (
              <li key={s.label}>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.textSize('sm'),
                    cm.sp('mb', 1),
                  )}
                >
                  <span className={cm.fontWeight('medium')}>{s.label}</span>
                  <span className={cm.cn(cm.tabularNumbers, cm.textColor('on-surface-variant'))}>
                    {s.value.toLocaleString()}
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.h(3),
                    cm.roundedFull,
                    cm.bgColor('surface-container'),
                    cm.overflow('hidden'),
                  )}
                >
                  <div
                    className={cm.cn(cm.h('full'), cm.roundedFull)}
                    style={{
                      width: `${(s.value / heroMax) * 100}%`,
                      backgroundColor: 'var(--chart-color-1)',
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Responsive KPI row: 2-up on phones (3-4 across would cram to
          unreadable), full count from `sm` up. */}
      <div
        className={cm.cn(
          cm.grid({ cols: 2, gap: 'md' }),
          report.kpis.length >= 3 ? cm.when({ from: 'lg' }).gridColumns(3) : '',
          report.kpis.length >= 4 ? cm.when({ from: 'lg' }).gridColumns(4) : '',
        )}
      >
        {report.kpis.map((k) => (
          <div key={k.label} className={cm.cn(cm.card(), cm.sp('p', 5))}>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wide'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {k.label}
            </p>
            <p
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.sp('mt', 1),
                cm.tabularNumbers,
              )}
            >
              {k.value}
            </p>
            {k.delta_pct != null ? (
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mt', 1),
                  cm.tabularNumbers,
                  deltaClass(k.delta_pct),
                )}
              >
                {k.delta_pct >= 0 ? '+' : ''}
                {k.delta_pct.toFixed(1)}% {t('reportDetail.momSuffix', {}, { defaultValue: 'MoM' })}
              </p>
            ) : null}
          </div>
        ))}
      </div>

      <div className={cm.cn(cm.grid({ cols: 12, gap: 'md' }))}>
        <section
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(8),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <div
            className={cm.cn(
              cm.grid({ cols: 1, gap: 'md' }),
              cm.when({ from: 'sm' }).gridColumns(2),
            )}
          >
            {report.sub_charts.map((sc, i) => {
              const max = Math.max(...sc.series.map((s) => s.value), 1)
              return (
                <div key={i} className={cm.cn(cm.card(), cm.sp('p', 5))}>
                  <h3
                    className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'), cm.sp('mb', 3))}
                  >
                    {sc.title}
                  </h3>
                  <ul className={cm.spaceBetween(1, 'vertical')}>
                    {sc.series.map((s) => (
                      <li key={s.label}>
                        <div
                          className={cm.cn(
                            cm.flex({ align: 'center', justify: 'between' }),
                            cm.textSize('xs'),
                            cm.sp('mb', 1),
                          )}
                        >
                          <span>{s.label}</span>
                          <span
                            className={cm.cn(cm.tabularNumbers, cm.textColor('on-surface-variant'))}
                          >
                            {s.value.toLocaleString()}
                          </span>
                        </div>
                        <div
                          className={cm.cn(
                            cm.h(2),
                            cm.roundedFull,
                            cm.bgColor('surface-container'),
                            cm.overflow('hidden'),
                          )}
                        >
                          <div
                            className={cm.cn(cm.h('full'), cm.roundedFull)}
                            style={{
                              width: `${(s.value / max) * 100}%`,
                              backgroundColor: sc.color,
                            }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        </section>

        <aside
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(4),
            cm.card(),
            cm.sp('p', 5),
            cm.spaceBetween(3, 'vertical'),
            cm.position('sticky'),
            cm.offset('top', 24),
          )}
        >
          <h2 className={cm.sectionHeading}>
            ✨ {t('reportDetail.aiSummaryHeading', {}, { defaultValue: 'AI summary' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.whiteSpace('pre-line'))}>{report.ai_summary}</p>
        </aside>
      </div>

      <section className={cm.cn(cm.card(), cm.overflow('hidden'))}>
        <div
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.bgColor('surface-container'),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant'),
          )}
        >
          <h2
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wide'),
            )}
          >
            {t('reportDetail.dataHeading', {}, { defaultValue: 'Full data' })}
          </h2>
        </div>
        {/* overflow-x-auto: wide data tables scroll inside the card on phones
            instead of blowing out the page. */}
        <div className={cm.overflow('auto', 'x')}>
          <table className={cm.w('full')}>
            <thead
              className={cm.cn(
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wide'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <tr>
                {report.data_table.map((c) => (
                  <th
                    key={c.col}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.textAlign('left'),
                      cm.fontFamily('mono'),
                    )}
                  >
                    {c.col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant'))}>
              {report.data_table[0]?.values.map((_, rowIdx) => (
                <tr key={rowIdx}>
                  {report.data_table.map((c) => (
                    <td
                      key={c.col}
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.tabularNumbers,
                        cm.fontFamily('mono'),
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
    </div>
  )
}
