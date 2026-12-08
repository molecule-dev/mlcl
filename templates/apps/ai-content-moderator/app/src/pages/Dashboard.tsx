import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { QueueItem } from '../components/QueueItemRow.js'
import { QueueItemRow } from '../components/QueueItemRow.js'
import { SiftLayout } from '../components/SiftLayout.js'
import { SiftStatsCard } from '../components/SiftStatsCard.js'
import type { Verdict } from '../components/VerdictBadge.js'
import { VerdictBadge } from '../components/VerdictBadge.js'

interface SummaryResponse {
  queued: number
  in_review: number
  decided: number
  escalated: number
  total: number
  approved: number
  rejected: number
}

interface VolumeBucket {
  date: string
  label: string
  value: number
  height: number
}

interface VolumeResponse {
  series: VolumeBucket[]
  max: number
}

interface ApiFlaggedRow {
  id: string
  content_preview: string | null
  source: string
  decision: string | null
  status: string
  submitted_at: string
  metadata: { confidence?: number; priority?: QueueItem['priority'] } | null
}

const STATUS_TO_VERDICT: Record<string, Verdict> = {
  queued: 'pending',
  in_review: 'reviewing',
  decided: 'approved',
  escalated: 'escalated',
}

function decisionToVerdict(row: ApiFlaggedRow): Verdict {
  if (row.decision === 'approve') return 'approved'
  if (row.decision === 'reject') return 'rejected'
  if (row.status === 'escalated') return 'escalated'
  return STATUS_TO_VERDICT[row.status] ?? 'pending'
}

