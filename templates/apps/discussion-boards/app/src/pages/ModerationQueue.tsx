import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

type QueueKind = 'flagged-post' | 'pending-thread' | 'reported-user' | 'ban-appeal'

interface QueueItem {
  id: string
  kind: QueueKind
  title: string
  excerpt?: string
  reason?: string
  reporter?: { username: string }
  subject?: { username: string }
  thread?: { id: string; slug?: string; title: string }
  flagged_at: string
  flag_count?: number
}

const KIND_PRESENTATION: Record<QueueKind, { icon: string; label: string; tone: string }> = {
  'flagged-post': {
    icon: 'flag',
    label: 'Flagged post',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('error-light'),
        getClassMap().textColor('error'),
      )
    },
  },
  'pending-thread': {
    icon: 'hourglass_top',
    label: 'Pending thread',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('warning-light'),
        getClassMap().textColor('warning'),
      )
    },
  },
  'reported-user': {
    icon: 'person_alert',
    label: 'Reported user',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor({ var: '--color-moderator-light' }),
        getClassMap().textColor({ var: '--color-moderator' }),
      )
    },
  },
  'ban-appeal': {
    icon: 'gavel',
    label: 'Ban appeal',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('border'),
        getClassMap().textColor('foreground'),
      )
    },
  },
}

const ACTIONS: Array<{
  key: 'approve' | 'hide' | 'lock' | 'ban'
  defaultLabel: string
  icon: string
  className: string
}> = [
  {
    key: 'approve',
    defaultLabel: 'Approve',
    icon: 'check',
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor('success'),
        getClassMap().textColor('white'),
        getClassMap().when({ on: 'hover' }).bgColor('success', 90),
      )
    },
  },
  {
    key: 'hide',
    defaultLabel: 'Hide',
    icon: 'visibility_off',
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-container'),
        getClassMap().when({ on: 'hover' }).bgColor('surface-container-high'),
        getClassMap().textColor('on-surface-variant'),
        getClassMap().borderWidth(),
        getClassMap().borderColor('outline-variant', undefined, 40),
      )
    },
  },
  {
    key: 'lock',
    defaultLabel: 'Lock thread',
    icon: 'lock',
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor('border'),
        getClassMap().when({ on: 'hover' }).bgColor('border-secondary'),
        getClassMap().textColor('foreground'),
      )
    },
  },
  {
    key: 'ban',
    defaultLabel: 'Ban user',
    icon: 'block',
    get className() {
      return getClassMap().cn(
        getClassMap().bgColor('error'),
        getClassMap().textColor('on-error'),
        getClassMap().when({ on: 'hover' }).bgColor('error', 90),
      )
    },
  },
]

