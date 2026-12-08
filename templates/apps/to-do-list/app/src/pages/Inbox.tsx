import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { TaskList } from '../components/TaskList.js'
import { createTask, listTasks, type Task, toggleTaskCompleted } from '../lib/api.js'

export function Inbox() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [tasks, setTasks] = useState<Task[]>([])
  const [quickAdd, setQuickAdd] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    listTasks(http, { filter: 'inbox' })
      .then((items) => {
        if (!cancelled) setTasks(items)
      })
      .catch(() => {
        if (!cancelled)
          setError(t('inbox.loadError', {}, { defaultValue: 'Failed to load inbox.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const onQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    const title = quickAdd.trim()
    if (!title || submitting) return
    setSubmitting(true)
    try {
      const created = await createTask(http, { title, project_id: null, priority: 4 })
      if (created) {
        setTasks((prev) => [...prev, created])
        void track({
          name: 'task.created',
          properties: { task_id: created.id, source: 'inbox' },
        })
      }
      setQuickAdd('')
    } finally {
      setSubmitting(false)
    }
  }

  const onToggle = async (id: string) => {
    const updated = await toggleTaskCompleted(http, id).catch(() => null)
    if (!updated) return
    setTasks((prev) => prev.map((t) => (t.id === id ? updated : t)))
    void track({
      name: updated.completed ? 'task.completed' : 'task.reopened',
      properties: { task_id: updated.id, source: 'inbox' },
    })
  }

  const inboxTasks = tasks

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('2xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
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
          {t('inbox.eyebrow', {}, { defaultValue: 'Quick capture' })}
        </p>
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('nav.inbox', {}, { defaultValue: 'Inbox' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t('inbox.subheading', {}, { defaultValue: 'Capture first. Sort later.' })}
        </p>
        {!loading && !error && inboxTasks.length > 0 ? (
          <div className={cm.cn(cm.flex({ gap: 'sm', wrap: 'wrap' }), cm.sp('mt', 4))}>
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.bgColor('primary-container'),
                cm.textColor('primary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
              )}
            >
              {t(
                'inbox.countLabel',
                { count: inboxTasks.length },
                { defaultValue: '{{count}} to triage' },
              )}
            </span>
          </div>
        ) : null}
      </header>

      <form
        onSubmit={onQuickAdd}
        className={cm.cn(cm.card(), cm.sp('p', 3), cm.flex({ gap: 'sm', align: 'center' }))}
      >
        <span className={cm.cn(cm.textSize('lg'), cm.textPrimary)}>＋</span>
        <input
          type="text"
          value={quickAdd}
          onChange={(e) => setQuickAdd(e.target.value)}
          placeholder={t('inbox.quickAddPlaceholder', {}, { defaultValue: 'Add a task to inbox…' })}
          aria-label={t('inbox.quickAddLabel', {}, { defaultValue: 'Add a task to inbox' })}
          data-mol-id="inbox-quick-add"
          className={cm.cn(
            cm.sp('px', 2),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.flexFactor(1),
            cm.bgColor('transparent'),
            cm.borderWidth(0),
            cm.outline('none'),
          )}
          disabled={submitting}
        />
        <button
          type="submit"
          disabled={submitting || quickAdd.trim().length === 0}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.cornerRadius('md'),
            cm.when({ on: 'disabled' }).opacity(40),
            cm.when({ on: 'disabled' }).cursor('not-allowed'),
          )}
        >
          {submitting
            ? t('common.addingEllipsis', {}, { defaultValue: 'Adding…' })
            : t('common.add', {}, { defaultValue: 'Add' })}
        </button>
      </form>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : (
        <TaskList
          tasks={inboxTasks}
          onToggle={onToggle}
          emptyMessage={t('inbox.empty', {}, { defaultValue: 'Inbox zero. Beautiful.' })}
        />
      )}
    </div>
  )
}