function relativeAge(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const minutes = Math.max(1, Math.floor(diff / 60_000))
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export function Dashboard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [summary, setSummary] = useState<SummaryResponse | null>(null)
  const [volume, setVolume] = useState<VolumeBucket[] | null>(null)
  const [recent, setRecent] = useState<QueueItem[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      http.get<SummaryResponse>('/api/moderation/stats/summary'),
      http.get<VolumeResponse>('/api/moderation/stats/volume'),
      http.get<ApiFlaggedRow[]>('/api/moderation/stats/recent'),
    ])
      .then(([summaryRes, volumeRes, recentRes]) => {
        if (cancelled) return
        setSummary(summaryRes.data)
        setVolume(volumeRes.data?.series ?? [])
        setRecent(
          (recentRes.data ?? []).map((row) => ({
            id: row.id,
            preview:
              row.content_preview ??
              t('dashboard.noPreview', {}, { defaultValue: 'No preview available' }),
            source: row.source,
            verdict: decisionToVerdict(row),
            confidence: row.metadata?.confidence ?? 0.5,
            age: relativeAge(row.submitted_at),
            priority: row.metadata?.priority ?? 'normal',
          })),
        )
      })
      .catch(() => {
        if (cancelled) return
        setError(
          t(
            'dashboard.loadError',
            {},
            { defaultValue: 'Could not load dashboard metrics. Try again later.' },
          ),
        )
        setRecent([])
        setVolume([])
        setSummary({
          queued: 0,
          in_review: 0,
          decided: 0,
          escalated: 0,
          total: 0,
          approved: 0,
          rejected: 0,
        })
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const totalDonut = summary?.total ?? 0
  const approvedPct = totalDonut > 0 ? ((summary?.approved ?? 0) / totalDonut) * 100 : 0
  const rejectedPct = totalDonut > 0 ? ((summary?.rejected ?? 0) / totalDonut) * 100 : 0
  const escalatedPct = totalDonut > 0 ? ((summary?.escalated ?? 0) / totalDonut) * 100 : 0
  const pendingPct = Math.max(0, 100 - approvedPct - rejectedPct - escalatedPct)

  const maxVolume = Math.max(0, ...(volume ?? []).map((b) => b.value))

  return (
    <SiftLayout>
      <section>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.when({ from: 'md' }).textSize('5xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.fontFamily('headline'),
            cm.textColor('on-surface'),
            cm.sp('mb', 2),
          )}
        >
          {t('dashboard.heading', {}, { defaultValue: 'Overview' })}
        </h1>
        <p className={cm.cn(cm.textColor('on-surface-variant'), cm.fontFamily('body'))}>
          {t(
            'dashboard.subheading',
            {},
            { defaultValue: 'Monitor your queue and automation performance.' },
          )}
        </p>
        {error && (
          <div
            role="alert"
            className={cm.cn(
              cm.accentCard({ tone: 'warning' }),
              cm.sp('mt', 4),
              cm.cornerRadius('lg'),
              cm.bgColor('warning-light'),
              cm.sp('pr', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.textColor('warning'),
            )}
          >
            {error}
          </div>
        )}
      </section>

      <section
        aria-label={t('dashboard.kpis', {}, { defaultValue: 'KPIs' })}
        className={cm.cn(cm.grid({ cols: 4, gap: 6 }))}
      >
        <SiftStatsCard
          label={t('dashboard.queueVolume', {}, { defaultValue: 'Queue volume' })}
          value={summary?.queued ?? '—'}
          unit={t('dashboard.items', {}, { defaultValue: 'items' })}
          icon="inbox"
          tone="amber"
          bar={summary && summary.total > 0 ? Math.min(1, summary.queued / summary.total) : 0}
        />
        <SiftStatsCard
          label={t('dashboard.approvedTotal', {}, { defaultValue: 'Approved' })}
          value={summary?.approved ?? '—'}
          icon="check_circle"
          tone="emerald"
        />
        <SiftStatsCard
          label={t('dashboard.rejectedTotal', {}, { defaultValue: 'Rejected' })}
          value={summary?.rejected ?? '—'}
          icon="cancel"
          tone="red"
        />
        <SiftStatsCard
          label={t('dashboard.totalReviewed', {}, { defaultValue: 'Total reviewed' })}
          value={summary?.total ?? '—'}
          icon="task_alt"
          tone="primary"
          accented
        />
      </section>

      <section className={cm.cn(cm.grid({ cols: 12, gap: 6 }))}>
        <article
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(4),
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.sp('p', 6),
            cm.display('flex'),
            cm.flexDirection('col'),
          )}
        >
          <h3
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.fontFamily('label'),
              cm.sp('mb', 6),
            )}
          >
            {t('dashboard.verdictBreakdown', {}, { defaultValue: 'Verdict Breakdown' })}
          </h3>
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.justifyContent('center'),
              cm.alignItems('center'),
              cm.h(48),
              cm.position('relative'),
            )}
          >
            <DonutChart
              approvedPct={approvedPct}
              rejectedPct={rejectedPct}
              escalatedPct={escalatedPct}
              pendingPct={pendingPct}
            />
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.display('flex'),
                cm.flexDirection('col'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.pointerEvents('none'),
              )}
            >
              <span
                className={cm.cn(
                  cm.textSize('2xl'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                  cm.fontFamily('headline'),
                  cm.tabularNumbers,
                )}
              >
                {totalDonut}
              </span>
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.textColor('on-surface-variant'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('nav.total', {}, { defaultValue: 'Total' })}
              </span>
            </div>
          </div>
          <ul
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(2),
              cm.gap(3),
              cm.sp('mt', 6),
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <DonutLegend
              color={cm.bgColor('emerald-500')}
              label={t('dashboard.legend.approved', {}, { defaultValue: 'Approved' })}
            />
            <DonutLegend
              color={cm.bgColor('red-500')}
              label={t('dashboard.legend.rejected', {}, { defaultValue: 'Rejected' })}
            />
            <DonutLegend
              color={cm.bgColor('purple-500')}
              label={t('dashboard.legend.escalated', {}, { defaultValue: 'Escalated' })}
            />
            <DonutLegend
              color={cm.bgColor('amber-500')}
              label={t('status.pending', {}, { defaultValue: 'Pending' })}
            />
          </ul>
        </article>

        <article
          className={cm.cn(
            cm.columnSpan(12),
            cm.when({ from: 'lg' }).columnSpan(8),
            cm.cornerRadius('xl'),
            cm.bgColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.sp('p', 6),
          )}
        >
          <header
            className={cm.cn(cm.flex({ justify: 'between', align: 'center' }), cm.sp('mb', 6))}
          >
            <h3
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.fontFamily('label'),
              )}
            >
              {t('dashboard.weeklyVolume', {}, { defaultValue: '7-Day Volume' })}
            </h3>
            <Link
              to="/analytics"
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('primary'),
                cm.fontWeight('medium'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(1),
              )}
            >
              {t('dashboard.viewReport', {}, { defaultValue: 'View report' })}
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>
                arrow_forward
              </span>
            </Link>
          </header>
          {volume === null ? (
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('py', 12),
                cm.textAlign('center'),
              )}
            >
              {t('dashboard.volumeLoading', {}, { defaultValue: 'Loading volume…' })}
            </p>
          ) : volume.length === 0 ? (
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('py', 12),
                cm.textAlign('center'),
              )}
            >
              {t(
                'dashboard.volumeEmpty',
                {},
                { defaultValue: 'No volume yet — submissions will appear here.' },
              )}
            </p>
          ) : (
            <div
              className={cm.cn(
                cm.h(48),
                cm.display('flex'),
                cm.alignItems('end'),
                cm.justifyContent('between'),
                cm.gap(3),
              )}
            >
              {volume.map((bar) => {
                const isMax = maxVolume > 0 && bar.value === maxVolume
                return (
                  <div
                    key={bar.date}
                    className={cm.cn(
                      cm.flexFactor(1),
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.h('full'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.w('full'),
                        cm.flexFactor(1),
                        cm.display('flex'),
                        cm.alignItems('end'),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.w('full'),
                          cm.cornerRadius('md', 'top'),
                          cm.transition('colors'),
                          isMax ? cm.bgColor('primary') : cm.bgColor('surface-container-high'),
                        )}
                        role="img"
                        style={{ height: `${Math.max(2, bar.height * 100)}%` }}
                        aria-label={t(
                          'dashboard.volumeBar',
                          { label: bar.label, count: bar.value },
                          { defaultValue: `${bar.label} ${bar.value} items` },
                        )}
                        title={t(
                          'dashboard.volumeBarTitle',
                          { count: bar.value },
                          { defaultValue: `${bar.value} items` },
                        )}
                      />
                    </div>
                    <span
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.fontWeight('bold'),
                        isMax ? cm.textColor('primary') : cm.textColor('on-surface-variant'),
                      )}
                    >
                      {bar.label}
                    </span>
                  </div>
                )
              })}
            </div>
          )}
        </article>
      </section>

      <section
        className={cm.cn(
          cm.cornerRadius('xl'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
          cm.overflow('hidden'),
        )}
      >
        <header
          className={cm.cn(
            cm.flex({ justify: 'between', align: 'center' }),
            cm.sp('px', 6),
            cm.sp('py', 5),
          )}
        >
          <h3
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.fontFamily('label'),
            )}
          >
            {t('dashboard.recentItems', {}, { defaultValue: 'Recent items' })}
          </h3>
          <Link
            to="/queue"
            className={cm.cn(
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-container'),
              cm.textColor('white'),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('lg'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.when({ on: 'hover' }).shadow('md'),
              cm.transition('shadow'),
            )}
          >
            {t('dashboard.manageQueue', {}, { defaultValue: 'Manage queue' })}
          </Link>
        </header>
        <div className={cm.cn(cm.overflow('auto', 'x'))}>
          <table className={cm.cn(cm.w('full'), cm.textAlign('left'), cm.tableBorders('collapse'))}>
            <thead>
              <tr
                className={cm.cn(
                  cm.bgColor('surface-container-low'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('bold'),
                )}
              >
                <th
                  className={cm.cn(
                    cm.sp('py', 3),
                    cm.sp('px', 4),
                    cm.w(12),
                    cm.textAlign('center'),
                  )}
                ></th>
                <th className={cm.cn(cm.sp('py', 3), cm.sp('px', 4), cm.w('1/3'))}>
                  {t('queue.col.preview', {}, { defaultValue: 'Content preview' })}
                </th>
                <th className={cm.cn(cm.sp('py', 3), cm.sp('px', 4))}>
                  {t('queue.col.source', {}, { defaultValue: 'Source' })}
                </th>
                <th className={cm.cn(cm.sp('py', 3), cm.sp('px', 4))}>
                  {t('queue.col.verdict', {}, { defaultValue: 'Verdict' })}
                </th>
                <th className={cm.cn(cm.sp('py', 3), cm.sp('px', 4), cm.textAlign('center'))}>
                  {t('queue.col.confidence', {}, { defaultValue: 'Confidence' })}
                </th>
                <th className={cm.cn(cm.sp('py', 3), cm.sp('px', 4), cm.textAlign('right'))}>
                  {t('queue.col.time', {}, { defaultValue: 'Time' })}
                </th>
              </tr>
            </thead>
            <tbody
              className={cm.cn(
                cm.textSize('sm'),
                cm.divider('y'),
                cm.dividerColor('surface-container'),
                cm.textColor('on-surface'),
                cm.bgColor('surface-container-lowest'),
              )}
            >
              {recent === null && (
                <tr>
                  <td
                    colSpan={6}
                    className={cm.cn(
                      cm.sp('px', 6),
                      cm.sp('py', 10),
                      cm.textAlign('center'),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('dashboard.recentLoading', {}, { defaultValue: 'Loading recent items…' })}
                  </td>
                </tr>
              )}
              {recent !== null && recent.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className={cm.cn(
                      cm.sp('px', 6),
                      cm.sp('py', 10),
                      cm.textAlign('center'),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('dashboard.recentEmpty', {}, { defaultValue: 'No items submitted yet.' })}
                  </td>
                </tr>
              )}
              {recent?.map((item) => (
                <QueueItemRow key={item.id} item={item} />
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.cornerRadius('xl'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
          cm.sp('p', 6),
        )}
      >
        <div>
          <h3
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface'),
              cm.fontFamily('headline'),
            )}
          >
            {t('dashboard.activeRules', {}, { defaultValue: 'Active rules' })}
          </h3>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 1))}
          >
            {t(
              'dashboard.activeRulesBody',
              {},
              { defaultValue: 'Manage automation rules in the rule builder.' },
            )}
          </p>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(2))}>
          <VerdictBadge
            verdict="auto_moderated"
            label={t('dashboard.autoBadge', {}, { defaultValue: 'AUTO' })}
          />
          <Link
            to="/rules"
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('primary'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('dashboard.editRules', {}, { defaultValue: 'Edit rules' })}
          </Link>
        </div>
      </section>
    </SiftLayout>
  )
}

