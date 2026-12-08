/**
 * Notifications — owner-only activity feed.
 *
 * Reads /api/notifications (server returns rows decorated via
 * decorateNotification). Mark-all-read POSTs /api/notifications/read-all
 * and PUT /api/notifications/:id/read marks a single row read.
 * Each notification row links into the matching artefact (course,
 * lesson, certificate) via its `href`.
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import type { TranslateFunction } from '@molecule/app-i18n'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'
import { api, type Notification } from '../lib/api.js'

const ICON: Record<string, string> = {
  enrollment: 'person_add',
  review: 'star',
  reply: 'chat_bubble',
  update: 'update',
  certificate: 'workspace_premium',
  system: 'notifications',
}

type Bucket = 'today' | 'yesterday' | 'earlier-this-week' | 'earlier'

const BUCKET_ORDER: Bucket[] = ['today', 'yesterday', 'earlier-this-week', 'earlier']

const BUCKET_LABELS: Record<Bucket, { key: string; defaultValue: string }> = {
  today: { key: 'notifications.group.today', defaultValue: 'Today' },
  yesterday: { key: 'notifications.group.yesterday', defaultValue: 'Yesterday' },
  'earlier-this-week': { key: 'notifications.group.thisWeek', defaultValue: 'Earlier this week' },
  earlier: { key: 'notifications.group.earlier', defaultValue: 'Earlier' },
}

function bucket(iso: string): Bucket {
  const ms = Date.now() - new Date(iso).getTime()
  const h = ms / (60 * 60 * 1000)
  if (h < 24) return 'today'
  if (h < 48) return 'yesterday'
  if (h < 24 * 7) return 'earlier-this-week'
  return 'earlier'
}

function relTime(t: TranslateFunction, iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  const m = Math.floor(ms / (60 * 1000))
  if (m < 60) return t('timeAgo.minutes', { count: m }, { defaultValue: '{{count}} min ago' })
  const h = Math.floor(m / 60)
  if (h < 24) return t('timeAgo.hours', { count: h }, { defaultValue: '{{count}}h ago' })
  const d = Math.floor(h / 24)
  return t('timeAgo.daysShort', { count: d }, { defaultValue: '{{count}}d ago' })
}

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()

  const [items, setItems] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [marking, setMarking] = useState(false)

  const load = async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const rows = await api<Notification[]>('/notifications')
      setItems(Array.isArray(rows) ? rows : [])
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load notifications. Try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const onMarkAllRead = async () => {
    if (marking) return
    setMarking(true)
    setActionError(null)
    try {
      await api('/notifications/read-all', { method: 'POST' })
      setItems((prev) =>
        prev.map((n) => ({ ...n, unread: false, read_at: new Date().toISOString() })),
      )
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to mark all read. Try again.')
    } finally {
      setMarking(false)
    }
  }

  const onMarkRead = async (id: string) => {
    try {
      await api(`/notifications/${id}/read`, { method: 'PUT' })
      setItems((prev) =>
        prev.map((n) =>
          n.id === id ? { ...n, unread: false, read_at: new Date().toISOString() } : n,
        ),
      )
    } catch (err) {
      // best-effort; surface in console only.
      console.warn('Failed to mark read', err)
    }
  }

  const grouped: Partial<Record<Bucket, Notification[]>> = {}
  for (const n of items) {
    const key = bucket(n.created_at)
    grouped[key] = grouped[key] ?? []
    grouped[key].push(n)
  }
  const groupOrder = BUCKET_ORDER.filter((k) => grouped[k])

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.bgColor('background'),
      )}
    >
      <Header />
      <main
        className={cm.cn(
          cm.sp('px', 6),
          cm.sp('py', 12),
          cm.maxW('4xl'),
          cm.sp('mx', 'auto'),
          cm.w('full'),
          cm.flexFactor(1),
        )}
      >
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('end'),
            cm.justifyContent('between'),
            cm.sp('mb', 10),
            cm.gap(6),
            cm.flexWrap('wrap'),
          )}
        >
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 2),
              )}
            >
              {t('nav.activity', {}, { defaultValue: 'Activity' })}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
            </h1>
          </div>
          <button
            onClick={onMarkAllRead}
            type="button"
            disabled={marking || items.every((n) => !n.unread)}
            data-mol-id="mark-all-read"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.bgColor('surface-container-low'),
              cm.textColor('on-surface'),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.transition('colors'),
              cm.shadow('sm'),
              cm.when({ on: 'disabled' }).opacity(50),
              cm.when({ on: 'disabled' }).cursor('not-allowed'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>done_all</span>
            {marking
              ? t('common.markingEllipsis', {}, { defaultValue: 'Marking…' })
              : t('common.markAllRead', {}, { defaultValue: 'Mark all read' })}
          </button>
        </div>
        {actionError && (
          <p
            role="alert"
            data-mol-id="notifications-action-error"
            className={cm.cn(
              cm.sp('mb', 4),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.cornerRadius('xl'),
              cm.bgColor('error-container'),
              cm.textColor('on-error-container'),
              cm.textSize('sm'),
            )}
          >
            {actionError}
          </p>
        )}
        {loading ? (
          <p
            data-mol-id="notifications-loading"
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.textSize('sm'),
              cm.sp('py', 10),
              cm.textAlign('center'),
            )}
          >
            {t('nav.loadingNotifications', {}, { defaultValue: 'Loading notifications…' })}
          </p>
        ) : loadError ? (
          <LoadErrorBanner
            data-mol-id="notifications-error"
            message={t(
              'notifications.error.title',
              {},
              { defaultValue: 'Could not load activity' },
            )}
            detail={loadError}
            onRetry={load}
            retryLabel={t('common.retry', {}, { defaultValue: 'Try again' })}
            retryMolId="notifications-retry"
          />
        ) : items.length === 0 ? (
          <div
            data-mol-id="notifications-empty"
            className={cm.cn(
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.sp('p', 12),
              cm.textAlign('center'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize('5xl'),
                cm.textColor('primary'),
                cm.sp('mb', 3),
              )}
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              notifications_off
            </span>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.textColor('on-surface'),
                cm.sp('mb', 2),
              )}
            >
              {t('notifications.empty.title', {}, { defaultValue: 'You are all caught up' })}
            </p>
            <p className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}>
              {t(
                'notifications.empty.body',
                {},
                { defaultValue: 'No new activity to review. New events will appear here.' },
              )}
            </p>
          </div>
        ) : (
          <div className={cm.cn(cm.spaceBetween(10, 'vertical'))}>
            {groupOrder.map((heading) => (
              <section key={heading} data-mol-id={`notif-group-${heading}`}>
                <h2
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                    cm.sp('mb', 4),
                  )}
                >
                  {t(
                    BUCKET_LABELS[heading].key,
                    {},
                    { defaultValue: BUCKET_LABELS[heading].defaultValue },
                  )}
                </h2>
                <ul
                  className={cm.cn(
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                    cm.shadow('sm'),
                    cm.divider('y'),
                    cm.dividerColor('outline-variant', 15),
                    cm.overflow('hidden'),
                  )}
                >
                  {(grouped[heading] ?? []).map((n) => {
                    const icon = ICON[n.type] ?? ICON.system
                    const inner = (
                      <>
                        <div
                          className={cm.cn(
                            cm.w(11),
                            cm.h(11),
                            cm.cornerRadius('full'),
                            cm.display('flex'),
                            cm.alignItems('center'),
                            cm.justifyContent('center'),
                            cm.flexShrink(0),
                            n.type === 'review'
                              ? cm.cn(
                                  cm.bgColor({ var: '--color-lectura-gold-bg' }),
                                  cm.textColor({ var: '--color-lectura-gold' }),
                                )
                              : n.type === 'certificate'
                                ? cm.cn(
                                    cm.bgColor({ var: '--color-lectura-gold-bg' }),
                                    cm.textColor({ var: '--color-lectura-gold' }),
                                  )
                                : n.type === 'enrollment'
                                  ? cm.cn(
                                      cm.bgColor({ var: '--color-lectura-green-bg' }),
                                      cm.textColor({ var: '--color-lectura-green' }),
                                    )
                                  : cm.cn(cm.bgColor('primary-fixed'), cm.textColor('primary')),
                          )}
                        >
                          <span
                            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }))}
                            style={{ fontVariationSettings: "'FILL' 1" }}
                            aria-hidden="true"
                          >
                            {icon}
                          </span>
                        </div>
                        <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                          <p
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.fontWeight('bold'),
                              cm.textColor('on-surface'),
                              cm.lineHeight('tight'),
                            )}
                          >
                            {n.title}
                            {n.unread && (
                              <span
                                className={cm.cn(
                                  cm.display('inline-block'),
                                  cm.w(2),
                                  cm.h(2),
                                  cm.cornerRadius('full'),
                                  cm.bgColor('primary'),
                                  cm.sp('ml', 2),
                                  cm.verticalAlign('middle'),
                                )}
                                aria-label={t('status.unread', {}, { defaultValue: 'Unread' })}
                              ></span>
                            )}
                          </p>
                          {n.body && (
                            <p
                              className={cm.cn(
                                cm.textSize('sm'),
                                cm.textColor('on-surface-variant'),
                                cm.sp('mt', 1),
                                cm.lineHeight('relaxed'),
                              )}
                            >
                              {n.body}
                            </p>
                          )}
                          <p
                            className={cm.cn(
                              cm.textSize({ px: 11 }),
                              cm.fontWeight('medium'),
                              cm.textColor('on-surface-variant'),
                              cm.textTransform('uppercase'),
                              cm.letterSpacing('widest'),
                              cm.sp('mt', 2),
                            )}
                          >
                            {relTime(t, n.created_at)}
                          </p>
                        </div>
                      </>
                    )
                    return (
                      <li
                        key={n.id}
                        data-mol-id={`notification-${n.id}`}
                        className={cm.cn(
                          cm.transition('colors'),
                          n.unread && cm.bgColor('primary-fixed', 30),
                        )}
                      >
                        {n.href ? (
                          <Link
                            to={n.href}
                            onClick={() => {
                              if (n.unread) void onMarkRead(n.id)
                            }}
                            className={cm.cn(
                              cm.display('flex'),
                              cm.gap(4),
                              cm.sp('px', 6),
                              cm.sp('py', 5),
                              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                            )}
                          >
                            {inner}
                          </Link>
                        ) : (
                          <div
                            aria-disabled={!n.unread}
                            role="button"
                            tabIndex={0}
                            className={cm.cn(
                              cm.display('flex'),
                              cm.gap(4),
                              cm.sp('px', 6),
                              cm.sp('py', 5),
                              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                            )}
                            onClick={() => {
                              if (n.unread) void onMarkRead(n.id)
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                if (n.unread) void onMarkRead(n.id)
                              }
                            }}
                          >
                            {inner}
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}

export default Notifications
