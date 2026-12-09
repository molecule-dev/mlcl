/**
 * Notifications — activity feed of trip updates, collaborator actions,
 * booking confirmations, and price alerts. Each row uses a category
 * icon + colored stripe + read/unread indicator. Top of the page
 * surfaces the unread count + a "mark all read" button.
 *
 * Real backend: GET /api/notifications returns the user's feed.
 * PUT /api/notifications/:id toggles `read`. POST /api/notifications/mark-all-read
 * flips every unread row.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { TranslateFunction } from '@molecule/app-i18n'
import { useHttpClient, useOptimisticValue, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import type { NotificationRow } from '../lib/api.js'

type NotificationKind = 'booking' | 'collaborator' | 'price_alert' | 'reminder' | 'system'

const KIND_THEME: Record<
  NotificationKind,
  { stripe: string; icon: string; chip: string; chipText: string; defaultLabel: string }
> = {
  booking: {
    stripe: 'var(--color-cyan-700)',
    icon: 'confirmation_number',
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('cyan-100'),
        getClassMap().when({ dark: true }).bgColor('cyan-900', 40),
      )
    },
    get chipText() {
      return getClassMap().cn(
        getClassMap().textColor('cyan-800'),
        getClassMap().when({ dark: true }).textColor('cyan-200'),
      )
    },
    defaultLabel: 'Booking',
  },
  collaborator: {
    stripe: 'var(--color-violet-500)',
    icon: 'group',
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('violet-100'),
        getClassMap().when({ dark: true }).bgColor('violet-900', 40),
      )
    },
    get chipText() {
      return getClassMap().cn(
        getClassMap().textColor('violet-800'),
        getClassMap().when({ dark: true }).textColor('violet-200'),
      )
    },
    defaultLabel: 'Traveler',
  },
  price_alert: {
    stripe: 'var(--color-orange-600)',
    icon: 'trending_down',
    get chip() {
      return getClassMap().cn(
        getClassMap().bgColor('orange-100'),
        getClassMap().when({ dark: true }).bgColor('orange-900', 40),
      )
    },
    get chipText() {
      return getClassMap().cn(
        getClassMap().textColor('orange-800'),
        getClassMap().when({ dark: true }).textColor('orange-200'),
      )
    },
    defaultLabel: 'Price',
  },
  reminder: {
    stripe: 'var(--color-amber-500)',
    icon: 'alarm',
    get chip() {
      return getClassMap().bgColor('warning-light')
    },
    get chipText() {
      return getClassMap().textColor('warning')
    },
    defaultLabel: 'Reminder',
  },
  system: {
    stripe: 'var(--color-border-secondary)',
    icon: 'campaign',
    get chip() {
      return getClassMap().bgColor('surface-secondary')
    },
    get chipText() {
      return getClassMap().textColor('foreground')
    },
    defaultLabel: APP_NAME,
  },
}

function coerceKind(kind: string): NotificationKind {
  if (
    kind === 'booking' ||
    kind === 'collaborator' ||
    kind === 'price_alert' ||
    kind === 'reminder' ||
    kind === 'system'
  )
    return kind
  return 'system'
}

function fmtRelative(iso: string, t: TranslateFunction): string {
  const ms = Date.now() - new Date(iso).getTime()
  const mins = Math.round(ms / 60_000)
  if (mins < 1) return t('notifications.time.justNow', {}, { defaultValue: 'just now' })
  if (mins < 60)
    return t('notifications.time.minutesAgo', { count: mins }, { defaultValue: '{{count}}m ago' })
  const hours = Math.round(mins / 60)
  if (hours < 24)
    return t('notifications.time.hoursAgo', { count: hours }, { defaultValue: '{{count}}h ago' })
  const days = Math.round(hours / 24)
  return t('notifications.time.daysAgo', { count: days }, { defaultValue: '{{count}}d ago' })
}

interface ReadState {
  flags: Record<string, boolean>
  /** A bulk action shares the row saves' queue, including taps made during that action. */
  allRead: number
}

