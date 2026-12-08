import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { MetricKpiCard } from '../components/MetricKpiCard.js'
import { unwrapList } from '../lib/unwrap.js'

interface MaintenanceWindow {
  id: string
  title: string
  message?: string
  status: 'scheduled' | 'in_progress' | 'verifying' | 'completed'
  scheduled_for: string
  scheduled_until: string
  affected_components: string[]
  scheduled_by?: string
  duration_minutes?: number
}

interface ComponentOption {
  id: string
  name: string
}

function durationMinutes(start: string, end: string): number {
  const s = new Date(start).getTime()
  const e = new Date(end).getTime()
  if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return 0
  return Math.round((e - s) / 60_000)
}

const STATUS_LABEL: Record<MaintenanceWindow['status'], string> = {
  scheduled: 'Scheduled',
  in_progress: 'In progress',
  verifying: 'Verifying',
  completed: 'Completed',
}

const STATUS_COLOR: Record<MaintenanceWindow['status'], string> = {
  scheduled: '#6366f1',
  in_progress: '#f59e0b',
  verifying: '#a78bfa',
  completed: '#10b981',
}

function fmtTimestamp(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  const month = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' })
  return `${month} ${d.getUTCDate()} · ${d.getUTCHours().toString().padStart(2, '0')}:${d.getUTCMinutes().toString().padStart(2, '0')} UTC`
}