const formatRelative = (iso: string) => {
  const then = new Date(iso).getTime()
  const diff = Math.max(Date.now() - then, 0)
  const minutes = Math.round(diff / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  return `${days}d ago`
}

export function ModerationQueue() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [items, setItems] = useState<QueueItem[] | null>(null)
  const [filter, setFilter] = useState<'all' | QueueKind>('all')
  const [resolved, setResolved] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get<{ data: QueueItem[] }>('/api/moderation/queue')
      .then((res) => {
        if (cancelled) return
        setItems(res?.data?.data ?? [])
        setError(null)
      })
      .catch((e) => {
        if (cancelled) return
        setItems([])
        setError(e instanceof Error ? e.message : 'Failed to load moderation queue')
      })
    return () => {
      cancelled = true
    }
  }, [http])

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const list = items ?? [] // derived inline; useMemo deps below rely on items state stability
  const visible = useMemo(
    () => (filter === 'all' ? list : list.filter((i) => i.kind === filter)),
    [filter, list],
  )

  // Shift-progress card: resolutions made in this moderator session against
  // the daily goal. Real count — it advances with every approved/hidden/
  // locked/banned action below.
  const DAILY_GOAL = 20
  const resolvedCount = Object.keys(resolved).length
  const goalPct = Math.min(100, Math.round((resolvedCount / DAILY_GOAL) * 100))

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: list.length }
    for (const kind of Object.keys(KIND_PRESENTATION)) {
      map[kind] = list.filter((i) => i.kind === kind).length
    }
    return map
  }, [list])

  const handleAction = async (item: QueueItem, action: (typeof ACTIONS)[number]['key']) => {
    setResolved((prev) => ({ ...prev, [item.id]: action }))
    try {
      await http.post(`/api/moderation/${item.id}/${action}`)
      track({
        name: 'moderation.item_resolved',
        properties: { report_id: item.id, action },
      })
      setError(null)
    } catch (e) {
      // Revert the optimistic resolution so the action buttons come back
      // and the moderator can retry.
      setResolved((prev) => {
        const next = { ...prev }
        delete next[item.id]
        return next
      })
      setError(
        e instanceof Error
          ? e.message
          : t('moderationQueue.actionFailed', {}, { defaultValue: 'Action failed. Try again.' }),
      )
    }
  }

  return (
    <div className={cm.cn(cm.stack(6))}>
      <header
        className={cm.cn(
          cm.flex({ align: 'end', justify: 'between', gap: 'md' }),
          cm.flexWrap('wrap'),
        )}
      >
        <div className={cm.stack(2)}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.3 }),
              cm.textColor('primary'),
            )}
          >
            {t('moderationQueue.eyebrow', {}, { defaultValue: 'Moderator workspace' })}
          </span>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.textColor('on-surface'),
            )}
          >
            {t(
              'moderationQueue.heading',
              { count: list.length.toLocaleString() },
              { defaultValue: 'Moderation queue · {{count}} open items' },
            )}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'moderationQueue.subtitle',
              {},
              {
                defaultValue:
                  'Every action logs an audit trail you can review later. Restraint over deletion.',
              },
            )}
          </p>
        </div>
        <div
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.cornerRadius('2xl'),
            cm.bgColor('warning-light'),
            cm.borderWidth(),
            cm.borderColor('warning', undefined, 30),
            cm.textColor('warning'),
            cm.textSize('xs'),
            cm.lineHeight('relaxed'),
            cm.maxW('md'),
          )}
        >
          <p
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mb', 1),
            )}
          >
            {t('moderationQueue.sla', {}, { defaultValue: 'Live SLA' })}
          </p>
          {t(
            'moderationQueue.slaBody',
            {},
            {
              defaultValue:
                'Aim for first-touch under two hours. Escalate to admin@stoa for ambiguous calls.',
            },
          )}
        </div>
      </header>

      {/* Shift-progress card: live count of this session's resolutions. */}
      <section
        className={cm.cn(
          cm.sp('p', 5),
          cm.cornerRadius('2xl'),
          cm.bgColor('primary'),
          cm.textColor('on-primary'),
          cm.overflow('hidden'),
        )}
        data-mol-id="moderation-shift-status"
      >
        <h2
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.fontWeight('bold'),
            cm.sp('mb', 2),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))} aria-hidden>
            local_police
          </span>
          {t('moderationQueue.shift.title', {}, { defaultValue: 'Shift active' })}
        </h2>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-primary', 85), cm.sp('mb', 4))}>
          {t(
            'moderationQueue.shift.body',
            { count: resolvedCount.toLocaleString() },
            {
              defaultValue: `You have resolved ${resolvedCount.toLocaleString()} items this session. Keep the community clean.`,
            },
          )}
        </p>
        <div
          className={cm.cn(
            cm.w('full'),
            cm.h(1.5),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 25),
            cm.sp('mb', 1),
          )}
        >
          <div
            className={cm.cn(
              cm.h(1.5),
              cm.cornerRadius('full'),
              cm.bgColor('secondary'),
              cm.transition('all'),
            )}
            style={{ width: `${goalPct}%` }}
          />
        </div>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.textColor('on-primary', 75),
            cm.textAlign('right'),
          )}
        >
          {t(
            'moderationQueue.shift.goal',
            { pct: goalPct },
            { defaultValue: `Daily goal: ${goalPct}%` },
          )}
        </p>
      </section>

      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
        {(
          [
            { key: 'all', defaultLabel: 'All', icon: 'apps' },
            { key: 'flagged-post', defaultLabel: 'Flags', icon: 'flag' },
            { key: 'pending-thread', defaultLabel: 'Pending', icon: 'hourglass_top' },
            { key: 'reported-user', defaultLabel: 'Reports', icon: 'person_alert' },
            { key: 'ban-appeal', defaultLabel: 'Appeals', icon: 'gavel' },
          ] as const
        ).map((f) => {
          const active = filter === f.key
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.transition('colors'),
                cm.minH(10),
                cm.when({ from: 'md' }).minH(0),
                active
                  ? cm.cn(
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.shadow('sm'),
                      cm.shadowColor('primary', 30),
                    )
                  : cm.cn(
                      cm.bgColor('surface-container'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                      cm.textColor('on-surface-variant'),
                    ),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden>
                {f.icon}
              </span>
              {t(`moderationQueue.filter.${f.key}`, {}, { defaultValue: f.defaultLabel })}
              <span className={cm.cn(cm.tabularNumbers, cm.opacity(80))}>{counts[f.key] ?? 0}</span>
            </button>
          )
        })}
      </div>

      {error && (
        <p
          className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'), cm.italic)}
          role="alert"
        >
          {error}
        </p>
      )}

      {items === null ? (
        <p className={cm.textMuted}>
          {t('moderationQueue.loading', {}, { defaultValue: 'Loading queue…' })}
        </p>
      ) : visible.length === 0 ? (
        <p className={cm.textMuted}>
          {t('moderationQueue.empty', {}, { defaultValue: 'Queue clear. Brew a tea.' })}
        </p>
      ) : (
        <div className={cm.stack(3)}>
          {visible.map((item) => {
            const presentation = KIND_PRESENTATION[item.kind]
            const decision = resolved[item.id]
            return (
              <article
                key={item.id}
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.flex({ direction: 'col', gap: 'md' }),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.transition('all'),
                  decision
                    ? cm.cn(
                        cm.borderColor('success', undefined, 30),
                        cm.bgColor('success-light', 40),
                        cm.opacity(90),
                      )
                    : cm.cn(
                        cm.borderColor('outline-variant', undefined, 30),
                        cm.when({ on: 'hover' }).shadow('md'),
                      ),
                )}
              >
                <header
                  className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}
                >
                  <span
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.fontWeight('bold'),
                      cm.roundedFull,
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(1),
                      cm.sp('py', 0.5),
                      cm.textSize({ px: 10 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      presentation.tone,
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden>
                      {presentation.icon}
                    </span>
                    {t(
                      `moderationQueue.kind.${item.kind}`,
                      {},
                      { defaultValue: presentation.label },
                    )}
                  </span>
                  {item.flag_count !== undefined && item.flag_count > 0 && (
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.fontWeight('bold'),
                        cm.roundedFull,
                        cm.sp('py', 0.5),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.bgColor('error-light'),
                        cm.textColor('error'),
                      )}
                    >
                      {t(
                        'moderationQueue.flagCount',
                        { count: item.flag_count.toLocaleString() },
                        { defaultValue: '{{count}} flags' },
                      )}
                    </span>
                  )}
                  <span className={cm.cn(cm.flex1)} />
                  <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {formatRelative(item.flagged_at)}
                  </span>
                </header>
                <div className={cm.stack(1)}>
                  <h3
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                      cm.letterSpacing('tight'),
                    )}
                  >
                    {item.title}
                  </h3>
                  {item.excerpt && (
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor('on-surface-variant'),
                        cm.lineHeight('relaxed'),
                      )}
                      style={{ fontFamily: 'var(--mol-font-serif, Georgia, serif)' }}
                    >
                      {item.excerpt}
                    </p>
                  )}
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'md' }),
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.flexWrap('wrap'),
                    )}
                  >
                    {item.reason && (
                      <span className={cm.fontWeight('semibold')}>
                        {t(
                          'moderationQueue.reason',
                          { reason: item.reason },
                          { defaultValue: 'Reason: {{reason}}' },
                        )}
                      </span>
                    )}
                    {item.reporter && (
                      <span>
                        {t(
                          'moderationQueue.reporter',
                          { user: item.reporter.username },
                          { defaultValue: 'Reported by @{{user}}' },
                        )}
                      </span>
                    )}
                    {item.subject && (
                      <Link
                        to={`/u/${item.subject.username}`}
                        className={cm.cn(
                          cm.textColor('primary'),
                          cm.when({ on: 'hover' }).textDecoration('underline'),
                        )}
                      >
                        {`@${item.subject.username}`}
                      </Link>
                    )}
                    {item.thread && (
                      <Link
                        to={`/t/${item.thread.slug ?? item.thread.id}`}
                        className={cm.cn(
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).textColor('primary'),
                          cm.textTruncate,
                        )}
                      >
                        ↗ {item.thread.title}
                      </Link>
                    )}
                  </div>
                </div>
                <footer
                  className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}
                >
                  {decision ? (
                    <span
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.fontWeight('bold'),
                        cm.roundedFull,
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(1),
                        cm.textSize('xs'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.bgColor('success-light'),
                        cm.textColor('success'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                        aria-hidden
                      >
                        check_circle
                      </span>
                      {t(
                        'moderationQueue.resolved',
                        { action: decision },
                        { defaultValue: 'Resolved · {{action}}' },
                      )}
                    </span>
                  ) : (
                    ACTIONS.map((action) => (
                      <button
                        key={action.key}
                        type="button"
                        onClick={() => handleAction(item, action.key)}
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.sp('py', 1),
                          cm.fontWeight('bold'),
                          cm.roundedFull,
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.gap(2),
                          cm.textSize('xs'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.transition('colors'),
                          cm.minH(10),
                          cm.when({ from: 'md' }).minH(0),
                          action.className,
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                          aria-hidden
                        >
                          {action.icon}
                        </span>
                        {t(
                          `moderationQueue.action.${action.key}`,
                          {},
                          { defaultValue: action.defaultLabel },
                        )}
                      </button>
                    ))
                  )}
                </footer>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default ModerationQueue
