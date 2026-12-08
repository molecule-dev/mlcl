import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import type { RealtimeConnection } from '@molecule/app-realtime'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { AppShell } from '../components/AppShell.js'
import { UserMenu } from '../components/UserMenu.js'
import { getRealtimeConnection } from '../lib/realtime.js'

interface Task {
  id: string
  title: string
  description?: string | null
  status: string
  priority: string
  assignee_name?: string | null
  assignee_id?: string | null
  assignee_avatar?: string | null
  due_date?: string | null
  position?: number | null
  comment_count?: number | null
  attachment_count?: number | null
  subtasks_done?: number | null
  subtasks_total?: number | null
}

interface Project {
  id: string
  name: string
  description?: string | null
  status?: string
  color?: string | null
}

const STATUSES = ['todo', 'in_progress', 'in_review', 'done'] as const
type StatusKey = (typeof STATUSES)[number]

const PRIORITY_STYLES: Record<string, { bg: string; text: string }> = {
  urgent: {
    get bg() {
      return getClassMap().bgColor('error-container')
    },
    get text() {
      return getClassMap().textColor('error')
    },
  },
  high: {
    get bg() {
      return getClassMap().bgColor('rose-100')
    },
    get text() {
      return getClassMap().textColor('error')
    },
  },
  medium: {
    get bg() {
      return getClassMap().bgColor('warning-light')
    },
    get text() {
      return getClassMap().textColor('warning')
    },
  },
  low: {
    get bg() {
      return getClassMap().bgColor('success-light')
    },
    get text() {
      return getClassMap().textColor('success')
    },
  },
}

