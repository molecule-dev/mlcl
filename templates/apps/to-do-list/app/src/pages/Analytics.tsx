import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { listProjects, listTasks, type Priority, type Project, type Task } from '../lib/api.js'

const PRIORITY_LABEL: Record<Priority, string> = {
  1: 'P1 · High',
  2: 'P2 · Medium',
  3: 'P3 · Low',
  4: 'P4 · None',
}

const PRIORITY_BAR: Record<Priority, string> = {
  get 1() {
    return getClassMap().bgColor('red-500')
  },
  get 2() {
    return getClassMap().bgColor('amber-500')
  },
  get 3() {
    return getClassMap().bgColor('indigo-600')
  },
  get 4() {
    return getClassMap().bgColor('border-secondary')
  },
}

interface SummaryCardProps {
  eyebrow: string
  value: string
  helper: string
  tone?: 'primary' | 'success' | 'warning'
}

function SummaryCard({ eyebrow, value, helper, tone = 'primary' }: SummaryCardProps) {
  const cm = getClassMap()
  const accent =
    tone === 'success'
      ? cm.textColor('success')
      : tone === 'warning'
        ? cm.textColor('error')
        : cm.textColor('primary')
  return (
    <div className={cm.cn(cm.card(), cm.sp('p', 6))}>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          accent,
        )}
      >
        {eyebrow}
      </p>
      <p
        className={cm.cn(
          cm.textSize('4xl'),
          cm.fontWeight('bold'),
          cm.tabularNumbers,
          cm.sp('mt', 2),
        )}
      >
        {value}
      </p>
      <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'), cm.sp('mt', 1))}>
        {helper}
      </p>
    </div>
  )
}

