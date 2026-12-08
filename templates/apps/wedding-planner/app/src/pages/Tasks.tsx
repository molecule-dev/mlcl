import { useCallback, useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

interface Task {
  id: string
  title: string
  category: string
  due_date: string | null
  done: boolean
}

interface TasksResponse {
  tasks: Task[]
  total: number
  done: number
}

/** Formats a date-only `YYYY-MM-DD` calendar date. Rendered with
 *  `timeZone: 'UTC'` so west-of-UTC browsers don't shift the day back. */
function formatDate(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(`${iso}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

/** A task is overdue once its calendar day has fully passed in the
 *  VIEWER'S timezone — string-comparing YYYY-MM-DD avoids both the
 *  due-today-flagged-overdue bug and UTC-parsing shifts. */
function isOverdue(task: Task): boolean {
  if (task.done || !task.due_date) return false
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return task.due_date < today
}

const EMPTY_FORM = {
  title: '',
  category: 'planning',
  due_date: '',
}

export function Tasks() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [data, setData] = useState<TasksResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [filter, setFilter] = useState<'all' | 'open' | 'done'>('all')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await http.get('/api/tasks')
      setData(res.data as TasksResponse)
    } catch (e) {
      setError((e as Error).message ?? 'Failed to load tasks')
    } finally {
      setLoading(false)
    }
  }, [http])

  useEffect(() => {
    load()
  }, [load])

  async function addTask(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await http.post('/api/tasks', {
        title: form.title.trim(),
        category: form.category.trim() || 'planning',
        due_date: form.due_date || null,
      })
      void track({
        name: 'task.created',
        properties: { category: form.category.trim() || 'planning' },
      })
      setForm(EMPTY_FORM)
      await load()
    } catch (e) {
      setError((e as Error).message ?? 'Could not add the task')
    } finally {
      setSaving(false)
    }
  }

  async function toggleTask(task: Task) {
    // Optimistic checkbox — feels instant, reconciled by the reload.
    setData((d) =>
      d
        ? {
            ...d,
            tasks: d.tasks.map((x) => (x.id === task.id ? { ...x, done: !x.done } : x)),
            done: d.done + (task.done ? -1 : 1),
          }
        : d,
    )
    try {
      await http.put(`/api/tasks/${task.id}/toggle`, {})
      if (!task.done) {
        void track({ name: 'task.completed', properties: { task_id: task.id } })
      }
    } catch (e) {
      setError((e as Error).message ?? 'Could not update the task')
      await load()
    }
  }

  async function removeTask(id: string) {
    try {
      await http.delete(`/api/tasks/${id}`)
      await load()
    } catch (e) {
      setError((e as Error).message ?? 'Could not delete the task')
    }
  }

  const inputCls = cm.cn(
    cm.w('full'),
    cm.cornerRadius('xl'),
    cm.borderWidth(),
    cm.borderColor('outline-variant', undefined, 60),
    cm.bgColor('input-background'),
    cm.sp('px', 3),
    cm.sp('py', 2),
    cm.when({ on: 'focus' }).outline('none'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringColor('primary', 40),
  )

  const tasks = data?.tasks ?? []
  const visible =
    filter === 'all' ? tasks : tasks.filter((x) => (filter === 'done' ? x.done : !x.done))
  const pct = data && data.total > 0 ? Math.round((data.done / data.total) * 100) : 0

  // Triage buckets for the design's three planning sections. Open tasks only;
  // each bucket renders as a summary panel above the full checklist below.
  const inSevenDays = (() => {
    const d = new Date()
    d.setDate(d.getDate() + 7)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })()
  const openTasks = tasks.filter((x) => !x.done)
  const attention = openTasks.filter((x) => isOverdue(x))
  const thisWeek = openTasks.filter(
    (x) => !isOverdue(x) && x.due_date != null && x.due_date <= inSevenDays,
  )
  const upcoming = openTasks.filter((x) => !attention.includes(x) && !thisWeek.includes(x))

  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.sp('px', 8),
        cm.maxW('4xl'),
        cm.w('full'),
        cm.sp('mx', 'auto'),
      )}
      data-mol-id="page-tasks"
    >
      <header>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
          style={{ color: 'var(--color-accent)' }}
        >
          {t('tasks.eyebrow', {}, { defaultValue: 'Timeline' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('tasks.title', {}, { defaultValue: 'Tasks & master timeline' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 2),
            cm.textColor('on-surface-variant'),
            cm.maxW('xl'),
          )}
        >
          {t(
            'tasks.subtitle',
            {},
            { defaultValue: 'The dated countdown of everything left to do.' },
          )}
        </p>
      </header>

      {error ? (
        <p
          className={cm.cn(
            cm.sp('p', 3),
            cm.sp('mt', 4),
            cm.cornerRadius('xl'),
            cm.bgColor('error-light'),
            cm.textColor('error'),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
          )}
          data-mol-id="tasks-error"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      {/* Progress */}
      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.sp('mt', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.shadow('sm'),
        )}
        data-mol-id="tasks-progress"
      >
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
          <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
            {t(
              'tasks.progress',
              { done: data?.done ?? 0, total: data?.total ?? 0 },
              { defaultValue: '{{done}} of {{total}} complete' },
            )}
          </p>
          <p
            className={cm.cn(cm.textSize('2xl'), cm.fontWeight('extrabold'), cm.tabularNumbers)}
            data-mol-id="tasks-pct"
          >
            {pct}%
          </p>
        </div>
        <div
          className={cm.cn(
            cm.sp('mt', 3),
            cm.h(2.5),
            cm.w('full'),
            cm.cornerRadius('full'),
            cm.overflow('hidden'),
          )}
          style={{ background: 'var(--color-toggle-off)' }}
          role="progressbar"
          aria-label={t('tasks.progressAria', {}, { defaultValue: 'Checklist progress' })}
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={cm.cn(cm.h('full'), cm.cornerRadius('full'))}
            style={{ width: `${pct}%`, background: 'var(--color-primary)' }}
          />
        </div>
      </section>

      {/* Add form */}
      <form
        onSubmit={addTask}
        data-mol-id="tasks-add-form"
        className={cm.cn(
          cm.sp('p', 6),
          cm.sp('mt', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.shadow('sm'),
          cm.display('grid'),
          cm.gap(4),
          cm.when({ from: 'sm' }).gridTemplate([{ fr: 1 }, 'auto', 'auto', 'auto']),
        )}
      >
        <label className={cm.cn(cm.stack(1))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('tasks.form.title', {}, { defaultValue: 'Task' })}
          </span>
          <input
            type="text"
            required
            maxLength={300}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            data-mol-id="tasks-form-title"
            className={inputCls}
          />
        </label>
        <label className={cm.cn(cm.stack(1))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('tasks.form.category', {}, { defaultValue: 'Category' })}
          </span>
          <input
            type="text"
            maxLength={60}
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            data-mol-id="tasks-form-category"
            className={inputCls}
          />
        </label>
        <label className={cm.cn(cm.stack(1))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('tasks.form.due', {}, { defaultValue: 'Due' })}
          </span>
          <input
            type="date"
            value={form.due_date}
            onChange={(e) => setForm({ ...form, due_date: e.target.value })}
            data-mol-id="tasks-form-due"
            className={inputCls}
          />
        </label>
        <div className={cm.cn(cm.flex({ align: 'end' }))}>
          <button
            type="submit"
            disabled={saving || !form.title.trim()}
            data-mol-id="tasks-form-submit"
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 2.5),
              cm.cornerRadius('xl'),
              cm.fontWeight('bold'),
              cm.textColor('white'),
              cm.when({ on: 'disabled' }).opacity(50),
              cm.whiteSpace('nowrap'),
            )}
            style={{ background: 'var(--color-primary)' }}
          >
            {saving
              ? t('tasks.form.saving', {}, { defaultValue: 'Adding…' })
              : t('tasks.form.submit', {}, { defaultValue: 'Add task' })}
          </button>
        </div>
      </form>

      {/* Filters */}
      <div
        className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mt', 6))}
        data-mol-id="tasks-filters"
      >
        {(['all', 'open', 'done'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            data-mol-id={`tasks-filter-${key}`}
            aria-pressed={filter === key}
            className={cm.cn(
              cm.sp('px', 3.5),
              cm.sp('py', 1.5),
              cm.cornerRadius('full'),
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wide'),
              filter === key
                ? cm.textColor('white')
                : cm.cn(cm.textColor('on-surface-variant'), cm.bgColor('surface-container')),
            )}
            style={filter === key ? { background: 'var(--color-primary)' } : undefined}
          >
            {t(`tasks.filter.${key}`, {}, { defaultValue: key })}
          </button>
        ))}
      </div>

      {/* Design triage sections — attention / this week / milestones */}
      <div
        className={cm.cn(
          cm.sp('mt', 6),
          cm.display('grid'),
          cm.gap(4),
          cm.when({ from: 'lg' }).gridColumns(2),
        )}
        data-mol-id="tasks-triage"
      >
        <section
          className={cm.cn(
            cm.sp('p', 5),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
          )}
          data-mol-id="tasks-attention"
        >
          <h2
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('lg'),
              cm.fontWeight('bold'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}
              style={{ color: 'var(--color-error)' }}
              aria-hidden="true"
            >
              priority_high
            </span>
            {t('tasks.attentionTitle', {}, { defaultValue: 'Needs immediate attention' })}
          </h2>
          {attention.length === 0 ? (
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 2),
              )}
            >
              {t(
                'tasks.attentionEmpty',
                {},
                { defaultValue: 'Nothing overdue — the timeline is calm.' },
              )}
            </p>
          ) : (
            <ul className={cm.cn(cm.stack(2), cm.sp('mt', 3))}>
              {attention.map((task) => (
                <li
                  key={task.id}
                  data-mol-id={`tasks-attention-${task.id}`}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container'),
                  )}
                  style={{ borderInlineStart: '3px solid var(--color-error)' }}
                >
                  <span
                    className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'), cm.textTruncate)}
                  >
                    {task.title}
                  </span>
                  <span
                    className={cm.cn(cm.textSize('xs'), cm.flexShrink(0), cm.fontWeight('bold'))}
                    style={{ color: 'var(--color-error)' }}
                  >
                    {formatDate(task.due_date)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section
          className={cm.cn(
            cm.sp('p', 5),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
          )}
          data-mol-id="tasks-week"
        >
          <h2
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('lg'),
              cm.fontWeight('bold'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}
              style={{ color: 'var(--color-accent)' }}
              aria-hidden="true"
            >
              event_upcoming
            </span>
            {t('tasks.weekTitle', {}, { defaultValue: "This week's focus" })}
          </h2>
          {thisWeek.length === 0 ? (
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 2),
              )}
            >
              {t('tasks.weekEmpty', {}, { defaultValue: 'Nothing due in the next seven days.' })}
            </p>
          ) : (
            <ul className={cm.cn(cm.stack(2), cm.sp('mt', 3))}>
              {thisWeek.map((task) => (
                <li
                  key={task.id}
                  data-mol-id={`tasks-week-${task.id}`}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container'),
                  )}
                >
                  <span
                    className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'), cm.textTruncate)}
                  >
                    {task.title}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.flexShrink(0),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {formatDate(task.due_date)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Later milestones */}
        <section
          className={cm.cn(
            cm.sp('p', 5),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
            cm.when({ from: 'lg' }).columnSpan(2),
          )}
          data-mol-id="tasks-milestones"
        >
          <h2
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('lg'),
              cm.fontWeight('bold'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}
              style={{ color: 'var(--color-secondary)' }}
              aria-hidden="true"
            >
              flag
            </span>
            {t('tasks.milestonesTitle', {}, { defaultValue: 'Upcoming milestones' })}
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'tasks.milestonesCount',
                { count: upcoming.length },
                { defaultValue: '{{count}} scheduled' },
              )}
            </span>
          </h2>
          {upcoming.length === 0 ? (
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 2),
              )}
            >
              {t(
                'tasks.milestonesEmpty',
                {},
                { defaultValue: 'Nothing scheduled further out yet.' },
              )}
            </p>
          ) : (
            <ul
              className={cm.cn(
                cm.sp('mt', 3),
                cm.display('grid'),
                cm.gap(2),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.when({ from: 'lg' }).gridColumns(3),
              )}
            >
              {upcoming.slice(0, 6).map((task) => (
                <li
                  key={task.id}
                  data-mol-id={`tasks-milestone-${task.id}`}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container'),
                  )}
                >
                  <span
                    className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'), cm.textTruncate)}
                  >
                    {task.title}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.flexShrink(0),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {formatDate(task.due_date)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* List */}
      <ul className={cm.cn(cm.stack(2), cm.sp('mt', 4))} data-mol-id="tasks-list">
        {loading ? (
          <li className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('common.loading', {}, { defaultValue: 'Loading…' })}
          </li>
        ) : visible.length === 0 ? (
          <li className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'tasks.empty',
              {},
              { defaultValue: 'Nothing here — add the next thing to do above.' },
            )}
          </li>
        ) : (
          visible.map((task) => {
            const overdue = isOverdue(task)
            return (
              <li
                key={task.id}
                data-mol-id={`task-row-${task.id}`}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                )}
                style={overdue ? { borderColor: 'var(--color-error)' } : undefined}
              >
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={() => toggleTask(task)}
                  aria-label={t(
                    'tasks.toggleAria',
                    { title: task.title },
                    { defaultValue: 'Mark “{{title}}” done' },
                  )}
                  data-mol-id={`task-toggle-${task.id}`}
                  className={cm.cn(
                    cm.w(5),
                    cm.h(5),
                    cm.cornerRadius('default'),
                    cm.accentColor('current'),
                  )}
                  style={{ accentColor: 'var(--color-primary)' }}
                />
                <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                  <p
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textTruncate,
                      task.done &&
                        cm.cn(
                          cm.textDecoration('line-through'),
                          cm.textColor('on-surface-variant'),
                        ),
                    )}
                  >
                    {task.title}
                  </p>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {task.category}
                    {task.due_date ? ` · ${formatDate(task.due_date)}` : ''}
                  </p>
                </div>
                {overdue ? (
                  <span
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('full'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={{
                      background: 'var(--color-budget-over-bg)',
                      color: 'var(--color-budget-over)',
                    }}
                  >
                    {t('tasks.overdue', {}, { defaultValue: 'Overdue' })}
                  </span>
                ) : null}
                <ConfirmButton
                  label={
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                      aria-hidden="true"
                    >
                      delete
                    </span>
                  }
                  confirmLabel={t(
                    'tasks.deleteConfirm',
                    { title: task.title },
                    { defaultValue: `Delete “${task.title}”?` },
                  )}
                  aria-label={t(
                    'tasks.removeAria',
                    { title: task.title },
                    { defaultValue: 'Delete “{{title}}”' },
                  )}
                  onConfirm={() => removeTask(task.id)}
                  data-mol-id={`task-remove-${task.id}`}
                  disarmSeconds={5}
                  size="sm"
                  color="error"
                  variant="ghost"
                />
              </li>
            )
          })
        )}
      </ul>
    </div>
  )
}

export default Tasks
