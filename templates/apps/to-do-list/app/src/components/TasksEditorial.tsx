import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { Priority, Task } from '../lib/api.js'

interface TasksEditorialProps {
  tasks: Task[]
  onToggle?: (id: string) => void
  /** Empty-state message. */
  emptyMessage?: string
}

const PRIORITY_TINT: Record<Priority, { bg: string; ring: string; flag: string }> = {
  1: {
    get bg() {
      return getClassMap().bgColor('red-500')
    },
    get ring() {
      return getClassMap().ringColor('red-500')
    },
    get flag() {
      return getClassMap().textColor('error')
    },
  },
  2: {
    get bg() {
      return getClassMap().bgColor('amber-500')
    },
    get ring() {
      return getClassMap().ringColor('amber-500')
    },
    get flag() {
      return getClassMap().textColor('warning')
    },
  },
  3: {
    get bg() {
      return getClassMap().bgColor('sky-500')
    },
    get ring() {
      return getClassMap().ringColor('sky-500')
    },
    get flag() {
      return getClassMap().textColor('sky-500')
    },
  },
  4: {
    get bg() {
      return getClassMap().bgColor('border-secondary')
    },
    get ring() {
      return getClassMap().ringColor('border-secondary')
    },
    get flag() {
      return getClassMap().textColor('foreground-tertiary')
    },
  },
}

const LABEL_TINT = [
  () =>
    getClassMap().cn(
      getClassMap().bgColor('indigo-500', 10),
      getClassMap().textColor('indigo-600'),
    ),
  () =>
    getClassMap().cn(getClassMap().bgColor('emerald-500', 10), getClassMap().textColor('success')),
  () =>
    getClassMap().cn(getClassMap().bgColor('amber-500', 10), getClassMap().textColor('warning')),
  () =>
    getClassMap().cn(getClassMap().bgColor('pink-500', 10), getClassMap().textColor('pink-600')),
  () =>
    getClassMap().cn(getClassMap().bgColor('cyan-500', 10), getClassMap().textColor('cyan-600')),
]