export function Analytics() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [tasks, setTasks] = useState<Task[]>([])
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([
      listTasks(http).catch(() => [] as Task[]),
      listProjects(http).catch(() => [] as Project[]),
    ])
      .then(([tasks, projects]) => {
        if (cancelled) return
        setTasks(tasks)
        setProjects(projects)
      })
      .catch(() => {
        if (!cancelled)
          setError(t('analytics.loadError', {}, { defaultValue: 'Failed to load analytics.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const stats = useMemo(() => {
    const total = tasks.length
    const completed = tasks.filter((t) => t.completed).length
    const now = Date.now()
    const weekAgo = now - 7 * 24 * 60 * 60 * 1000
    // Prefer the actual completion timestamp; fall back to due_date for
    // legacy rows without one.
    const completedThisWeek = tasks.filter((t) => {
      if (!t.completed) return false
      const ts = t.completed_at ?? t.due_date
      return ts && new Date(ts).getTime() >= weekAgo
    }).length
    const overdue = tasks.filter((t) => {
      if (t.completed || !t.due_date) return false
      const due = new Date(t.due_date)
      due.setHours(0, 0, 0, 0)
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      return due.getTime() < today.getTime()
    }).length
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0
    return { total, completed, completedThisWeek, overdue, completionRate }
  }, [tasks])

  const byPriority = useMemo(() => {
    const counts: Record<Priority, number> = { 1: 0, 2: 0, 3: 0, 4: 0 }
    for (const task of tasks) counts[task.priority] += 1
    const max = Math.max(1, ...Object.values(counts))
    return ([1, 2, 3, 4] as Priority[]).map((p) => ({
      priority: p,
      count: counts[p],
      pct: Math.round((counts[p] / max) * 100),
    }))
  }, [tasks])

  const topLabels = useMemo(() => {
    const counts = new Map<string, number>()
    for (const task of tasks) {
      for (const label of task.labels) counts.set(label, (counts.get(label) ?? 0) + 1)
    }
    const entries = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)
    const max = Math.max(1, ...entries.map(([, c]) => c))
    return entries.map(([name, count]) => ({ name, count, pct: Math.round((count / max) * 100) }))
  }, [tasks])

  const topProjects = useMemo(() => {
    const counts = new Map<
      string,
      { name: string; color: string; total: number; completed: number }
    >()
    const projectColor = new Map(projects.map((p) => [p.id, p.color]))
    for (const task of tasks) {
      const proj = task.project
      if (!proj) continue
      const existing = counts.get(proj.id)
      if (existing) {
        existing.total += 1
        if (task.completed) existing.completed += 1
      } else {
        counts.set(proj.id, {
          name: proj.name,
          color: projectColor.get(proj.id) ?? '#4f46e5',
          total: 1,
          completed: task.completed ? 1 : 0,
        })
      }
    }
    const entries = [...counts.values()].sort((a, b) => b.total - a.total).slice(0, 5)
    const max = Math.max(1, ...entries.map((e) => e.total))
    return entries.map((entry) => ({ ...entry, pct: Math.round((entry.total / max) * 100) }))
  }, [tasks, projects])

  if (loading) {
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }

  if (error) {
    return <div className={cm.cn(cm.sp('p', 8), cm.textColor('error'))}>{error}</div>
  }

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.spaceBetween(8, 'vertical'),
      )}
    >
      <header>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.sp('mb', 2),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('analytics.eyebrow', {}, { defaultValue: 'Productivity' })}
        </p>
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('nav.analytics', {}, { defaultValue: 'Analytics' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t(
            'analytics.subheading',
            {},
            { defaultValue: 'Completions, streaks, and project velocity at a glance.' },
          )}
        </p>
      </header>

      <section
        className={cm.cn(
          cm.grid({ gap: 'md' }),
          cm.gridColumns(1),
          cm.when({ from: 'sm' }).gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(4),
        )}
      >
        <SummaryCard
          eyebrow={t('nav.total', {}, { defaultValue: 'Total' })}
          value={String(stats.total)}
          helper={t('analytics.summary.totalHelper', {}, { defaultValue: 'Tasks tracked' })}
        />
        <SummaryCard
          eyebrow={t('status.thisWeek', {}, { defaultValue: 'This week' })}
          value={String(stats.completedThisWeek)}
          helper={t(
            'analytics.summary.weekHelper',
            {},
            { defaultValue: 'Completed in the last 7 days' },
          )}
          tone="success"
        />
        <SummaryCard
          eyebrow={t('status.overdue', {}, { defaultValue: 'Overdue' })}
          value={String(stats.overdue)}
          helper={t(
            'analytics.summary.overdueHelper',
            {},
            { defaultValue: 'Need attention today' },
          )}
          tone="warning"
        />
        <SummaryCard
          eyebrow={t('analytics.summary.rateEyebrow', {}, { defaultValue: 'Completion rate' })}
          value={`${stats.completionRate}%`}
          helper={t(
            'analytics.summary.rateHelper',
            { completed: stats.completed, total: stats.total },
            { defaultValue: '{{completed}} of {{total}} all-time' },
          )}
        />
      </section>

      <section
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(2),
        )}
      >
        <div className={cm.cn(cm.card(), cm.sp('p', 6))}>
          <h2
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wide'),
              cm.textColor('on-surface-variant'),
              cm.sp('mb', 4),
            )}
          >
            {t('analytics.priorityHeading', {}, { defaultValue: 'By priority' })}
          </h2>
          <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
            {byPriority.map((row) => (
              <li key={row.priority}>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('mb', 1),
                  )}
                >
                  <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                    {t(
                      `analytics.priority.p${row.priority}`,
                      {},
                      { defaultValue: PRIORITY_LABEL[row.priority] },
                    )}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.tabularNumbers,
                    )}
                  >
                    {row.count}
                  </span>
                </div>
                <div
                  className={cm.cn(
                    cm.h(2),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-container-high'),
                    cm.overflow('hidden'),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.h('full'),
                      cm.cornerRadius('full'),
                      PRIORITY_BAR[row.priority],
                    )}
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className={cm.cn(cm.card(), cm.sp('p', 6))}>
          <h2
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wide'),
              cm.textColor('on-surface-variant'),
              cm.sp('mb', 4),
            )}
          >
            {t('analytics.labelsHeading', {}, { defaultValue: 'Top labels' })}
          </h2>
          {topLabels.length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.italic)}>
              {t('analytics.labelsEmpty', {}, { defaultValue: 'No labels in use yet.' })}
            </p>
          ) : (
            <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
              {topLabels.map((label) => (
                <li key={label.name}>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.sp('mb', 1),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.fontFamily('mono'),
                      )}
                    >
                      @{label.name}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                      )}
                    >
                      {label.count}
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.h(2),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface-container-high'),
                      cm.overflow('hidden'),
                    )}
                  >
                    <div
                      className={cm.cn(
                        cm.h('full'),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary'),
                      )}
                      style={{ width: `${label.pct}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className={cm.cn(cm.card(), cm.sp('p', 6))}>
        <h2
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wide'),
            cm.textColor('on-surface-variant'),
            cm.sp('mb', 4),
          )}
        >
          {t('analytics.projectsHeading', {}, { defaultValue: 'Top projects' })}
        </h2>
        {topProjects.length === 0 ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.italic)}>
            {t('analytics.projectsEmpty', {}, { defaultValue: 'No projects with tasks yet.' })}
          </p>
        ) : (
          <ul className={cm.cn(cm.spaceBetween(4, 'vertical'))}>
            {topProjects.map((project) => {
              const pct =
                project.total > 0 ? Math.round((project.completed / project.total) * 100) : 0
              return (
                <li key={project.name}>
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.sp('mb', 1),
                    )}
                  >
                    <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                      <span
                        className={cm.cn(cm.h(2.5), cm.w(2.5), cm.cornerRadius('full'))}
                        style={{ backgroundColor: project.color }}
                        aria-hidden="true"
                      />
                      <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                        {project.name}
                      </span>
                    </div>
                    <div className={cm.flex({ align: 'center', gap: 'sm' })}>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.tabularNumbers,
                        )}
                      >
                        {t(
                          'analytics.projectsTotal',
                          { count: project.total },
                          { defaultValue: '{{count}} tasks' },
                        )}
                      </span>
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.roundedFull,
                          cm.sp('py', 0.5),
                          cm.bgColor('success-light'),
                          cm.textColor('success'),
                          cm.tabularNumbers,
                        )}
                      >
                        {t('analytics.projectsPct', { pct }, { defaultValue: '{{pct}}% done' })}
                      </span>
                    </div>
                  </div>
                  <div
                    className={cm.cn(
                      cm.h(2),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface-container-high'),
                      cm.overflow('hidden'),
                    )}
                  >
                    <div
                      className={cm.cn(cm.h('full'), cm.cornerRadius('full'))}
                      style={{ width: `${project.pct}%`, backgroundColor: project.color }}
                    />
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