const sameReads = (a: ReadState, b: ReadState): boolean =>
  a.allRead === b.allRead &&
  Object.keys(a.flags).length === Object.keys(b.flags).length &&
  Object.keys(a.flags).every((id) => a.flags[id] === b.flags[id])

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [items, setItems] = useState<NotificationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refresh = useCallback(
    async (clearError = true) => {
      setLoading(true)
      if (clearError) setError('')
      try {
        const resp = await http.get<NotificationRow[]>('/notifications')
        setItems(Array.isArray(resp.data) ? resp.data : [])
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : t(
                'nav.couldNotLoadNotifications',
                {},
                { defaultValue: 'Could not load notifications.' },
              ),
        )
      } finally {
        setLoading(false)
      }
    },
    [http, t],
  )

  useEffect(() => {
    void refresh()
  }, [refresh])

  // Read/unread flips at once on every click and the clicks are saved in order, so a quick
  // read-unread never leaves a row showing a state the server does not hold.
  const confirmedAllRead = useRef(0)
  const serverReads = useMemo<ReadState>(
    () => ({
      flags: Object.fromEntries(items.map((n) => [n.id, n.read])),
      allRead: confirmedAllRead.current,
    }),
    [items],
  )
  const reads = useOptimisticValue<ReadState>({
    value: serverReads,
    equals: sameReads,
    commit: async (next, previous, confirm) => {
      confirm((current) => current)
      const markAll = next.allRead !== previous.allRead
      if (markAll) {
        try {
          await http.post('/notifications/mark-all-read', {})
        } catch (error) {
          throw error instanceof Error
            ? error
            : new Error(
                t(
                  'notifications.errors.markAll',
                  {},
                  { defaultValue: 'Could not mark all as read.' },
                ),
              )
        }
        confirmedAllRead.current = next.allRead
        confirm((current) => ({
          allRead: next.allRead,
          flags: Object.fromEntries(Object.keys(current.flags).map((id) => [id, true])),
        }))
        await refresh(false)
      }
      for (const [id, read] of Object.entries(next.flags)) {
        const before = markAll ? true : previous.flags[id]
        if (before === read) continue
        await http.put(`/notifications/${id}`, { read })
        confirm((current) => ({ ...current, flags: { ...current.flags, [id]: read } }))
      }
    },
    onError: (err) => {
      setError(
        err instanceof Error
          ? err.message
          : t(
              'notifications.errors.toggle',
              {},
              { defaultValue: 'Could not update notification.' },
            ),
      )
      void refresh(false)
    },
  })
  const isRead = (n: NotificationRow): boolean => reads.value.flags[n.id] ?? n.read
  const unread = items.filter((n) => !isRead(n))

  const markAllRead = () => {
    if (unread.length === 0) return
    setError('')
    reads.update((current) => ({
      allRead: current.allRead + 1,
      flags: Object.fromEntries(items.map((n) => [n.id, true])),
    }))
  }

  const toggleRead = (id: string) => {
    const initial = items.find((n) => n.id === id)?.read ?? false
    reads.update((current) => ({
      ...current,
      flags: { ...current.flags, [id]: !(current.flags[id] ?? initial) },
    }))
  }

  return (
    <div
      className={cm.cn(
        cm.maxW('5xl'),
        cm.sp('px', 8),
        cm.sp('py', 10),
        cm.mxAuto,
        cm.flex({ direction: 'col', gap: 'lg' }),
      )}
    >
      <header
        className={cm.cn(cm.flex({ align: 'end', justify: 'between', wrap: 'wrap', gap: 'md' }))}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.25 }),
              cm.textColor('primary'),
            )}
          >
            {t('nav.activityFeed', {}, { defaultValue: 'Activity feed' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.sp('mt', 2),
              cm.lineHeight('tight'),
              cm.letterSpacing('tight'),
            )}
            style={{ fontFamily: 'var(--font-headline)' }}
          >
            {t(
              'notifications.heading',
              {},
              { defaultValue: 'What changed across your trips today.' },
            )}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.sp('mt', 2),
              cm.maxW('2xl'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {t(
              'notifications.subheading',
              { count: unread.length },
              {
                defaultValue:
                  '{{count}} new \u2014 booking confirmations, collaborator notes, fare drops, and reminders.',
              },
            )}
          </p>
        </div>
        <button
          type="button"
          data-testid="notifications-mark-all-read"
          onClick={() => void markAllRead()}
          disabled={unread.length === 0}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('semibold'),
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).borderColor('primary'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(50),
            cm.when({ on: ['disabled', 'hover'] }).textColor('on-surface'),
            cm.when({ on: ['disabled', 'hover'] }).borderColor('outline-variant'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            mark_email_read
          </span>
          {t('common.markAllAsRead', {}, { defaultValue: 'Mark all as read' })}
        </button>
      </header>

      {error ? (
        <div
          role="alert"
          data-testid="notifications-error"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('xl'),
            cm.bgColor('error', 10),
            cm.textColor('error'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
          )}
        >
          {error}
        </div>
      ) : null}

      {!loading && items.length === 0 ? (
        <div
          data-testid="notifications-empty"
          className={cm.cn(
            cm.sp('p', 12),
            cm.textCenter,
            cm.cornerRadius('3xl'),
            cm.bgColor('surface-container-low'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('4xl'),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            notifications_off
          </span>
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.sp('mt', 3),
              cm.letterSpacing('tight'),
            )}
            style={{ fontFamily: 'var(--font-headline)' }}
          >
            {t('notifications.empty.heading', {}, { defaultValue: 'Nothing new yet.' })}
          </h2>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}
          >
            {t(
              'notifications.empty.body',
              {},
              {
                defaultValue:
                  'Trip updates, booking confirmations, and collaborator activity will land here.',
              },
            )}
          </p>
        </div>
      ) : null}

      {items.length > 0 ? (
        <section
          className={cm.cn(
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.overflow('hidden'),
          )}
        >
          <ul
            data-testid="notifications-list"
            className={cm.cn(cm.divider('y'), cm.dividerColor('surface-container'))}
          >
            {items.map((n) => {
              const kind = coerceKind(n.kind)
              const theme = KIND_THEME[kind]
              return (
                <li
                  key={n.id}
                  data-testid="notifications-row"
                  data-read={isRead(n) ? 'true' : 'false'}
                  className={cm.cn(
                    cm.sp('p', 5),
                    cm.flex({ gap: 'md' }),
                    cm.accentCard({ tone: 'custom' }),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    !isRead(n) ? cm.bgColor('primary-container', 10) : '',
                  )}
                  style={{ ['--mol-accent' as string]: theme.stripe }}
                >
                  <span
                    className={cm.cn(
                      cm.position('relative'),
                      cm.flexShrink(0),
                      cm.w(12),
                      cm.h(12),
                      cm.cornerRadius('2xl'),
                      cm.bgColor('primary-container', 40),
                      cm.textColor('primary'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}
                      aria-hidden="true"
                      style={{ fontVariationSettings: "'FILL' 1" }}
                    >
                      {theme.icon}
                    </span>
                    {!isRead(n) ? (
                      <span
                        aria-hidden="true"
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.offset('top', 0),
                          cm.offset('right', 0),
                          cm.w(3),
                          cm.h(3),
                          cm.cornerRadius('full'),
                          cm.bgColor('accent'),
                          cm.ring(2),
                          cm.ringColor('surface'),
                        )}
                      />
                    ) : null}
                  </span>
                  <div className={cm.cn(cm.flex1, cm.flex({ direction: 'col', gap: 'xs' }))}>
                    <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' }))}>
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                          cm.sp('py', 0.5),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.cornerRadius('full'),
                          theme.chip,
                          theme.chipText,
                        )}
                      >
                        {t(`notifications.kind.${kind}`, {}, { defaultValue: theme.defaultLabel })}
                      </span>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.tabularNumbers,
                        )}
                      >
                        {fmtRelative(n.occurred_at, t)}
                      </span>
                    </div>
                    <h3
                      className={cm.cn(
                        cm.textSize('base'),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('tight'),
                      )}
                      style={{ fontFamily: 'var(--font-headline)' }}
                    >
                      {n.title}
                    </h3>
                    {n.body ? (
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.textColor('on-surface-variant'),
                          cm.lineHeight('relaxed'),
                        )}
                      >
                        {n.body}
                      </p>
                    ) : null}
                  </div>
                  <div className={cm.cn(cm.flexShrink(0), cm.flex({ align: 'center' }))}>
                    <button
                      type="button"
                      data-testid="notifications-toggle"
                      onClick={() => toggleRead(n.id)}
                      aria-label={
                        isRead(n)
                          ? t('notifications.markUnread', {}, { defaultValue: 'Mark as unread' })
                          : t('common.markAsRead', {}, { defaultValue: 'Mark as read' })
                      }
                      className={cm.cn(
                        cm.sp('p', 2),
                        cm.cornerRadius('full'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                        cm.when({ on: 'hover' }).textColor('primary'),
                        cm.transition('colors'),
                      )}
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">
                        {isRead(n) ? 'mark_email_unread' : 'mark_email_read'}
                      </span>
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