function fmtDue(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const due = new Date(d)
  due.setHours(0, 0, 0, 0)
  const sameDay = due.getTime() === today.getTime()
  if (sameDay) return 'Today'
  const tomorrow = new Date(today)
  tomorrow.setDate(today.getDate() + 1)
  if (due.getTime() === tomorrow.getTime()) return 'Tomorrow'
  if (due.getTime() < today.getTime())
    return `Overdue · ${d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

/**
 * Editorial task list — checkbox circle (priority-tinted ring), bold title,
 * project chip + label chips + recurring icon + due date in mono. Hover row
 * lift, group dividers. Translated from project-management's TaskListRow
 * pattern.
 */
export function TasksEditorial({ tasks, onToggle, emptyMessage }: TasksEditorialProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (tasks.length === 0) {
    return (
      <div
        className={cm.cn(
          cm.sp('py', 12),
          cm.textCenter,
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-low'),
        )}
      >
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize('5xl'),
            cm.textColor('on-surface-variant', 40),
          )}
          aria-hidden="true"
        >
          task_alt
        </span>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 3))}>
          {emptyMessage ??
            t('tasksEditorial.empty', {}, { defaultValue: "You're all caught up — beautiful." })}
        </p>
      </div>
    )
  }

  return (
    <ul
      className={cm.cn(
        cm.divider('y'),
        cm.dividerColor('outline-variant', 40),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.overflow('hidden'),
        cm.shadow('sm'),
      )}
    >
      {tasks.map((task) => {
        const tint = PRIORITY_TINT[task.priority]
        const overdue =
          !task.completed &&
          task.due_date &&
          (() => {
            const due = new Date(task.due_date)
            due.setHours(0, 0, 0, 0)
            const today = new Date()
            today.setHours(0, 0, 0, 0)
            return due.getTime() < today.getTime()
          })()
        return (
          <li
            key={task.id}
            className={cm.cn(
              'group',
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'start', gap: 'md' }),
                cm.sp('px', 5),
                cm.sp('py', 3.5),
              )}
            >
              <button
                type="button"
                onClick={() => onToggle?.(task.id)}
                aria-pressed={task.completed}
                aria-label={
                  task.completed
                    ? t(
                        'tasksEditorial.unmarkAria',
                        { title: task.title },
                        { defaultValue: 'Mark "{{title}}" as incomplete' },
                      )
                    : t(
                        'tasksEditorial.markAria',
                        { title: task.title },
                        { defaultValue: 'Mark "{{title}}" as complete' },
                      )
                }
                data-mol-id={`task-toggle-editorial-${task.id}`}
                className={cm.cn(
                  // Visual circle stays 20px; the `before` pseudo extends the
                  // hit area to a 44px touch target without shifting the row.
                  cm.position('relative'),
                  cm.sp('mt', 0.5),
                  cm.w(5),
                  cm.h(5),
                  cm.cornerRadius('full'),
                  cm.ring(2),
                  cm.ringOffset(1),
                  cm.ringOffsetColor('surface-container-lowest'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.flexShrink(0),
                  cm.transition('colors'),
                  cm.when({ part: 'before' }).content(''),
                  cm.when({ part: 'before' }).position('absolute'),
                  cm.when({ part: 'before' }).inset(-3),
                  cm.when({ part: 'before' }).cornerRadius('full'),
                  task.completed
                    ? cm.cn(cm.bgColor('success'), cm.ringColor('success'), cm.textColor('white'))
                    : cm.cn(
                        tint.ring,
                        cm.bgColor('transparent'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                      ),
                )}
              >
                {task.completed && (
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))}
                    aria-hidden="true"
                  >
                    check
                  </span>
                )}
              </button>

              <Link
                to={`/tasks/${task.id}`}
                className={cm.cn(cm.flex1, cm.minW(0), cm.sp('my', -3.5), cm.sp('py', 3.5))}
              >
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('baseline'),
                    cm.gap(2),
                    cm.flexWrap('wrap'),
                  )}
                >
                  {task.priority < 4 && (
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }), tint.flag)}
                      aria-hidden="true"
                      title={`P${task.priority}`}
                    >
                      flag
                    </span>
                  )}
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      task.completed
                        ? cm.cn(
                            cm.textColor('on-surface-variant'),
                            cm.textDecoration('line-through'),
                          )
                        : cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface')),
                    )}
                  >
                    {task.title}
                  </p>
                </div>

                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('mt', 1.5),
                    cm.flexWrap('wrap'),
                  )}
                >
                  {task.project && (
                    <span
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(1),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 10 }))}
                        aria-hidden="true"
                      >
                        folder
                      </span>
                      {task.project.name}
                    </span>
                  )}
                  {task.recurring && (
                    <span
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(0.5),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 10 }))}
                        aria-hidden="true"
                      >
                        refresh
                      </span>
                      {task.recurring}
                    </span>
                  )}
                  {task.labels.map((label, i) => (
                    <span
                      key={label}
                      className={cm.cn(
                        cm.sp('px', 1.5),
                        cm.sp('py', 0.5),
                        cm.cornerRadius('full'),
                        cm.textSize({ px: 9 }),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        LABEL_TINT[i % LABEL_TINT.length](),
                      )}
                    >
                      {label}
                    </span>
                  ))}
                </div>
              </Link>

              {task.due_date && (
                <span
                  className={cm.cn(
                    cm.flexShrink(0),
                    cm.textSize({ px: 11 }),
                    cm.fontFamily('mono'),
                    cm.tabularNumbers,
                    overdue
                      ? cm.cn(cm.textColor('error'), cm.fontWeight('bold'))
                      : task.completed
                        ? cm.cn(
                            cm.textColor('on-surface-variant'),
                            cm.textDecoration('line-through'),
                          )
                        : cm.textColor('on-surface-variant'),
                  )}
                >
                  {fmtDue(task.due_date)}
                </span>
              )}
            </div>
          </li>
        )
      })}
    </ul>
  )
}