export function MaintenanceList() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [windows, setWindows] = useState<MaintenanceWindow[]>([])
  const [loading, setLoading] = useState(true)
  const [components, setComponents] = useState<ComponentOption[]>([])
  const [showAdd, setShowAdd] = useState(false)
  const [adding, setAdding] = useState(false)
  const [addError, setAddError] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const refresh = async () => {
    const [winRes, compRes] = await Promise.all([
      http.get('/api/maintenance'),
      http.get('/api/components').catch(() => null),
    ])
    setWindows(unwrapList<MaintenanceWindow>(winRes))
    if (compRes) setComponents(unwrapList<ComponentOption>(compRes))
  }

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    refresh()
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http])

  const onCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setAdding(true)
    setAddError(null)
    try {
      const startIso = new Date(start).toISOString()
      const endIso = new Date(end).toISOString()
      if (Number.isNaN(new Date(start).getTime()) || Number.isNaN(new Date(end).getTime())) {
        throw new Error(
          t(
            'maintenanceList.invalidDate',
            {},
            { defaultValue: 'Provide a valid start and end time.' },
          ),
        )
      }
      if (new Date(end).getTime() <= new Date(start).getTime()) {
        throw new Error(
          t('maintenanceList.endAfterStart', {}, { defaultValue: 'End must be after start.' }),
        )
      }
      const res = await http.post('/api/maintenance', {
        title: title.trim(),
        message: message.trim() || undefined,
        scheduled_for: startIso,
        scheduled_until: endIso,
        affected_components: Array.from(selected),
      })
      const created = (res.data ?? {}) as { id?: string }
      track({
        name: 'maintenance.scheduled',
        properties: { id: created.id, scheduled_for: startIso },
      })
      setTitle('')
      setMessage('')
      setStart('')
      setEnd('')
      setSelected(new Set())
      setShowAdd(false)
      await refresh()
    } catch (err) {
      setAddError(
        err instanceof Error
          ? err.message
          : t(
              'maintenanceList.createError',
              {},
              { defaultValue: 'Could not schedule maintenance' },
            ),
      )
    } finally {
      setAdding(false)
    }
  }

  const toggleAffected = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const counts = useMemo(() => {
    return {
      scheduled: windows.filter((w) => w.status === 'scheduled').length,
      inProgress: windows.filter((w) => w.status === 'in_progress').length,
      completed: windows.filter((w) => w.status === 'completed').length,
    }
  }, [windows])

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))} data-mol-id="page-maintenance-list">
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
              cm.textColor('secondary'),
              cm.sp('mb', 2),
            )}
          >
            {t(
              'maintenanceList.eyebrow',
              { app: APP_NAME },
              { defaultValue: '$ {{app}} maintenance --next 7d' },
            )}
          </p>
          <h1
            className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {t('maintenanceList.heading', {}, { defaultValue: 'Maintenance windows' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'maintenanceList.subheading',
              {},
              {
                defaultValue:
                  'Scheduled, in-flight, and historical maintenance — pre-announced to subscribers.',
              },
            )}
          </p>
        </div>
        <button
          type="button"
          data-testid="schedule-maintenance-btn"
          onClick={() => setShowAdd((s) => !s)}
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.cornerRadius('md'),
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.transition('all'),
            cm.when({ on: 'hover' }).opacity(90),
          )}
          style={{
            backgroundColor: 'var(--color-status-maintenance)',
            color: 'var(--mol-color-background)',
          }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            event_upcoming
          </span>
          {t('maintenanceList.scheduleCta', {}, { defaultValue: 'Schedule window' })}
        </button>
      </header>

      {showAdd ? (
        <form
          onSubmit={onCreate}
          data-testid="schedule-maintenance-form"
          className={cm.cn(cm.cornerRadius('2xl'), cm.sp('p', 6), cm.sp('mb', 8))}
          style={{
            backgroundColor: 'rgba(30, 41, 59, 0.65)',
            border: '1px solid var(--color-border-card)',
          }}
        >
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('secondary'),
              cm.sp('mb', 3),
            )}
          >
            {t(
              'maintenanceList.scheduleHeading',
              {},
              { defaultValue: 'Schedule maintenance window' },
            )}
          </p>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(3),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
            )}
          >
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              data-testid="maintenance-title"
              placeholder={t(
                'maintenanceList.titlePlaceholder',
                {},
                { defaultValue: 'Title (e.g. DB upgrade)' },
              )}
              className={cm.cn(
                cm.when({ from: 'md' }).columnSpan(2),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('sm'),
              )}
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid var(--color-border-card)',
                color: 'var(--mol-color-text)',
              }}
            />
            <input
              required
              type="datetime-local"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              data-testid="maintenance-start"
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('sm'),
              )}
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid var(--color-border-card)',
                color: 'var(--mol-color-text)',
              }}
            />
            <input
              required
              type="datetime-local"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              data-testid="maintenance-end"
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('sm'),
              )}
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid var(--color-border-card)',
                color: 'var(--mol-color-text)',
              }}
            />
            <textarea
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              data-testid="maintenance-message"
              placeholder={t(
                'maintenanceList.messagePlaceholder',
                {},
                { defaultValue: 'What we will be doing (optional)' },
              )}
              className={cm.cn(
                cm.when({ from: 'md' }).columnSpan(2),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('sm'),
              )}
              style={{
                backgroundColor: 'rgba(15, 23, 42, 0.6)',
                border: '1px solid var(--color-border-card)',
                color: 'var(--mol-color-text)',
              }}
            />
          </div>
          {components.length > 0 ? (
            <div className={cm.cn(cm.sp('mt', 3))}>
              <p
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mb', 2),
                )}
              >
                {t('maintenanceList.affected', {}, { defaultValue: 'Affected components' })}
              </p>
              <div className={cm.cn(cm.display('flex'), cm.flexWrap('wrap'), cm.gap(2))}>
                {components.map((c) => {
                  const checked = selected.has(c.id)
                  return (
                    <label
                      key={c.id}
                      data-testid={`maintenance-affected-${c.id}`}
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(2),
                        cm.sp('px', 2.5),
                        cm.sp('py', 1),
                        cm.cornerRadius('md'),
                        cm.cursor('pointer'),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                      )}
                      style={{
                        backgroundColor: checked
                          ? 'rgba(99, 102, 241, 0.18)'
                          : 'rgba(15, 23, 42, 0.6)',
                        border: `1px solid ${checked ? 'rgba(99, 102, 241, 0.55)' : 'var(--color-border-card)'}`,
                        color: checked ? '#a5b4fc' : 'var(--color-chip-text)',
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleAffected(c.id)}
                        className={cm.cn(cm.accentColor('indigo-500'))}
                      />
                      {c.name}
                    </label>
                  )
                })}
              </div>
            </div>
          ) : null}
          {addError ? (
            <p
              role="alert"
              data-testid="maintenance-form-error"
              className={cm.cn(cm.sp('mt', 3), cm.fontFamily('mono'), cm.textSize({ px: 11 }))}
              style={{ color: 'var(--color-error-text-vivid-on-dark)' }}
            >
              {addError}
            </p>
          ) : null}
          <div
            className={cm.cn(
              cm.sp('mt', 4),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('end'),
              cm.gap(2),
            )}
          >
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1.5),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              style={{
                backgroundColor: 'rgba(30, 41, 59, 0.6)',
                color: 'var(--color-chip-text)',
                border: '1px solid var(--color-border-card)',
              }}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
            <button
              type="submit"
              disabled={adding || !title.trim() || !start || !end}
              data-testid="maintenance-submit"
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1.5),
                cm.cornerRadius('md'),
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
              style={{
                backgroundColor: 'var(--color-status-maintenance)',
                color: 'var(--mol-color-background)',
              }}
            >
              {adding
                ? t('maintenanceList.scheduling', {}, { defaultValue: 'Scheduling…' })
                : t('nav.schedule', {}, { defaultValue: 'Schedule' })}
            </button>
          </div>
        </form>
      ) : null}

      <section
        className={cm.cn(
          cm.display('grid'),
          cm.gap(4),
          cm.gridColumns(1),
          cm.when({ from: 'md' }).gridColumns(3),
          cm.sp('mb', 8),
        )}
      >
        <MetricKpiCard
          eyebrow={t('maintenanceList.kpi.scheduled', {}, { defaultValue: 'Scheduled' })}
          value={String(counts.scheduled)}
          icon="schedule"
          tone="maintenance"
        />
        <MetricKpiCard
          eyebrow={t('status.inProgress', {}, { defaultValue: 'In progress' })}
          value={String(counts.inProgress)}
          icon="sync"
          tone="degraded"
        />
        <MetricKpiCard
          eyebrow={t('common.completed', {}, { defaultValue: 'Completed' })}
          value={String(counts.completed)}
          icon="check_circle"
          tone="operational"
        />
      </section>

      {loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : windows.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('maintenanceList.empty', {}, { defaultValue: 'No maintenance windows on file.' })}
        </p>
      ) : (
        <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
          {windows.map((w) => (
            <li key={w.id}>
              <Link
                to={`/maintenance/${w.id}`}
                className={cm.cn(
                  cm.display('block'),
                  cm.cornerRadius('xl'),
                  cm.sp('px', 5),
                  cm.sp('py', 4),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.when({ on: 'hover' }).shadow('lg'),
                  cm.accentCard({ tone: 'custom' }),
                )}
                style={{
                  backgroundColor: 'rgba(30, 41, 59, 0.6)',
                  border: '1px solid var(--color-border-card)',
                  ['--mol-accent' as string]: STATUS_COLOR[w.status],
                }}
              >
                <div
                  className={cm.flex({
                    align: 'center',
                    justify: 'between',
                    gap: 'sm',
                    wrap: 'wrap',
                  })}
                >
                  <div
                    className={cm.cn(
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                      cm.minW(0),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t('maintenanceList.id', { id: w.id }, { defaultValue: 'MN-{{id}}' })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('extrabold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                      )}
                      style={{ color: STATUS_COLOR[w.status] }}
                    >
                      {STATUS_LABEL[w.status]}
                    </span>
                    <span
                      className={cm.cn(
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 11 }),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {w.duration_minutes ?? durationMinutes(w.scheduled_for, w.scheduled_until)}m
                    </span>
                  </div>
                  <span
                    className={cm.cn(
                      cm.fontFamily('mono'),
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {fmtTimestamp(w.scheduled_for)} → {fmtTimestamp(w.scheduled_until)}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.sp('mt', 2),
                    cm.textSize('lg'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {w.title}
                </h3>
                {w.message ? (
                  <p
                    className={cm.cn(
                      cm.sp('mt', 1),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {w.message}
                  </p>
                ) : null}
                <div
                  className={cm.cn(
                    cm.sp('mt', 3),
                    cm.display('flex'),
                    cm.flexWrap('wrap'),
                    cm.gap(1.5),
                  )}
                >
                  {w.affected_components.map((c) => (
                    <span
                      key={c}
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(1),
                        cm.cornerRadius('md'),
                        cm.sp('px', 2),
                        cm.sp('py', 0.5),
                        cm.fontFamily('mono'),
                        cm.textSize({ px: 10 }),
                      )}
                      style={{
                        backgroundColor: 'var(--color-border-card)',
                        color: 'var(--color-chip-text)',
                      }}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 11 }))}
                        aria-hidden="true"
                      >
                        lan
                      </span>
                      {c}
                    </span>
                  ))}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
