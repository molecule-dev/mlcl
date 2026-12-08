import { useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export function TaskCard({
  task,
}: {
  task: {
    id: string
    title: string
    priority: string
    status: string
    project_name?: string | null
    due_date: string | null
    assignee_avatar?: string | null
    assignee_name?: string | null
  }
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const priorityColors: Record<string, string> = {
    urgent: cm.bgColor('error'),
    high: cm.bgColor('error'),
    medium: cm.bgColor('tertiary-container'),
    low: cm.bgColor('yellow-400'),
    backlog: cm.bgColor('emerald-400'),
  }
  const isOverdue = task.due_date && new Date(task.due_date) < new Date() && task.status !== 'done'
  const dateLabel = task.due_date
    ? new Date(task.due_date).toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
    : ''
  const http = useHttpClient()
  const [isDone, setIsDone] = useState(task.status === 'done')
  const [updating, setUpdating] = useState(false)

  const handleToggle = async () => {
    const next = !isDone
    setIsDone(next)
    setUpdating(true)
    try {
      await http.patch(`/api/tasks/${task.id}`, { status: next ? 'done' : 'todo' })
    } catch (_error) {
      // Optimistic update failed — revert toggle state.
      setIsDone(!next)
    } finally {
      setUpdating(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'md' }),
        cm.sp('p', 4),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.when({ on: 'hover' }).translateX(1),
        cm.transition('all'),
        'group',
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 5),
      )}
    >
      <input
        className={cm.cn(
          cm.w(5),
          cm.h(5),
          cm.textPrimary,
          cm.cornerRadius('default'),
          cm.borderColor('outline-variant'),
          cm.when({ on: 'focus' }).ringColor('primary', 20),
        )}
        type="checkbox"
        checked={isDone}
        onChange={handleToggle}
        disabled={updating}
      />
      <div className={cm.cn(cm.flex1, cm.minW(0))}>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <span
            className={cm.cn(
              cm.w(2),
              cm.h(2),
              cm.roundedFull,
              priorityColors[task.priority] || cm.bgColor('gray-400'),
            )}
            title={t(
              'taskCard.priorityTooltip',
              { priority: task.priority },
              { defaultValue: '{{priority}} priority' },
            )}
          ></span>
          <h4
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
              cm.textTruncate,
            )}
          >
            {task.title}
          </h4>
        </div>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'xl' }))}>
        <span
          className={cm.cn(
            cm.sp('py', 1),
            cm.fontWeight('bold'),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('inline-block'),
            cm.sp('px', 2.5),
            cm.cornerRadius('md'),
            cm.bgColor('secondary-container', 20),
            cm.textColor('on-secondary-container'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
          )}
        >
          {task.project_name || t('taskCard.unnamedProject', {}, { defaultValue: 'Project' })}
        </span>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            isOverdue ? cm.textColor('error') : cm.textColor('on-surface-variant'),
          )}
        >
          <span
            className={cm.cn(cm.textSize('base'), 'material-symbols-outlined')}
            data-icon={isOverdue ? 'event_busy' : 'calendar_month'}
          >
            {isOverdue ? 'event_busy' : 'calendar_month'}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              isOverdue ? cm.fontWeight('bold') : cm.fontWeight('medium'),
            )}
          >
            {isOverdue
              ? t(
                  'taskCard.overdueDate',
                  { date: dateLabel },
                  { defaultValue: '{{date}} (Overdue)' },
                )
              : dateLabel}
          </span>
        </div>
        {task.assignee_avatar ? (
          <img
            alt={task.assignee_name || t('taskCard.assigneeAlt', {}, { defaultValue: 'Assignee' })}
            className={cm.cn(
              cm.w(7),
              cm.h(7),
              cm.roundedFull,
              cm.objectFit('cover'),
              cm.grayscale(),
              cm.opacity(80),
            )}
            src={task.assignee_avatar}
          />
        ) : (
          <div
            className={cm.cn(
              cm.w(7),
              cm.h(7),
              cm.roundedFull,
              cm.flex({ align: 'center', justify: 'center' }),
              cm.bgColor('surface-container-high'),
              cm.textSize({ px: 10 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            {task.assignee_name?.charAt(0) || t('common.unknown', {}, { defaultValue: '?' })}
          </div>
        )}
      </div>
    </div>
  )
}
export default TaskCard
