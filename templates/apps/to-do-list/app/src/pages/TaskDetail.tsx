/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import {
  assignLabel,
  deleteTask,
  getTask,
  type Label,
  listLabels,
  listProjects,
  type Priority,
  type Project,
  type Task,
  toggleTaskCompleted,
  unassignLabel,
  updateTask,
} from '../lib/api.js'

const PRIORITY_RING: Record<Priority, string> = {
  get 1() {
    return getClassMap().borderColor('error')
  },
  get 2() {
    return getClassMap().borderColor('warning')
  },
  get 3() {
    return getClassMap().borderColor('primary')
  },
  get 4() {
    return getClassMap().borderColor('outline')
  },
}

const PRIORITY_BG: Record<Priority, string> = {
  get 1() {
    return getClassMap().bgColor('error')
  },
  get 2() {
    return getClassMap().bgColor('warning')
  },
  get 3() {
    return getClassMap().bgColor('primary')
  },
  get 4() {
    return getClassMap().bgColor('outline')
  },
}

const PRIORITY_LABEL: Record<Priority, string> = {
  1: 'P1 · High',
  2: 'P2 · Medium',
  3: 'P3 · Low',
  4: 'P4 · None',
}

const PRIORITY_PILL: Record<Priority, string> = {
  get 1() {
    return getClassMap().cn(getClassMap().bgColor('error-light'), getClassMap().textColor('error'))
  },
  get 2() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
  get 3() {
    return getClassMap().cn(
      getClassMap().bgColor('indigo-50'),
      getClassMap().textColor('indigo-700'),
    )
  },
  get 4() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
}

function fmtFullDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

interface TaskComment {
  id: string
  task_id: string
  body: string
  created_at: string
}