function DonutChart({
  approvedPct,
  rejectedPct,
  escalatedPct,
  pendingPct,
}: {
  approvedPct: number
  rejectedPct: number
  escalatedPct: number
  pendingPct: number
}) {
  const cm = getClassMap()
  let offset = 0
  const segments: Array<{ length: number; color: string }> = [
    { length: approvedPct, color: '#16a34a' },
    { length: rejectedPct, color: '#dc2626' },
    { length: escalatedPct, color: '#a855f7' },
    { length: pendingPct, color: '#f59e0b' },
  ]
  return (
    <svg
      viewBox="0 0 36 36"
      className={cm.cn(cm.w(40), cm.h(40), cm.rotate(-90))}
      aria-hidden="true"
    >
      <circle
        cx="18"
        cy="18"
        r="14"
        fill="none"
        stroke="var(--color-surface-container-high)"
        strokeWidth="6"
      />
      {segments.map((s, i) => {
        const dash = `${s.length} 100`
        const node = (
          <circle
            key={i}
            cx="18"
            cy="18"
            r="14"
            fill="none"
            stroke={s.color}
            strokeWidth="6"
            strokeDasharray={dash}
            strokeDashoffset={-offset}
            pathLength={100}
          />
        )
        offset += s.length
        return node
      })}
    </svg>
  )
}

function DonutLegend({ color, label }: { color: string; label: string }) {
  const cm = getClassMap()
  return (
    <li className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(2))}>
      <span
        className={[cm.w(3), cm.h(3), cm.cornerRadius('full'), color].join(' ')}
        aria-hidden="true"
      />
      <span>{label}</span>
    </li>
  )
}

export default Dashboard
