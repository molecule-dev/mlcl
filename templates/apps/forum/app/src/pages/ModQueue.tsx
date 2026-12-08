/**
 * ModQueue — /mod moderator queue.
 *
 * Layout: KPI strip → tabs (Reports / Auto-mod / Mod log) → reported
 * items list with quick-actions, or a chronological log of resolved
 * actions.
 *
 * Backed by `/api/moderation/reports?status=...` (mod-only). The
 * Resolve action posts to `/api/moderation/reports/:id/resolve` with
 * the chosen `action` (dismiss / warn / remove / ban). The "Mod log"
 * tab fetches `?status=resolved` + `?status=dismissed` and renders the
 * combined audit trail.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { getClient as getHttpClient } from '@molecule/app-http'
import { error as logError } from '@molecule/app-logger'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatRelativeTime } from '../utils/threads.js'

const TABS = [
  { id: 'reports', icon: 'flag', labelKey: 'modQueue.tabReports', defaultLabel: 'Reports' },
  { id: 'automod', icon: 'auto_fix', labelKey: 'modQueue.tabAutomod', defaultLabel: 'Auto-mod' },
  { id: 'log', icon: 'history', labelKey: 'modQueue.tabLog', defaultLabel: 'Mod log' },
] as const

type TabId = (typeof TABS)[number]['id']

interface ApiReport {
  id: string
  target_type: 'thread' | 'reply'
  target_id: string
  reporter_id: string
  reason: string
  description: string | null
  status: 'pending' | 'resolved' | 'dismissed'
  action: string | null
  created_at: string
  resolved_at?: string | null
  moderator_id?: string | null
}

const ACTIONS = [
  { id: 'dismiss', label: 'Dismiss', icon: 'check_circle', tone: 'success' },
  { id: 'remove', label: 'Remove', icon: 'delete', tone: 'error' },
  { id: 'warn', label: 'Warn', icon: 'warning', tone: 'warning' },
  { id: 'ban', label: 'Ban', icon: 'block', tone: 'error' },
] as const

export function ModQueue() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [tab, setTab] = useState<TabId>('reports')
  const [reports, setReports] = useState<ApiReport[]>([])
  const [logEntries, setLogEntries] = useState<ApiReport[]>([])
  const [forbidden, setForbidden] = useState(false)
  const [loading, setLoading] = useState(true)
  const [logLoading, setLogLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resolvingId, setResolvingId] = useState<string | null>(null)
  // Session KPI counters — incremented as the moderator works the queue.
  const [sessionResolved, setSessionResolved] = useState(0)
  const [sessionDismissed, setSessionDismissed] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const http = getHttpClient()
      const res = await http.get<ApiReport[] | { error: string }>(
        '/api/moderation/reports?status=pending',
      )
      if (Array.isArray(res.data)) {
        setReports(res.data)
        setForbidden(false)
      } else {
        setReports([])
      }
    } catch (e) {
      const status =
        (e as { status?: number; response?: { status?: number } } | null)?.status ??
        (e as { response?: { status?: number } } | null)?.response?.status
      if (status === 403 || status === 401) {
        setForbidden(true)
      } else {
        setError(t('modQueue.loadError', {}, { defaultValue: 'Could not load reports.' }))
      }
    } finally {
      setLoading(false)
    }
  }, [t])

  /**
   * Loads resolved + dismissed reports for the Mod log tab.
   * Uses two parallel calls because the API filters one status at a time.
   */
  const loadLog = useCallback(async () => {
    setLogLoading(true)
    setError(null)
    try {
      const http = getHttpClient()
      const [resolved, dismissed] = await Promise.all([
        http.get<ApiReport[] | { error: string }>('/api/moderation/reports?status=resolved'),
        http.get<ApiReport[] | { error: string }>('/api/moderation/reports?status=dismissed'),
      ])
      const a = Array.isArray(resolved.data) ? resolved.data : []
      const b = Array.isArray(dismissed.data) ? dismissed.data : []
      const combined = [...a, ...b].sort(
        (x, y) =>
          new Date(y.resolved_at ?? y.created_at).getTime() -
          new Date(x.resolved_at ?? x.created_at).getTime(),
      )
      setLogEntries(combined)
      setForbidden(false)
    } catch (e) {
      const status =
        (e as { status?: number; response?: { status?: number } } | null)?.status ??
        (e as { response?: { status?: number } } | null)?.response?.status
      if (status === 403 || status === 401) {
        setForbidden(true)
      } else {
        setError(t('modQueue.logLoadError', {}, { defaultValue: 'Could not load mod log.' }))
      }
    } finally {
      setLogLoading(false)
    }
  }, [t])

  useEffect(() => {
    if (tab === 'reports') void load()
    if (tab === 'log') void loadLog()
  }, [tab, load, loadLog])

  const handleAction = useCallback(
    async (reportId: string, action: 'dismiss' | 'remove' | 'warn' | 'ban') => {
      setResolvingId(reportId)
      try {
        const http = getHttpClient()
        await http.post(`/api/moderation/reports/${reportId}/resolve`, { action })
        void track({
          name: 'moderation.resolved',
          properties: {
            report_id: reportId,
            action,
            status: action === 'dismiss' ? 'dismissed' : 'resolved',
          },
        })
        setReports((prev) => prev.filter((r) => r.id !== reportId))
        if (action === 'dismiss') {
          setSessionDismissed((n) => n + 1)
        } else {
          setSessionResolved((n) => n + 1)
        }
      } catch (error) {
        logError('modQueue.handleAction', error)
        setError(t('modQueue.resolveFailed', {}, { defaultValue: 'Resolve failed. Try again.' }))
      } finally {
        setResolvingId(null)
      }
    },
    [t],
  )

  const stats = useMemo(
    () => [
      {
        labelKey: 'modQueue.statPending',
        defaultLabel: 'Pending reports',
        value: reports.length,
        tone: 'var(--mol-color-error)',
      },
      {
        labelKey: 'modQueue.statRemoved',
        defaultLabel: 'Resolved this session',
        value: sessionResolved,
        tone: 'var(--color-moderator)',
      },
      {
        labelKey: 'modQueue.statApproved',
        defaultLabel: 'Dismissed this session',
        value: sessionDismissed,
        tone: 'var(--mol-color-success)',
      },
      {
        labelKey: 'modQueue.statAutomod',
        defaultLabel: 'Auto-mod (24h)',
        value: 0,
        tone: 'var(--color-pinned, var(--mol-color-primary))',
      },
    ],
    [reports.length, sessionResolved, sessionDismissed],
  )

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 11 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('modQueue.eyebrow', {}, { defaultValue: 'Moderation' })}
        </span>
        <h1
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('3xl'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('modQueue.title', {}, { defaultValue: 'Mod queue' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}>
          {t(
            'modQueue.subtitle',
            {},
            {
              defaultValue:
                'Reports awaiting review, auto-mod activity, and a log of every action taken.',
            },
          )}
        </p>
      </div>

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gap(3),
          cm.gridColumns(2),
          cm.when({ from: 'md' }).gridColumns(4),
        )}
      >
        {stats.map((stat) => (
          <div
            key={stat.labelKey}
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'xs' }),
              cm.sp('p', 5),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low', 40),
              cm.transition('transform'),
              cm.when({ on: 'hover' }).translateY(-0.5),
              cm.accentCard({ tone: 'custom' }),
            )}
            style={{ ['--mol-accent' as string]: stat.tone }}
          >
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.accentCardLabel({ tone: 'custom' }),
                cm.letterSpacing('widest'),
              )}
            >
              {t(stat.labelKey, {}, { defaultValue: stat.defaultLabel })}
            </span>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                cm.textColor('on-surface'),
              )}
            >
              {stat.value}
            </span>
          </div>
        ))}
      </div>

      <div
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 30),
          cm.flexWrap('wrap'),
        )}
      >
        {TABS.map((current) => {
          const isActive = current.id === tab
          return (
            <button
              key={current.id}
              type="button"
              onClick={() => setTab(current.id)}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.transition('colors'),
                isActive
                  ? cm.cn(
                      cm.textColor('primary'),
                      cm.borderWidth(2, 'bottom'),
                      cm.borderColor('primary'),
                    )
                  : cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.borderWidth(2, 'bottom'),
                      cm.borderColor('transparent'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                    ),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>{current.icon}</span>
              {t(current.labelKey, {}, { defaultValue: current.defaultLabel })}
            </button>
          )
        })}
      </div>

      {tab === 'reports' && (
        <>
          {loading && (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('modQueue.loading', {}, { defaultValue: 'Loading reports…' })}
            </p>
          )}
          {forbidden && (
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', gap: 'sm', align: 'center' }),
                cm.sp('p', 8),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderStyle('dashed'),
                cm.borderColor('outline-variant', undefined, 60),
                cm.textColor('on-surface-variant'),
                cm.textAlign('center'),
              )}
            >
              <p className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
                {t('modQueue.notAuthorized', {}, { defaultValue: 'Moderator access required.' })}
              </p>
              <p className={cm.cn(cm.textSize('sm'))}>
                {t(
                  'modQueue.notAuthorizedHint',
                  {},
                  { defaultValue: 'Promote your account to moderator or admin to review reports.' },
                )}
              </p>
            </div>
          )}
          {error && <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{error}</p>}
          {!loading && !forbidden && reports.length === 0 && !error && (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('modQueue.empty', {}, { defaultValue: 'Inbox zero. Nothing pending.' })}
            </p>
          )}
          <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            {reports.map((r) => (
              <li
                key={r.id}
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 'sm' }),
                  cm.sp('p', 5),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface'),
                  cm.accentCard({ tone: 'custom' }),
                )}
                style={{
                  border: '1px solid color-mix(in srgb, var(--color-moderator) 20%, transparent)',
                  ['--mol-accent' as string]: 'var(--color-moderator)',
                }}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.flexWrap('wrap'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span
                    className={cm.cn(cm.cornerRadius('full'), cm.sp('px', 2.5), cm.sp('py', 0.5))}
                    style={{
                      backgroundColor: 'var(--color-moderator-light, var(--color-moderator-light))',
                      color: 'var(--color-moderator, var(--color-moderator))',
                    }}
                  >
                    {r.target_type === 'thread'
                      ? t('modQueue.kindThread', {}, { defaultValue: 'Thread' })
                      : t('common.reply', {}, { defaultValue: 'Reply' })}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatRelativeTime(r.created_at)}</span>
                </div>
                <h3
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.textSize('base'),
                    cm.textColor('on-surface'),
                    cm.lineHeight('snug'),
                  )}
                >
                  {r.reason}
                </h3>
                {r.description && (
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                    style={{ fontFamily: 'var(--font-family-serif)' }}
                  >
                    {r.description}
                  </p>
                )}
                <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {t('modQueue.targetIdLabel', {}, { defaultValue: 'Target ID' })}:{' '}
                  <code>{r.target_id}</code>
                </span>
                <footer
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'end', gap: 'xs' }),
                    cm.flexWrap('wrap'),
                  )}
                >
                  {ACTIONS.map((action) => (
                    <button
                      key={action.id}
                      type="button"
                      disabled={resolvingId === r.id}
                      onClick={() => void handleAction(r.id, action.id)}
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.fontWeight('semibold'),
                        cm.textSize('xs'),
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.cornerRadius('full'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.when({ on: 'hover' }).bgColor('surface-container-low', 60),
                        cm.transition('colors'),
                        cm.when({ on: 'disabled' }).opacity(50),
                        action.tone === 'error'
                          ? cm.cn(
                              cm.textColor('error'),
                              cm.when({ on: 'hover' }).borderColor('error', undefined, 40),
                            )
                          : action.tone === 'warning'
                            ? cm.cn(
                                cm.textColor('warning'),
                                cm.when({ on: 'hover' }).borderColor('warning', undefined, 40),
                              )
                            : action.tone === 'success'
                              ? cm.cn(
                                  cm.textColor('success'),
                                  cm.when({ on: 'hover' }).borderColor('success', undefined, 40),
                                )
                              : cm.cn(
                                  cm.textColor('primary'),
                                  cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                                ),
                      )}
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>
                        {action.icon}
                      </span>
                      {t(`modQueue.action_${action.id}`, {}, { defaultValue: action.label })}
                    </button>
                  ))}
                </footer>
              </li>
            ))}
          </ul>
        </>
      )}

      {tab === 'automod' && (
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'sm' }),
            cm.sp('p', 6),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface'),
          )}
        >
          <h2
            className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.textColor('on-surface'))}
          >
            {t('modQueue.automodTitle', {}, { defaultValue: 'Auto-mod activity (last 24h)' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'modQueue.automodEmpty',
              {},
              { defaultValue: 'No auto-mod rules configured for this community yet.' },
            )}
          </p>
        </div>
      )}

      {tab === 'log' && (
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('modQueue.logTitle', {}, { defaultValue: 'Mod log' })}
          </h2>
          {logLoading && (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('modQueue.logLoading', {}, { defaultValue: 'Loading log…' })}
            </p>
          )}
          {forbidden && (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('modQueue.notAuthorized', {}, { defaultValue: 'Moderator access required.' })}
            </p>
          )}
          {!logLoading && !forbidden && logEntries.length === 0 && !error && (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('modQueue.logEmpty', {}, { defaultValue: 'No moderation actions yet.' })}
            </p>
          )}
          <ul
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface'),
              cm.divider('y'),
              cm.dividerColor('outline-variant', 30),
            )}
          >
            {logEntries.map((entry) => (
              <li
                key={entry.id}
                className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.sp('p', 4))}
              >
                <div
                  className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}
                >
                  <span
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('xs'),
                      cm.cornerRadius('full'),
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={
                      entry.status === 'dismissed'
                        ? {
                            backgroundColor:
                              'color-mix(in srgb, var(--color-resolved) 12%, transparent)',
                            color: 'var(--color-resolved)',
                          }
                        : {
                            backgroundColor:
                              'color-mix(in srgb, var(--color-moderator) 12%, transparent)',
                            color: 'var(--color-moderator)',
                          }
                    }
                  >
                    {entry.action ?? entry.status}
                  </span>
                  <span
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.textSize('sm'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {entry.target_type === 'thread'
                      ? t('modQueue.kindThread', {}, { defaultValue: 'Thread' })
                      : t('common.reply', {}, { defaultValue: 'Reply' })}{' '}
                    <code className={cm.cn(cm.textColor('on-surface-variant'))}>
                      {entry.target_id.slice(0, 8)}
                    </code>
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('ml', 'auto'),
                    )}
                  >
                    {formatRelativeTime(entry.resolved_at ?? entry.created_at)}
                  </span>
                </div>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  <span className={cm.cn(cm.fontWeight('semibold'))}>{entry.reason}</span>
                  {entry.description ? ` — ${entry.description}` : ''}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export default ModQueue