function formatDueDate(date: string): string {
  const d = new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function isOverdue(date: string | null | undefined, status: string): boolean {
  if (!date || status === 'done') return false
  const d = new Date(date)
  if (Number.isNaN(d.getTime())) return false
  return d.getTime() < Date.now()
}

export type BoardPageProps = { projectId?: string }

function Board({ projectId: projectIdProp }: BoardPageProps = {}) {
  const cm = getClassMap()
  const params = useParams<{ projectId: string }>()
  const projectId = projectIdProp ?? params.projectId
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()

  const [tasks, setTasks] = useState<Task[]>([])
  const [project, setProject] = useState<Project | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)
  const [dragOverColumn, setDragOverColumn] = useState<StatusKey | null>(null)
  const [showAddTaskModal, setShowAddTaskModal] = useState(false)

  // Escape closes the add-task modal (keyboard equivalent of the pointer-only
  // backdrop click).
  useEffect(() => {
    if (!showAddTaskModal) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAddTaskModal(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [showAddTaskModal])
  const [addTaskColumn, setAddTaskColumn] = useState<StatusKey>('todo')
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [newTaskPriority, setNewTaskPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>(
    'medium',
  )
  const [newTaskDueDate, setNewTaskDueDate] = useState('')
  const [creating, setCreating] = useState(false)

  const STATUS_LABELS: Record<StatusKey, string> = useMemo(
    () => ({
      todo: t('status.todo', {}, { defaultValue: 'To Do' }),
      in_progress: t('status.inProgress', {}, { defaultValue: 'In Progress' }),
      in_review: t('status.inReview', {}, { defaultValue: 'In Review' }),
      done: t('status.done', {}, { defaultValue: 'Done' }),
    }),
    [t],
  )

  const STATUS_COLORS: Record<
    StatusKey,
    { headerText: string; countBg: string; countText: string }
  > = {
    todo: {
      headerText: cm.textColor('foreground'),
      countBg: cm.bgColor('border'),
      countText: cm.textColor('foreground'),
    },
    in_progress: {
      headerText: cm.cn(cm.textColor('cyan-700'), cm.when({ dark: true }).textColor('cyan-400')),
      countBg: cm.cn(cm.bgColor('cyan-100'), cm.when({ dark: true }).bgColor('cyan-900', 30)),
      countText: cm.cn(cm.textColor('cyan-700'), cm.when({ dark: true }).textColor('cyan-300')),
    },
    in_review: {
      headerText: cm.textColor('warning'),
      countBg: cm.bgColor('warning-light'),
      countText: cm.textColor('warning'),
    },
    done: {
      headerText: cm.textColor('success'),
      countBg: cm.bgColor('success-light'),
      countText: cm.textColor('success'),
    },
  }

  const loadAll = useCallback(
    async (opts?: { silent?: boolean }) => {
      if (!projectId) return
      // A live-event refresh is `silent` — don't flash the full-board spinner on
      // every task another collaborator adds/moves; only the first load shows it.
      if (!opts?.silent) setLoading(true)
      setError(null)
      try {
        const [projRes, taskRes] = await Promise.all([
          http.get<Project>(`/api/projects/${projectId}`),
          http.get<Task[]>(`/api/tasks`, { params: { project_id: projectId } }),
        ])
        const proj =
          (projRes as unknown as { data?: Project }).data ?? (projRes as unknown as Project)
        const list =
          (taskRes as unknown as { data?: Task[] }).data ?? (taskRes as unknown as Task[])
        setProject(proj ?? null)
        setTasks(Array.isArray(list) ? list : [])
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : t('board.loadError', {}, { defaultValue: 'Failed to load board' }),
        )
      } finally {
        setLoading(false)
      }
    },
    [http, projectId, t],
  )

  useEffect(() => {
    loadAll()
  }, [loadAll])

  // Live board — the API broadcasts task changes to the per-project room named by
  // the bare projectId (api/src/handlers/tasks.ts). Join it and silently re-fetch
  // on each event so a collaborator's add/move/delete appears without a reload.
  // Room + event names MUST match the server exactly — a mismatch is a silent
  // no-op. The room is membership-guarded, so the socket carries the auth token
  // (see lib/realtime.ts). Realtime is an enhancement: if the socket can't
  // connect, the board still works from the initial fetch + optimistic updates.
  useEffect(() => {
    if (!projectId) return
    let active = true
    let connection: RealtimeConnection | null = null
    const onTaskEvent = () => {
      void loadAll({ silent: true })
    }
    getRealtimeConnection()
      .then((conn) => {
        if (!active) return
        connection = conn
        conn.on('task:created', onTaskEvent)
        conn.on('task:updated', onTaskEvent)
        conn.on('task:deleted', onTaskEvent)
        return conn.joinRoom(projectId)
      })
      .catch(() => {
        // Socket unavailable — the board still works from the initial fetch.
      })
    return () => {
      active = false
      if (connection) {
        connection.off('task:created', onTaskEvent)
        connection.off('task:updated', onTaskEvent)
        connection.off('task:deleted', onTaskEvent)
        connection.leaveRoom(projectId).catch(() => {})
      }
    }
  }, [projectId, loadAll])

  const tasksByStatus = useMemo(() => {
    const grouped: Record<StatusKey, Task[]> = {
      todo: [],
      in_progress: [],
      in_review: [],
      done: [],
    }
    for (const task of tasks) {
      const key = (STATUSES.includes(task.status as StatusKey) ? task.status : 'todo') as StatusKey
      grouped[key].push(task)
    }
    return grouped
  }, [tasks])

  const handleDragStart = (taskId: string) => () => setDragging(taskId)
  const handleDragOver = (col: StatusKey) => (e: React.DragEvent) => {
    e.preventDefault()
    setDragOverColumn(col)
  }
  const handleDragLeave = () => setDragOverColumn(null)
  const handleDrop = (toStatus: StatusKey) => async (e: React.DragEvent) => {
    e.preventDefault()
    setDragOverColumn(null)
    if (!dragging) return
    const task = tasks.find((row) => row.id === dragging)
    if (!task || task.status === toStatus) {
      setDragging(null)
      return
    }
    setTasks((prev) =>
      prev.map((row) => (row.id === dragging ? { ...row, status: toStatus } : row)),
    )
    setDragging(null)
    try {
      await http.patch(`/api/tasks/${task.id}`, { status: toStatus })
      track({
        name: 'task.status_changed',
        properties: { taskId: task.id, from: task.status, to: toStatus, surface: 'board' },
      })
    } catch (_error) {
      // Optimistic update failed — reload to recover board state.
      loadAll()
    }
  }

  const handleToggleStatus = useCallback(
    async (task: Task) => {
      const next = task.status === 'done' ? 'todo' : 'done'
      setTasks((prev) => prev.map((row) => (row.id === task.id ? { ...row, status: next } : row)))
      try {
        await http.patch(`/api/tasks/${task.id}`, { status: next })
        track({
          name: 'task.status_changed',
          properties: { taskId: task.id, to: next, surface: 'board' },
        })
      } catch (_error) {
        // Optimistic update failed — reload to recover board state.
        loadAll()
      }
    },
    [http, loadAll],
  )

  // Confirmation is handled inline by the two-step ConfirmButton (arm →
  // confirm) — no blocking window.confirm dialog.
  const handleDeleteTask = useCallback(
    async (taskId: string) => {
      setTasks((prev) => prev.filter((row) => row.id !== taskId))
      try {
        await http.delete(`/api/tasks/${taskId}`)
        track({ name: 'task.deleted', properties: { taskId } })
      } catch (_error) {
        // Optimistic delete failed — reload to recover board state.
        loadAll()
      }
    },
    [http, loadAll],
  )

  const openAddTask = (col: StatusKey) => {
    setAddTaskColumn(col)
    setNewTaskTitle('')
    setNewTaskPriority('medium')
    setNewTaskDueDate('')
    setShowAddTaskModal(true)
  }

  const handleCreateTask = useCallback(async () => {
    const title = newTaskTitle.trim()
    if (!title || !projectId) return
    setCreating(true)
    try {
      const res = await http.post<Task>('/api/tasks', {
        title,
        project_id: projectId,
        status: addTaskColumn,
        priority: newTaskPriority,
        ...(newTaskDueDate ? { due_date: new Date(newTaskDueDate).toISOString() } : {}),
      })
      const created = (res as unknown as { data?: Task }).data ?? (res as unknown as Task)
      if (created?.id) {
        track({
          name: 'task.created',
          properties: {
            taskId: created.id,
            projectId,
            status: addTaskColumn,
            priority: newTaskPriority,
          },
        })
        setTasks((prev) => [...prev, created])
        setShowAddTaskModal(false)
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('board.createTaskError', {}, { defaultValue: 'Failed to create task' }),
      )
    } finally {
      setCreating(false)
    }
  }, [http, newTaskTitle, newTaskPriority, newTaskDueDate, projectId, addTaskColumn, t])

  return (
    <AppShell
      footer={
        <button
          type="button"
          data-testid="board-back-to-dashboard"
          onClick={() => navigate('/dashboard')}
          className={cm.cn(
            cm.w('full'),
            cm.sp('py', 2.5),
            cm.cornerRadius('lg'),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).bgColor('surface-container-high', 40),
            cm.transition('colors'),
          )}
        >
          {t('board.backToDashboard', {}, { defaultValue: '← Back to dashboard' })}
        </button>
      }
    >
      <div
        className={cm.cn(cm.flex1, cm.flex({ direction: 'col' }), cm.minW(0))}
        data-testid="board-page"
      >
        <header
          className={cm.cn(
            cm.flex({ justify: 'between', align: 'center' }),
            cm.sp('px', 8),
            cm.sp('py', 5),
            cm.position('sticky'),
            cm.offset('top', 14),
            cm.when({ from: 'md' }).offset('top', 0),
            cm.zIndex(30),
            cm.bgColor('surface', 80),
            cm.backdropBlur('xl'),
            cm.shadow('sm'),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col' }))}>
            <h2
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
              data-testid="board-project-name"
            >
              {project?.name ?? t('board.untitled', {}, { defaultValue: 'Project' })}
            </h2>
            <nav className={cm.cn(cm.flex({ gap: 'md' }), cm.sp('mt', 1), cm.textSize('sm'))}>
              <Link
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textColor('primary'),
                  cm.borderWidth(2, 'bottom'),
                  cm.borderColor('primary'),
                  cm.sp('pb', 1),
                )}
                to={`/projects/${projectId}/board`}
              >
                {t('board.tabBoard', {}, { defaultValue: 'Board' })}
              </Link>
              <Link
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                )}
                to={`/projects/${projectId}/tasks`}
              >
                {t('board.tabList', {}, { defaultValue: 'List' })}
              </Link>
              <Link
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                )}
                to={`/projects/${projectId}/timeline`}
              >
                {t('board.tabTimeline', {}, { defaultValue: 'Timeline' })}
              </Link>
            </nav>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            <button
              type="button"
              data-testid="board-add-task"
              onClick={() => openAddTask('todo')}
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-container'),
                cm.textColor('on-primary'),
                cm.cornerRadius('lg'),
                cm.shadow('sm'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.when({ on: 'active' }).scale(95),
                cm.transition('all'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>add</span>
              {t('board.addTask', {}, { defaultValue: 'Add Task' })}
            </button>
            <UserMenu />
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className={cm.cn(
              cm.sp('mx', 8),
              cm.sp('mt', 4),
              cm.sp('p', 4),
              cm.cornerRadius('xl'),
              cm.bgColor('error-light'),
              cm.textColor('error'),
              cm.textSize('sm'),
            )}
            data-testid="board-error"
          >
            {error}
          </div>
        )}

        {/* min-w-0 lets the kanban rail scroll INSIDE this wrapper instead of
            stretching the page: flex items default to min-width:auto, which
            would otherwise push the board columns out past the viewport. */}
        <div className={cm.cn(cm.flex1, cm.sp('p', 8), cm.minW(0), cm.overflow('auto', 'x'))}>
          {loading ? (
            <p
              className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
              data-testid="board-loading"
            >
              {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </p>
          ) : (
            <div className={cm.cn(cm.flex({ gap: 'lg' }), cm.minW('max'), cm.alignItems('start'))}>
              {STATUSES.map((status) => {
                const colTasks = tasksByStatus[status]
                const colors = STATUS_COLORS[status]
                const isDropTarget = dragOverColumn === status
                return (
                  <section
                    key={status}
                    className={cm.cn(
                      cm.w(80),
                      cm.display('flex'),
                      cm.flexDirection('col'),
                      cm.gap(4),
                    )}
                    data-testid={`board-column-${status}`}
                    data-column-status={status}
                    onDragOver={handleDragOver(status)}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop(status)}
                  >
                    <div
                      className={cm.cn(
                        cm.flex({ justify: 'between', align: 'center' }),
                        cm.sp('px', 2),
                      )}
                    >
                      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                        <h3
                          className={cm.cn(
                            colors.headerText,
                            cm.fontWeight('bold'),
                            cm.textTransform('uppercase'),
                            cm.textSize('xs'),
                            cm.letterSpacing('widest'),
                          )}
                          data-testid={`board-column-title-${status}`}
                        >
                          {STATUS_LABELS[status]}
                        </h3>
                        <span
                          className={cm.cn(
                            colors.countBg,
                            colors.countText,
                            cm.sp('px', 2),
                            cm.sp('py', 0.5),
                            cm.cornerRadius('full'),
                            cm.textSize({ px: 10 }),
                            cm.fontWeight('bold'),
                          )}
                          data-testid={`board-column-count-${status}`}
                        >
                          {colTasks.length}
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label={t(
                          'board.addTaskToColumn',
                          { column: STATUS_LABELS[status] },
                          { defaultValue: 'Add task to {{column}}' },
                        )}
                        data-testid={`board-add-task-${status}`}
                        onClick={() => openAddTask(status)}
                        className={cm.cn(
                          cm.sp('p', 1),
                          cm.cornerRadius('md'),
                          cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                          cm.transition('colors'),
                        )}
                      >
                        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>add</span>
                      </button>
                    </div>
                    <div
                      className={cm.cn(
                        cm.cornerRadius('xl'),
                        cm.sp('p', 3),
                        cm.minH({ px: 200 }),
                        cm.transition('colors'),
                        isDropTarget
                          ? [
                              cm.bgColor('primary', 10),
                              cm.outline(),
                              cm.outline(2),
                              cm.outlineStyle('dashed'),
                              cm.outlineColor('primary', 40),
                            ].join(' ')
                          : cm.bgColor('surface-container-high', 30),
                      )}
                      data-testid={`board-dropzone-${status}`}
                    >
                      <div className={cm.cn(cm.stack(2))}>
                        {colTasks.map((task) => {
                          const overdue = isOverdue(task.due_date, task.status)
                          const completed = task.status === 'done'
                          const date = task.due_date ? formatDueDate(task.due_date) : null
                          const prio = PRIORITY_STYLES[task.priority] ?? PRIORITY_STYLES.medium
                          return (
                            <article
                              key={task.id}
                              draggable
                              onDragStart={handleDragStart(task.id)}
                              data-testid="board-task-card"
                              data-task-id={task.id}
                              data-task-status={task.status}
                              data-task-priority={task.priority}
                              className={cm.cn(
                                cm.sp('p', 4),
                                cm.bgColor('surface-container-lowest'),
                                cm.cornerRadius('xl'),
                                cm.shadow('sm'),
                                cm.cursor('grab'),
                                cm.when({ on: 'active' }).cursor('grabbing'),
                                cm.userSelect('none'),
                                cm.transition('transform'),
                                cm.when({ on: 'hover' }).translateY(-0.5),
                                cm.accentCard({ tone: 'custom' }),
                                completed && cm.opacity(70),
                              )}
                              style={{
                                ['--mol-accent' as string]:
                                  status === 'done'
                                    ? 'var(--color-status-done)'
                                    : status === 'in_progress'
                                      ? 'var(--color-secondary-hover)'
                                      : status === 'in_review'
                                        ? 'var(--mol-color-warning)'
                                        : 'var(--color-status-todo)',
                              }}
                            >
                              <header
                                className={cm.cn(
                                  cm.flex({ justify: 'between', align: 'start' }),
                                  cm.sp('mb', 3),
                                )}
                              >
                                <span
                                  className={cm.cn(
                                    prio.bg,
                                    prio.text,
                                    cm.sp('px', 2),
                                    cm.sp('py', 0.5),
                                    cm.textSize({ px: 10 }),
                                    cm.fontWeight('bold'),
                                    cm.cornerRadius('full'),
                                    cm.textTransform('uppercase'),
                                    cm.letterSpacing('wider'),
                                  )}
                                  data-testid="board-task-priority"
                                >
                                  {task.priority}
                                </span>
                                <ConfirmButton
                                  label={
                                    <span
                                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                                      aria-hidden="true"
                                    >
                                      delete
                                    </span>
                                  }
                                  confirmLabel={t(
                                    'board.confirmDeleteTask',
                                    {},
                                    { defaultValue: 'Delete this task?' },
                                  )}
                                  aria-label={t('common.delete', {}, { defaultValue: 'Delete' })}
                                  onConfirm={() => handleDeleteTask(task.id)}
                                  data-mol-id="board-task-delete"
                                  size="sm"
                                  color="error"
                                  variant="ghost"
                                  disarmSeconds={6}
                                />
                              </header>
                              <h4
                                className={cm.cn(
                                  cm.fontWeight('bold'),
                                  cm.lineHeight('tight'),
                                  completed &&
                                    cm.cn(
                                      cm.textDecoration('line-through'),
                                      cm.textColor('on-surface-variant'),
                                    ),
                                )}
                                data-testid="board-task-title"
                              >
                                {task.title}
                              </h4>
                              <footer
                                className={cm.cn(
                                  cm.flex({ justify: 'between', align: 'center' }),
                                  cm.sp('mt', 4),
                                  cm.sp('pt', 3),
                                  cm.borderWidth(undefined, 'top'),
                                  cm.borderColor('outline-variant', undefined, 10),
                                )}
                              >
                                <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                                  <button
                                    type="button"
                                    data-testid="board-task-toggle"
                                    aria-label={
                                      completed
                                        ? t(
                                            'task.markUndone',
                                            {},
                                            { defaultValue: 'Mark as not done' },
                                          )
                                        : t('task.markDone', {}, { defaultValue: 'Mark as done' })
                                    }
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      handleToggleStatus(task)
                                    }}
                                    className={cm.cn(
                                      cm.w(5),
                                      cm.h(5),
                                      cm.cornerRadius('default'),
                                      cm.display('flex'),
                                      cm.alignItems('center'),
                                      cm.justifyContent('center'),
                                      cm.cursor('pointer'),
                                      cm.transition('colors'),
                                      completed
                                        ? cm.cn(
                                            cm.bgColor('success'),
                                            cm.textColor('inverse-surface'),
                                          )
                                        : cm.cn(
                                            cm.borderWidth(2),
                                            cm.borderColor('outline-variant'),
                                            cm.when({ on: 'hover' }).borderColor('primary'),
                                          ),
                                    )}
                                  >
                                    {completed && (
                                      <span
                                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                                      >
                                        check
                                      </span>
                                    )}
                                  </button>
                                  {date && (
                                    <span
                                      className={cm.cn(
                                        overdue
                                          ? cm.cn(cm.textColor('error'), cm.fontWeight('bold'))
                                          : cm.textColor('on-surface-variant'),
                                        cm.textSize({ px: 11 }),
                                      )}
                                      data-testid="board-task-date"
                                    >
                                      {date}
                                      {overdue && ' (Overdue)'}
                                    </span>
                                  )}
                                </div>
                                {task.assignee_name ? (
                                  <span
                                    className={cm.cn(
                                      cm.w(6),
                                      cm.h(6),
                                      cm.roundedFull,
                                      cm.flex({ align: 'center', justify: 'center' }),
                                      cm.bgColor('primary-container', 40),
                                      cm.textSize({ px: 10 }),
                                      cm.fontWeight('bold'),
                                      cm.textColor('primary'),
                                    )}
                                    data-testid="board-task-assignee"
                                    title={task.assignee_name}
                                  >
                                    {task.assignee_name.charAt(0).toUpperCase()}
                                  </span>
                                ) : null}
                              </footer>
                            </article>
                          )
                        })}
                        {colTasks.length === 0 && (
                          <p
                            className={cm.cn(
                              cm.textSize('xs'),
                              cm.textColor('on-surface-variant', 70),
                              cm.italic,
                              cm.sp('px', 2),
                              cm.sp('py', 4),
                            )}
                            data-testid={`board-column-empty-${status}`}
                          >
                            {t('board.columnEmpty', {}, { defaultValue: 'Drop tasks here' })}
                          </p>
                        )}
                      </div>
                    </div>
                  </section>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {showAddTaskModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-task-title"
          data-testid="board-add-task-modal"
          className={cm.cn(
            cm.position('fixed'),
            cm.inset(0),
            cm.zIndex(50),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.sp('p', 4),
          )}
        >
          <div
            aria-hidden="true"
            onClick={() => setShowAddTaskModal(false)}
            className={cm.cn(cm.position('absolute'), cm.inset(0), cm.bgColor('foreground', 40))}
          />
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.w('full'),
              cm.maxW('md'),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface'),
              cm.shadow('xl'),
              cm.sp('p', 8),
            )}
          >
            <h3
              id="add-task-title"
              className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 6))}
            >
              {t('board.newTaskTitle', {}, { defaultValue: 'New Task' })}{' '}
              <span
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.textSize('sm'),
                  cm.fontWeight('normal'),
                )}
              >
                · {STATUS_LABELS[addTaskColumn]}
              </span>
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                handleCreateTask()
              }}
              className={cm.stack(4)}
            >
              <div className={cm.stack(2)}>
                <label
                  htmlFor="board-new-task-title"
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t('form.title', {}, { defaultValue: 'Title' })}
                </label>
                <input
                  id="board-new-task-title"
                  data-testid="board-new-task-title"
                  type="text"
                  required
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  className={cm.cn(
                    cm.w('full'),
                    cm.h(11),
                    cm.sp('px', 4),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.outline('none'),
                    cm.when({ on: 'focus' }).ring(2),
                    cm.when({ on: 'focus' }).ringColor('primary'),
                  )}
                />
              </div>
              <div className={cm.cn(cm.grid({ cols: 2, gap: 'md' }))}>
                <div className={cm.stack(2)}>
                  <label
                    htmlFor="board-new-task-priority"
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('form.priority', {}, { defaultValue: 'Priority' })}
                  </label>
                  <select
                    id="board-new-task-priority"
                    data-testid="board-new-task-priority"
                    value={newTaskPriority}
                    onChange={(e) =>
                      setNewTaskPriority(e.target.value as 'low' | 'medium' | 'high' | 'urgent')
                    }
                    className={cm.cn(
                      cm.w('full'),
                      cm.h(11),
                      cm.sp('px', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.outline('none'),
                      cm.when({ on: 'focus' }).ring(2),
                      cm.when({ on: 'focus' }).ringColor('primary'),
                    )}
                  >
                    <option value="low">{t('priority.low', {}, { defaultValue: 'Low' })}</option>
                    <option value="medium">
                      {t('priority.medium', {}, { defaultValue: 'Medium' })}
                    </option>
                    <option value="high">{t('priority.high', {}, { defaultValue: 'High' })}</option>
                    <option value="urgent">
                      {t('priority.urgent', {}, { defaultValue: 'Urgent' })}
                    </option>
                  </select>
                </div>
                <div className={cm.stack(2)}>
                  <label
                    htmlFor="board-new-task-due"
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {t('board.dueDate', {}, { defaultValue: 'Due Date' })}
                  </label>
                  <input
                    id="board-new-task-due"
                    data-testid="board-new-task-due"
                    type="date"
                    value={newTaskDueDate}
                    onChange={(e) => setNewTaskDueDate(e.target.value)}
                    className={cm.cn(
                      cm.w('full'),
                      cm.h(11),
                      cm.sp('px', 3),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface-container-low'),
                      cm.borderWidth(),
                      cm.borderColor('outline-variant', undefined, 40),
                      cm.outline('none'),
                      cm.when({ on: 'focus' }).ring(2),
                      cm.when({ on: 'focus' }).ringColor('primary'),
                    )}
                  />
                </div>
              </div>
              <div className={cm.cn(cm.flex({ justify: 'end', gap: 'sm' }), cm.sp('pt', 2))}>
                <button
                  type="button"
                  data-testid="board-new-task-cancel"
                  onClick={() => setShowAddTaskModal(false)}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.h(10),
                    cm.cornerRadius('lg'),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                  )}
                >
                  {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                </button>
                <button
                  type="submit"
                  data-testid="board-new-task-submit"
                  disabled={creating || !newTaskTitle.trim()}
                  className={cm.cn(
                    cm.sp('px', 5),
                    cm.h(10),
                    cm.cornerRadius('lg'),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-primary'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('primary-container'),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                >
                  {creating
                    ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                    : t('common.create', {}, { defaultValue: 'Create' })}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  )
}

export default Board
export { Board, Board as BoardPage, Board as BoardRoute }
