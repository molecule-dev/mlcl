import { useEffect, useMemo, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ProjectBudgetCard } from '../components/ProjectBudgetCard.js'
import { useTimer } from '../lib/TimerContext.js'
import type { ApiClient, ApiProject, ApiTimeEntry } from '../lib/types.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

const COLOR_PRESETS = [
  '#2563eb',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#0ea5e9',
  '#ef4444',
  '#14b8a6',
]

interface ProjectForm {
  name: string
  client_id: string
  color: string
  hourly_rate_cents: string
  budget_cents: string
  billable: boolean
}

function defaultForm(): ProjectForm {
  return {
    name: '',
    client_id: '',
    color: COLOR_PRESETS[0],
    hourly_rate_cents: '',
    budget_cents: '',
    billable: true,
  }
}

type Filter = 'all' | 'billable' | 'over-budget'

export function Projects() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { entriesVersion } = useTimer()

  const [projects, setProjects] = useState<ReadonlyArray<ApiProject>>([])
  const [clients, setClients] = useState<ReadonlyArray<ApiClient>>([])
  const [entries, setEntries] = useState<ReadonlyArray<ApiTimeEntry>>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState<ProjectForm>(() => defaultForm())
  const [submitting, setSubmitting] = useState(false)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get('/api/projects').catch((e: unknown) => e),
      http.get('/api/clients').catch((e: unknown) => e),
      http.get('/api/entries').catch((e: unknown) => e),
    ])
      .then(([p, c, e]) => {
        if (cancelled) return
        if (p instanceof Error) setError(p.message)
        else setProjects(unwrapList<ApiProject>(p))
        if (!(c instanceof Error)) setClients(unwrapList<ApiClient>(c))
        if (!(e instanceof Error)) setEntries(unwrapList<ApiTimeEntry>(e))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, version, entriesVersion])

  const clientById = useMemo(() => new Map(clients.map((c) => [c.id, c])), [clients])

  const trackedSeconds = useMemo(() => {
    const map = new Map<string, number>()
    for (const e of entries) {
      if (!e.project_id) continue
      map.set(e.project_id, (map.get(e.project_id) ?? 0) + (e.duration_seconds ?? 0))
    }
    return map
  }, [entries])

  const visible = useMemo(
    () =>
      projects
        .filter((p) => !p.archived)
        .filter((p) => {
          if (filter === 'billable') return p.billable
          if (filter === 'over-budget') {
            if (!p.budget_cents) return false
            const tracked = trackedSeconds.get(p.id) ?? 0
            const billed = (tracked / 3600) * ((p.hourly_rate_cents ?? 0) / 100)
            return billed * 100 > p.budget_cents
          }
          return true
        }),
    [projects, filter, trackedSeconds],
  )

  const filters: ReadonlyArray<{ key: Filter; label: string }> = [
    { key: 'all', label: t('status.all', {}, { defaultValue: 'All' }) },
    { key: 'billable', label: t('projects.filter.billable', {}, { defaultValue: 'Billable' }) },
    {
      key: 'over-budget',
      label: t('projects.filter.overBudget', {}, { defaultValue: 'Over budget' }),
    },
  ]

  const onCreate = async () => {
    if (!form.name.trim()) {
      setError(t('auth.signup.nameRequired', {}, { defaultValue: 'Name is required.' }))
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const res = await http.post('/api/projects', {
        name: form.name.trim(),
        client_id: form.client_id || null,
        color: form.color,
        hourly_rate_cents: form.hourly_rate_cents ? Number(form.hourly_rate_cents) * 100 : null,
        budget_cents: form.budget_cents ? Number(form.budget_cents) * 100 : null,
        billable: form.billable,
      })
      const created = unwrapSingle<{ id?: string }>(res)
      void track({
        name: 'project.created',
        properties: {
          project_id: created?.id ?? null,
          client_id: form.client_id || null,
          billable: form.billable,
        },
      })
      setForm(defaultForm())
      setShowForm(false)
      setVersion((n) => n + 1)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className={cm.cn(cm.sp('p', 8), cm.stack(6), cm.maxW({ px: 1400 }), cm.sp('mx', 'auto'))}
      data-test="projects-page"
    >
      <section className={cm.flex({ justify: 'between', align: 'end', wrap: 'wrap' })}>
        <div className={cm.stack(2)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontWeight('bold'),
              cm.textColor('blue-600'),
            )}
          >
            {t('projects.eyebrow', {}, { defaultValue: 'Active engagements' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.textColor('foreground'),
            )}
          >
            {t('nav.projects', {}, { defaultValue: 'Projects' })}
          </h1>
          <p className={cm.cn(cm.textSize('lg'), cm.textColor('foreground-secondary'))}>
            {t(
              'projects.subtitle',
              {},
              { defaultValue: 'Color-coded engagements with budgets and burn-down.' },
            )}
          </p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          type="button"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 5),
            cm.sp('py', 2.5),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.gradientDirection('br'),
            cm.gradientFrom('blue-600'),
            cm.gradientTo('emerald-500'),
            cm.textColor('white'),
            cm.shadow('md'),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.transition('all'),
          )}
          data-test="new-project-toggle"
        >
          <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>add</span>
          {t('nav.newProject', {}, { defaultValue: 'New project' })}
        </button>
      </section>

      {error && (
        <p
          className={cm.cn(
            cm.sp('p', 3),
            cm.textSize('sm'),
            cm.textColor('error'),
            cm.bgColor('rose-50'),
            cm.borderWidth(),
            cm.borderColor('rose-200'),
            cm.cornerRadius('lg'),
          )}
          data-test="projects-error"
        >
          {error}
        </p>
      )}

      {showForm && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void onCreate()
          }}
          className={cm.cn(
            cm.sp('p', 6),
            cm.stack(4),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.borderWidth(),
            cm.borderColor('border'),
          )}
          data-test="new-project-form"
        >
          <h2
            className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.textColor('foreground'))}
          >
            {t('projects.formTitle', {}, { defaultValue: 'Create project' })}
          </h2>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.gap(4),
            )}
          >
            <label className={cm.stack(1)}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('foreground-secondary'),
                )}
              >
                {t('projects.form.name', {}, { defaultValue: 'Project name' })}
              </span>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.cornerRadius('lg'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('blue-500', 30),
                )}
                data-test="project-name"
              />
            </label>
            <label className={cm.stack(1)}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('foreground-secondary'),
                )}
              >
                {t('nav.client', {}, { defaultValue: 'Client' })}
              </span>
              <select
                value={form.client_id}
                onChange={(e) => setForm((f) => ({ ...f, client_id: e.target.value }))}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.cornerRadius('lg'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('blue-500', 30),
                )}
                data-test="project-client"
              >
                <option value="">
                  {t('projects.form.noClient', {}, { defaultValue: 'Internal (no client)' })}
                </option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={cm.stack(1)}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('foreground-secondary'),
                )}
              >
                {t('projects.form.rate', {}, { defaultValue: 'Hourly rate (USD)' })}
              </span>
              <input
                type="number"
                min={0}
                step="1"
                value={form.hourly_rate_cents}
                onChange={(e) => setForm((f) => ({ ...f, hourly_rate_cents: e.target.value }))}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.cornerRadius('lg'),
                )}
                data-test="project-rate"
              />
            </label>
            <label className={cm.stack(1)}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('foreground-secondary'),
                )}
              >
                {t('projects.form.budget', {}, { defaultValue: 'Budget (USD)' })}
              </span>
              <input
                type="number"
                min={0}
                step="1"
                value={form.budget_cents}
                onChange={(e) => setForm((f) => ({ ...f, budget_cents: e.target.value }))}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.cornerRadius('lg'),
                )}
                data-test="project-budget"
              />
            </label>
            <div className={cm.stack(2)}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('foreground-secondary'),
                )}
              >
                {t('projects.form.color', {}, { defaultValue: 'Accent color' })}
              </span>
              <div className={cm.cn(cm.flex({ gap: 'xs' }), cm.flexWrap('wrap'))}>
                {COLOR_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, color: c }))}
                    aria-label={c}
                    className={cm.cn(
                      cm.w(8),
                      cm.h(8),
                      cm.roundedFull,
                      cm.borderWidth(2),
                      cm.transition('transform'),
                      form.color === c
                        ? cm.cn(cm.borderColor('slate-900'), cm.scale(110))
                        : cm.borderColor('transparent'),
                    )}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <label className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mt', 6))}>
              <input
                type="checkbox"
                checked={form.billable}
                onChange={(e) => setForm((f) => ({ ...f, billable: e.target.checked }))}
                data-test="project-billable"
              />
              <span className={cm.cn(cm.textSize('sm'), cm.textColor('foreground'))}>
                {t(
                  'projects.form.billable',
                  {},
                  { defaultValue: 'Time on this project is billable' },
                )}
              </span>
            </label>
          </div>
          <div className={cm.cn(cm.flex({ gap: 'sm' }))}>
            <button
              type="submit"
              disabled={submitting}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('inverse-surface'),
                cm.textColor('inverse-on-surface'),
                cm.when({ on: 'hover' }).bgColor('inverse-surface'),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
              data-test="project-submit"
            >
              {submitting
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('projects.save', {}, { defaultValue: 'Create project' })}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.textColor('foreground'),
                cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                cm.transition('colors'),
              )}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
          </div>
        </form>
      )}

      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.sp('px', 1),
          cm.display('inline-flex'),
          cm.bgColor('surface'),
          cm.cornerRadius('full'),
          cm.borderWidth(),
          cm.borderColor('border'),
          cm.alignSelf('start'),
        )}
      >
        {filters.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.transition('colors'),
              filter === f.key
                ? cm.cn(cm.bgColor('inverse-surface'), cm.textColor('inverse-on-surface'))
                : cm.cn(
                    cm.textColor('foreground-secondary'),
                    cm.when({ on: 'hover' }).textColor('foreground'),
                  ),
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p
          className={cm.cn(
            cm.sp('py', 12),
            cm.textCenter,
            cm.textSize('sm'),
            cm.textColor('foreground-secondary'),
          )}
        >
          {t('projects.loading', {}, { defaultValue: 'Loading projects…' })}
        </p>
      ) : visible.length === 0 ? (
        <p
          className={cm.cn(
            cm.sp('py', 12),
            cm.textCenter,
            cm.textSize('sm'),
            cm.textColor('foreground-secondary'),
          )}
          data-test="projects-empty"
        >
          {t(
            'projects.empty',
            {},
            { defaultValue: 'No projects yet. Create your first project above.' },
          )}
        </p>
      ) : (
        <section
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
            cm.gap(4),
          )}
        >
          {visible.map((p) => {
            const tracked = (trackedSeconds.get(p.id) ?? 0) / 3600
            const budgetHours =
              p.budget_cents && p.hourly_rate_cents && p.hourly_rate_cents > 0
                ? p.budget_cents / p.hourly_rate_cents
                : null
            const client = p.client_id ? clientById.get(p.client_id) : null
            return (
              <ProjectBudgetCard
                key={p.id}
                id={p.id}
                clientName={client?.name ?? null}
                name={p.name}
                color={p.color}
                hourlyRate={p.hourly_rate_cents != null ? p.hourly_rate_cents / 100 : null}
                trackedHoursLabel={`${tracked.toFixed(1)}h`}
                budgetHours={budgetHours}
                trackedHours={tracked}
                billable={p.billable}
              />
            )
          })}
        </section>
      )}
    </div>
  )
}

export default Projects
export { Projects as ProjectsPage }