export function TaskDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [task, setTask] = useState<Task | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [savingTitle, setSavingTitle] = useState(false)
  const [editingTitle, setEditingTitle] = useState(false)
  const [titleDraft, setTitleDraft, fillTitleDraft] = useForm({
    defaultValues: { titleDraft: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify([id]),
  }).asState('titleDraft')
  const [editingDescription, setEditingDescription] = useState(false)
  const [descDraft, setDescDraft, fillDescDraft] = useForm({
    defaultValues: { descDraft: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify([id]),
  }).asState('descDraft')
  const [labelOptions, setLabelOptions] = useState<Label[]>([])
  const [labelMenuOpen, setLabelMenuOpen] = useState(false)
  const [updatingLabel, setUpdatingLabel] = useState(false)
  const [projectOptions, setProjectOptions] = useState<Project[]>([])
  const [editingDue, setEditingDue] = useState(false)
  const [editingProject, setEditingProject] = useState(false)
  const [editingRecurrence, setEditingRecurrence] = useState(false)
  const [comments, setComments] = useState<TaskComment[] | null>(null)
  const [commentDraft, setCommentDraft] = useState('')
  const [postingComment, setPostingComment] = useState(false)

  const loadComments = (taskId: string) => {
    http
      .get<TaskComment[]>(`/tasks/${taskId}/comments`)
      .then((r) => {
        setComments(Array.isArray(r.data) ? r.data : [])
      })
      .catch(() => {
        setComments([])
      })
  }

  useEffect(() => {
    if (!id) return
    loadComments(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const handlePostComment = async () => {
    if (!id || !commentDraft.trim()) return
    setPostingComment(true)
    try {
      const r = await http.post<TaskComment>(`/tasks/${id}/comments`, {
        body: commentDraft.trim(),
      })
      track({ name: 'task.comment_added', properties: { task_id: id } })
      setComments((prev) => [...(prev ?? []), r.data])
      setCommentDraft('')
    } catch (_error) {
      // keep the draft so the text isn't lost; the next submit can retry
    } finally {
      setPostingComment(false)
    }
  }

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    getTask(http, id)
      .then((next) => {
        if (cancelled) return
        setTask(next)
        if (next) {
          fillTitleDraft(next.title)
          fillDescDraft(next.description ?? '')
        }
      })
      .catch(() => {
        if (!cancelled)
          setError(t('taskDetail.loadError', {}, { defaultValue: 'Failed to load task.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http, id, fillTitleDraft, fillDescDraft])

  useEffect(() => {
    let cancelled = false
    listLabels(http)
      .then((items) => {
        if (!cancelled) setLabelOptions(items)
      })
      .catch(() => {
        /* leave label options empty; UI hides the picker if no labels exist */
      })
    listProjects(http)
      .then((items) => {
        if (!cancelled) setProjectOptions(items)
      })
      .catch(() => {
        /* leave project options empty; UI falls back to "Inbox only" */
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const onChangeDueDate = async (next: string) => {
    if (!task) return
    const value = next || null
    const updated = await updateTask(http, task.id, { due_date: value }).catch(() => null)
    if (updated) setTask(updated)
    setEditingDue(false)
  }

  const onChangeProject = async (nextId: string) => {
    if (!task) return
    const value = nextId || null
    const updated = await updateTask(http, task.id, { project_id: value }).catch(() => null)
    if (updated) setTask(updated)
    setEditingProject(false)
  }

  const onChangeRecurrence = async (rule: string) => {
    if (!task) return
    const value = rule || null
    const updated = await updateTask(http, task.id, { recurrence_rule: value }).catch(() => null)
    if (updated) setTask(updated)
    setEditingRecurrence(false)
  }

  const onToggleLabel = async (label: Label) => {
    if (!task) return
    const has = task.labels.includes(label.name)
    setUpdatingLabel(true)
    try {
      if (has) {
        await unassignLabel(http, task.id, label.id)
        setTask({ ...task, labels: task.labels.filter((name) => name !== label.name) })
      } else {
        await assignLabel(http, task.id, label.id)
        setTask({ ...task, labels: [...task.labels, label.name].sort() })
      }
    } catch (_error) {
      // label toggle failure surfaces as a no-op; the next reload will reconcile state
    } finally {
      setUpdatingLabel(false)
    }
  }

  const onToggle = async () => {
    if (!task) return
    const updated = await toggleTaskCompleted(http, task.id).catch(() => null)
    if (updated) {
      setTask(updated)
      void track({
        name: updated.completed ? 'task.completed' : 'task.reopened',
        properties: { task_id: updated.id, source: 'detail' },
      })
    }
  }

  const onSaveTitle = async () => {
    if (!task) return
    const next = titleDraft.trim()
    if (!next || next === task.title) {
      setEditingTitle(false)
      return
    }
    setSavingTitle(true)
    try {
      const updated = await updateTask(http, task.id, { title: next })
      if (updated) setTask(updated)
      setEditingTitle(false)
    } finally {
      setSavingTitle(false)
    }
  }

  const onSaveDescription = async () => {
    if (!task) return
    const next = descDraft.trim()
    if (next === (task.description ?? '').trim()) {
      setEditingDescription(false)
      return
    }
    const updated = await updateTask(http, task.id, { description: next })
    if (updated) setTask(updated)
    setEditingDescription(false)
  }

  const onChangePriority = async (priority: Priority) => {
    if (!task) return
    const updated = await updateTask(http, task.id, { priority })
    if (updated) setTask(updated)
  }

  const onDelete = async () => {
    if (!task) return
    await deleteTask(http, task.id).catch(() => null)
    void track({
      name: 'task.deleted',
      properties: { task_id: task.id, had_project: Boolean(task.project) },
    })
    navigate(task.project ? `/projects/${task.project.id}` : '/inbox')
  }

  if (loading) {
    return (
      <div className={cm.cn(cm.sp('p', 8), cm.textColor('on-surface-variant'))}>
        {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }

  if (error || !task) {
    return (
      <div
        className={cm.cn(cm.sp('px', 8), cm.sp('py', 16), cm.maxW('2xl'), cm.mxAuto, cm.textCenter)}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.roundedFull,
            cm.sp('mb', 4),
            cm.h(16),
            cm.w(16),
            cm.sp('mx', 'auto'),
            cm.bgColor('primary-container', 40),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), cm.textColor('primary'))}
            aria-hidden="true"
          >
            search_off
          </span>
        </div>
        <h1 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'), cm.sp('mb', 1))}>
          {t('taskDetail.notFoundHeading', {}, { defaultValue: 'Task not found' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {error ??
            t(
              'taskDetail.notFound',
              {},
              {
                defaultValue: "We couldn't find that task — it may have been completed or deleted.",
              },
            )}
        </p>
        <Link
          to="/today"
          className={cm.cn(
            cm.sp('mt', 6),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            cm.display('inline-block'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.cornerRadius('md'),
          )}
        >
          {t('taskDetail.backToToday', {}, { defaultValue: 'Back to Today' })}
        </Link>
      </div>
    )
  }

  const backTo = task.project ? `/projects/${task.project.id}` : '/inbox'
  const backLabel = task.project ? task.project.name : t('nav.inbox', {}, { defaultValue: 'Inbox' })

  const description = task.description?.trim() ?? ''

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
        <Link
          to={backTo}
          className={cm.cn(
            cm.textSize('sm'),
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textPrimary,
            cm.when({ on: 'hover' }).textDecoration('underline'),
            'group',
            cm.w('fit'),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('base'),
              cm.when({ group: 'hover' }).translateX(-0.5),
              cm.transition('transform'),
            )}
            aria-hidden="true"
          >
            arrow_back
          </span>
          {backLabel}
        </Link>
        <ConfirmButton
          onConfirm={onDelete}
          label={t('common.delete', {}, { defaultValue: 'Delete' })}
          confirmLabel={t('taskDetail.deleteConfirm', {}, { defaultValue: 'Delete this task?' })}
          disarmSeconds={6}
          aria-label={t('taskDetail.deleteAria', {}, { defaultValue: 'Delete this task' })}
          data-mol-id="task-detail-delete"
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('md'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).bgColor('error', 10),
            cm.when({ on: 'hover' }).textColor('error'),
            cm.when({ on: 'hover' }).borderColor('error'),
          )}
        />
      </div>

      <header className={cm.flex({ align: 'start', gap: 'md' })}>
        <button
          type="button"
          role="checkbox"
          aria-checked={task.completed}
          aria-label={
            task.completed
              ? t('taskDetail.uncheckAria', {}, { defaultValue: 'Mark as incomplete' })
              : t('taskDetail.checkAria', {}, { defaultValue: 'Mark as complete' })
          }
          data-mol-id="task-detail-toggle"
          onClick={onToggle}
          className={cm.cn(
            // Visual circle stays 28px; the `before` pseudo extends the hit
            // area to a 44px touch target without shifting the header.
            cm.position('relative'),
            cm.h(7),
            cm.w(7),
            cm.sp('mt', 1),
            cm.cornerRadius('full'),
            cm.borderWidth(2),
            cm.display('grid'),
            cm.placeItems('center'),
            cm.flexShrink(0),
            cm.when({ part: 'before' }).content(''),
            cm.when({ part: 'before' }).position('absolute'),
            cm.when({ part: 'before' }).inset(-2),
            cm.when({ part: 'before' }).cornerRadius('full'),
            PRIORITY_RING[task.priority],
            task.completed ? PRIORITY_BG[task.priority] : '',
          )}
        >
          {task.completed ? (
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('on-primary'))}
              style={{ fontSize: '18px' }}
              aria-hidden="true"
            >
              check
            </span>
          ) : null}
        </button>
        <div className={cm.flex1}>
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
            {t('taskDetail.eyebrow', {}, { defaultValue: 'Task' })}
          </p>
          {editingTitle ? (
            <input
              type="text"
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={onSaveTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onSaveTitle()
                if (e.key === 'Escape') {
                  setEditingTitle(false)
                  setTitleDraft(task.title)
                }
              }}
              disabled={savingTitle}
              data-mol-id="task-detail-title-input"
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.w('full'),
                cm.bgColor('transparent'),
                cm.borderWidth(2, 'bottom'),
                cm.borderColor('primary'),
                cm.outline('none'),
              )}
            />
          ) : (
            <h1
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
              )}
              data-mol-id="task-detail-title"
            >
              <button
                type="button"
                onClick={() => setEditingTitle(true)}
                className={cm.cn(
                  cm.w('full'),
                  cm.textAlign('left'),
                  cm.cursor('text'),
                  task.completed
                    ? cm.cn(cm.textDecoration('line-through'), cm.textColor('on-surface-variant'))
                    : '',
                )}
              >
                {task.title}
              </button>
            </h1>
          )}
          <div
            className={cm.cn(cm.flex({ gap: 'sm', wrap: 'wrap', align: 'center' }), cm.sp('mt', 3))}
          >
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.roundedFull,
                PRIORITY_PILL[task.priority],
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
              )}
            >
              {PRIORITY_LABEL[task.priority]}
            </span>
            {task.recurring ? (
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.roundedFull,
                  cm.bgColor('success-light'),
                  cm.textColor('success'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                🔁{' '}
                {t(
                  'taskDetail.recurring',
                  { cadence: task.recurring },
                  { defaultValue: '{{cadence}}' },
                )}
              </span>
            ) : null}
            {task.completed ? (
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.roundedFull,
                  cm.bgColor('success-light'),
                  cm.textColor('success'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                )}
              >
                {t('common.completed', {}, { defaultValue: 'Completed' })}
              </span>
            ) : null}
          </div>
        </div>
      </header>

      <section
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
        )}
      >
        <div
          className={cm.cn(cm.when({ from: 'lg' }).columnSpan(2), cm.spaceBetween(6, 'vertical'))}
        >
          <div className={cm.cn(cm.card(), cm.sp('p', 6))}>
            <h2
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wide'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 3),
              )}
            >
              {t('nav.details', {}, { defaultValue: 'Details' })}
            </h2>
            <dl
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.gap(4),
              )}
            >
              <div>
                <dt
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 1),
                  )}
                >
                  {t('form.due', {}, { defaultValue: 'Due' })}
                </dt>
                <dd
                  className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'), cm.tabularNumbers)}
                >
                  {editingDue ? (
                    <input
                      type="date"
                      defaultValue={
                        task.due_date ? new Date(task.due_date).toISOString().slice(0, 10) : ''
                      }
                      onBlur={(e) => onChangeDueDate(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') onChangeDueDate((e.target as HTMLInputElement).value)
                        if (e.key === 'Escape') setEditingDue(false)
                      }}
                      data-mol-id="task-detail-due-input"
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.cornerRadius('md'),
                        cm.bgColor('surface'),
                        cm.textSize('sm'),
                      )}
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEditingDue(true)}
                      data-mol-id="task-detail-due"
                      className={cm.cn(
                        cm.textAlign('left'),
                        cm.when({ on: 'hover' }).textDecoration('underline'),
                      )}
                    >
                      {task.due_date ? (
                        fmtFullDate(task.due_date)
                      ) : (
                        <span
                          className={cm.cn(
                            cm.textColor('on-surface-variant'),
                            cm.fontWeight('normal'),
                          )}
                        >
                          {t('taskDetail.noDue', {}, { defaultValue: 'No due date' })}
                        </span>
                      )}
                    </button>
                  )}
                </dd>
              </div>
              <div>
                <dt
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 1),
                  )}
                >
                  {t('taskDetail.project', {}, { defaultValue: 'Project' })}
                </dt>
                <dd className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                  {editingProject ? (
                    <select
                      defaultValue={task.project?.id ?? ''}
                      onBlur={(e) => onChangeProject(e.target.value)}
                      onChange={(e) => onChangeProject(e.target.value)}
                      data-mol-id="task-detail-project-select"
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.cornerRadius('md'),
                        cm.bgColor('surface'),
                        cm.textSize('sm'),
                      )}
                    >
                      <option value="">{t('nav.inbox', {}, { defaultValue: 'Inbox' })}</option>
                      {projectOptions.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  ) : task.project ? (
                    <button
                      type="button"
                      onClick={() => setEditingProject(true)}
                      data-mol-id="task-detail-project"
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.when({ on: 'hover' }).textDecoration('underline'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.h(2.5), cm.w(2.5), cm.cornerRadius('full'))}
                        style={{ backgroundColor: task.project.color }}
                        aria-hidden="true"
                      />
                      {task.project.name}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEditingProject(true)}
                      data-mol-id="task-detail-project"
                      className={cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.fontWeight('normal'),
                        cm.when({ on: 'hover' }).textDecoration('underline'),
                      )}
                    >
                      {t('nav.inbox', {}, { defaultValue: 'Inbox' })}
                    </button>
                  )}
                  {!editingProject && task.project && (
                    <Link
                      to={`/projects/${task.project.id}`}
                      className={cm.cn(
                        cm.sp('ml', 2),
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).textDecoration('underline'),
                      )}
                      data-mol-id="task-detail-project-open"
                    >
                      {t('taskDetail.openProject', {}, { defaultValue: 'open' })} ↗
                    </Link>
                  )}
                </dd>
              </div>
              <div>
                <dt
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 1),
                  )}
                >
                  {t('taskDetail.recurrence', {}, { defaultValue: 'Recurrence' })}
                </dt>
                <dd className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                  {editingRecurrence ? (
                    <select
                      defaultValue={task.recurrence_rule ?? ''}
                      onBlur={(e) => onChangeRecurrence(e.target.value)}
                      onChange={(e) => onChangeRecurrence(e.target.value)}
                      data-mol-id="task-detail-recurrence-select"
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.cornerRadius('md'),
                        cm.bgColor('surface'),
                        cm.textSize('sm'),
                      )}
                    >
                      <option value="">
                        {t('taskDetail.noRecurrence', {}, { defaultValue: 'No recurrence' })}
                      </option>
                      <option value="every 1 day">
                        {t('taskDetail.daily', {}, { defaultValue: 'Daily' })}
                      </option>
                      <option value="every 1 week">
                        {t('taskDetail.weekly', {}, { defaultValue: 'Weekly' })}
                      </option>
                      <option value="every 2 weeks">
                        {t('taskDetail.fortnightly', {}, { defaultValue: 'Every 2 weeks' })}
                      </option>
                      <option value="every 1 month">
                        {t('status.monthly', {}, { defaultValue: 'Monthly' })}
                      </option>
                      <option value="every 1 year">
                        {t('taskDetail.yearly', {}, { defaultValue: 'Yearly' })}
                      </option>
                    </select>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEditingRecurrence(true)}
                      data-mol-id="task-detail-recurrence"
                      className={cm.cn(
                        cm.textAlign('left'),
                        cm.when({ on: 'hover' }).textDecoration('underline'),
                      )}
                    >
                      {task.recurring ? (
                        <>🔁 {task.recurring}</>
                      ) : (
                        <span
                          className={cm.cn(
                            cm.textColor('on-surface-variant'),
                            cm.fontWeight('normal'),
                          )}
                        >
                          {t('taskDetail.noRecurrence', {}, { defaultValue: 'No recurrence' })}
                        </span>
                      )}
                    </button>
                  )}
                </dd>
              </div>
              <div>
                <dt
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 1),
                  )}
                >
                  {t('form.priority', {}, { defaultValue: 'Priority' })}
                </dt>
                <dd>
                  <select
                    value={task.priority}
                    onChange={(e) => onChangePriority(Number(e.target.value) as Priority)}
                    data-mol-id="task-detail-priority"
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.textSize('sm'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant'),
                      cm.cornerRadius('md'),
                      cm.bgColor('surface'),
                    )}
                  >
                    {([1, 2, 3, 4] as Priority[]).map((p) => (
                      <option key={p} value={p}>
                        {PRIORITY_LABEL[p]}
                      </option>
                    ))}
                  </select>
                </dd>
              </div>
              <div className={cm.cn(cm.when({ from: 'sm' }).columnSpan(2))}>
                <dt
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 1),
                  )}
                >
                  {t('taskDetail.labels', {}, { defaultValue: 'Labels' })}
                </dt>
                <dd className={cm.cn(cm.flex({ gap: 'sm', wrap: 'wrap', align: 'center' }))}>
                  {task.labels.length === 0 ? (
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.fontWeight('normal'),
                      )}
                    >
                      {t('taskDetail.noLabels', {}, { defaultValue: 'No labels' })}
                    </span>
                  ) : (
                    task.labels.map((label) => {
                      const opt = labelOptions.find((l) => l.name === label)
                      return (
                        <button
                          key={label}
                          type="button"
                          onClick={() => opt && onToggleLabel(opt)}
                          disabled={updatingLabel || !opt}
                          data-mol-id={`task-detail-label-${label}`}
                          aria-label={t(
                            'taskDetail.removeLabelAria',
                            { name: label },
                            { defaultValue: 'Remove label {{name}}' },
                          )}
                          className={cm.cn(
                            cm.sp('px', 2),
                            cm.textSize('xs'),
                            cm.fontWeight('semibold'),
                            cm.roundedFull,
                            cm.sp('py', 0.5),
                            cm.bgColor('surface-container-high'),
                            cm.fontFamily('mono'),
                            cm.when({ on: 'hover' }).bgColor('error-container'),
                            cm.when({ on: 'hover' }).textColor('on-error-container'),
                            cm.when({ on: 'disabled' }).opacity(60),
                          )}
                        >
                          @{label} ×
                        </button>
                      )
                    })
                  )}
                  {labelOptions.length > 0 && (
                    <div className={cm.cn(cm.position('relative'), cm.display('inline-block'))}>
                      <button
                        type="button"
                        onClick={() => setLabelMenuOpen((v) => !v)}
                        data-mol-id="task-detail-add-label"
                        aria-haspopup="menu"
                        aria-expanded={labelMenuOpen}
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.roundedFull,
                          cm.sp('py', 0.5),
                          cm.borderWidth(),
                          cm.borderStyle('dashed'),
                          cm.borderColor('outline-variant'),
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                        )}
                      >
                        + {t('taskDetail.addLabel', {}, { defaultValue: 'Add label' })}
                      </button>
                      {labelMenuOpen && (
                        <div
                          role="menu"
                          data-mol-id="task-detail-label-menu"
                          className={cm.cn(
                            cm.card(),
                            cm.sp('p', 2),
                            cm.position('absolute'),
                            cm.zIndex(10),
                            cm.sp('mt', 1),
                            cm.minW({ rem: 12 }),
                            cm.spaceBetween(1, 'vertical'),
                            cm.shadow('lg'),
                          )}
                        >
                          {labelOptions.map((opt) => {
                            const checked = task.labels.includes(opt.name)
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => onToggleLabel(opt)}
                                disabled={updatingLabel}
                                data-mol-id={`task-detail-label-option-${opt.name}`}
                                className={cm.cn(
                                  cm.sp('px', 2),
                                  cm.sp('py', 1),
                                  cm.textSize('sm'),
                                  cm.w('full'),
                                  cm.display('flex'),
                                  cm.alignItems('center'),
                                  cm.gap(2),
                                  cm.cornerRadius('md'),
                                  cm.textAlign('left'),
                                  cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                                  cm.when({ on: 'disabled' }).opacity(60),
                                )}
                              >
                                <span
                                  className={cm.cn(
                                    cm.h(2.5),
                                    cm.w(2.5),
                                    cm.cornerRadius('full'),
                                    cm.flexShrink(0),
                                  )}
                                  style={{ backgroundColor: opt.color }}
                                  aria-hidden="true"
                                />
                                <span className={cm.cn(cm.fontFamily('mono'))}>@{opt.name}</span>
                                <span
                                  className={cm.cn(
                                    cm.sp('ml', 'auto'),
                                    cm.textColor('on-surface-variant'),
                                  )}
                                  aria-hidden="true"
                                >
                                  {checked ? '✓' : ''}
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </dd>
              </div>
            </dl>
          </div>

          <div className={cm.cn(cm.card(), cm.sp('p', 6))}>
            <div
              className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 3))}
            >
              <h2
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wide'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('form.description', {}, { defaultValue: 'Description' })}
              </h2>
              {!editingDescription && (
                <button
                  type="button"
                  onClick={() => setEditingDescription(true)}
                  data-mol-id="task-detail-edit-description"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textPrimary,
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                  )}
                >
                  {description
                    ? t('common.edit', {}, { defaultValue: 'Edit' })
                    : t('taskDetail.addDescription', {}, { defaultValue: 'Add description' })}
                </button>
              )}
            </div>
            {editingDescription ? (
              <div className={cm.cn(cm.spaceBetween(2, 'vertical'))}>
                <textarea
                  value={descDraft}
                  onChange={(e) => setDescDraft(e.target.value)}
                  rows={5}
                  data-mol-id="task-detail-description-input"
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.w('full'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.cornerRadius('md'),
                    cm.lineHeight('relaxed'),
                  )}
                />
                <div className={cm.cn(cm.display('flex'), cm.justifyContent('end'), cm.gap(2))}>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDescription(false)
                      setDescDraft(description)
                    }}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize('sm'),
                      cm.cornerRadius('md'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                    )}
                  >
                    {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                  </button>
                  <button
                    type="button"
                    onClick={onSaveDescription}
                    data-mol-id="task-detail-save-description"
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.cornerRadius('md'),
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                    )}
                  >
                    {t('common.save', {}, { defaultValue: 'Save' })}
                  </button>
                </div>
              </div>
            ) : description ? (
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.lineHeight('relaxed'),
                  cm.whiteSpace('pre-line'),
                )}
              >
                {description}
              </p>
            ) : (
              <p
                className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.italic)}
              >
                {t(
                  'taskDetail.descriptionEmpty',
                  {},
                  { defaultValue: 'No description yet — add context, links, or success criteria.' },
                )}
              </p>
            )}
          </div>
        </div>

        <aside className={cm.cn(cm.spaceBetween(6, 'vertical'))}>
          <div className={cm.cn(cm.card(), cm.sp('p', 6))}>
            <h2
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wide'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 3),
              )}
            >
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                chat_bubble
              </span>
              {t('taskDetail.activityComments', {}, { defaultValue: 'Activity & Comments' })}
            </h2>
            <ol className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
              <li className={cm.flex({ align: 'start', gap: 'sm' })}>
                <span
                  className={cm.cn(
                    cm.h(2),
                    cm.w(2),
                    cm.sp('mt', 1.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary'),
                    cm.flexShrink(0),
                  )}
                  aria-hidden="true"
                />
                <div className={cm.cn(cm.minW(0))}>
                  <p className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}>
                    {t('taskDetail.activityCreated', {}, { defaultValue: 'Task created' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.tabularNumbers,
                    )}
                  >
                    {fmtDateTime(task.created_at)}
                  </p>
                </div>
              </li>
              {task.due_date && (
                <li className={cm.flex({ align: 'start', gap: 'sm' })}>
                  <span
                    className={cm.cn(
                      cm.h(2),
                      cm.w(2),
                      cm.sp('mt', 1.5),
                      cm.cornerRadius('full'),
                      cm.bgColor('amber-500'),
                      cm.flexShrink(0),
                    )}
                    aria-hidden="true"
                  />
                  <div className={cm.cn(cm.minW(0))}>
                    <p className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}>
                      {t('taskDetail.activityDue', {}, { defaultValue: 'Due date set' })}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                      )}
                    >
                      {fmtFullDate(task.due_date)}
                    </p>
                  </div>
                </li>
              )}
              {task.completed && task.completed_at && (
                <li className={cm.flex({ align: 'start', gap: 'sm' })}>
                  <span
                    className={cm.cn(
                      cm.h(2),
                      cm.w(2),
                      cm.sp('mt', 1.5),
                      cm.cornerRadius('full'),
                      cm.bgColor('emerald-500'),
                      cm.flexShrink(0),
                    )}
                    aria-hidden="true"
                  />
                  <div className={cm.cn(cm.minW(0))}>
                    <p className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}>
                      {t('taskDetail.activityCompleted', {}, { defaultValue: 'Marked complete' })}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                      )}
                    >
                      {fmtDateTime(task.completed_at)}
                    </p>
                  </div>
                </li>
              )}
            </ol>

            <div
              className={cm.cn(
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('outline', undefined, 40),
                cm.sp('pt', 4),
                cm.sp('mt', 4),
              )}
              data-mol-id="task-comments"
            >
              <h3 className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'), cm.sp('mb', 3))}>
                {t('taskDetail.comments', {}, { defaultValue: 'Comments' })}
              </h3>
              {comments === null ? (
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
                </p>
              ) : comments.length === 0 ? (
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'taskDetail.commentsEmpty',
                    {},
                    { defaultValue: 'No comments yet — leave a note for future you.' },
                  )}
                </p>
              ) : (
                <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
                  {comments.map((c) => (
                    <li key={c.id} className={cm.flex({ align: 'start', gap: 'sm' })}>
                      <span
                        aria-hidden="true"
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize('base'),
                          cm.textColor('primary'),
                        )}
                      >
                        chat_bubble
                      </span>
                      <div className={cm.cn(cm.minW(0))}>
                        <p
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.lineHeight('relaxed'),
                            cm.wordBreak('words'),
                          )}
                        >
                          {c.body}
                        </p>
                        <p
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.textColor('on-surface-variant'),
                            cm.tabularNumbers,
                          )}
                        >
                          {fmtDateTime(c.created_at)}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void handlePostComment()
                }}
                className={cm.cn(cm.sp('mt', 3), cm.stack(2))}
              >
                <label htmlFor="task-comment-input" className={cm.srOnly}>
                  {t('taskDetail.commentLabel', {}, { defaultValue: 'Add a comment' })}
                </label>
                <textarea
                  id="task-comment-input"
                  value={commentDraft}
                  onChange={(e) => setCommentDraft(e.target.value)}
                  rows={2}
                  placeholder={t(
                    'taskDetail.commentPlaceholder',
                    {},
                    { defaultValue: 'Add a comment…' },
                  )}
                  className={cm.cn(
                    cm.sp('p', 3),
                    cm.textSize('sm'),
                    cm.w('full'),
                    cm.cornerRadius('lg'),
                    cm.borderWidth(),
                    cm.borderColor('outline'),
                    cm.bgColor('surface'),
                    cm.textColor('on-surface'),
                    cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary', 20),
                    cm.outline('none'),
                    cm.transition('all'),
                    cm.resize('y'),
                  )}
                />
                <button
                  type="submit"
                  data-mol-id="comment-submit"
                  disabled={postingComment || !commentDraft.trim() || !id}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('md'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'disabled' }).opacity(50),
                    cm.alignSelf('start'),
                  )}
                >
                  {postingComment
                    ? t('taskDetail.commentPosting', {}, { defaultValue: 'Posting…' })
                    : t('taskDetail.commentPost', {}, { defaultValue: 'Comment' })}
                </button>
              </form>
            </div>
          </div>
        </aside>
      </section>
    </div>
  )
}
