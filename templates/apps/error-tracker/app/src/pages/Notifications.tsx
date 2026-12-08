import { useCallback, useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, BRAND_COLOR } from '../branding.js'
import { type Severity, SeverityPill } from '../components/SeverityPill.js'
import { unwrapList } from '../lib/unwrap.js'

interface NotificationRow {
  id: string
  kind: 'assignment' | 'mention' | 'alert' | 'regression' | 'status' | 'system'
  severity: Severity
  title: string
  detail: string
  href?: string | null
  read: boolean
  created_at: string
}

const KIND_ICON: Record<NotificationRow['kind'], string> = {
  assignment: 'assignment_ind',
  mention: 'alternate_email',
  alert: 'notifications_active',
  regression: 'trending_up',
  status: 'check_circle',
  system: 'info',
}

function fmtRelative(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime()
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  return `${days}d ago`
}

export function Notifications() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [items, setItems] = useState<NotificationRow[]>([])
  const [loading, setLoading] = useState(true)
  const [marking, setMarking] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refetch = useCallback(() => {
    setLoading(true)
    return http
      .get('/api/notifications')
      .then((res) => {
        setItems(unwrapList<NotificationRow>(res))
      })
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : 'Failed to load notifications.'),
      )
      .finally(() => setLoading(false))
  }, [http])

  useEffect(() => {
    refetch()
  }, [refetch])

  const unread = items.filter((i) => !i.read).length

  const onMarkAllRead = async () => {
    setMarking(true)
    try {
      await http.post('/api/notifications/read-all', {})
      void track({ name: 'notification.read_all', properties: { count: unread } })
      await refetch()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark notifications read.')
    } finally {
      setMarking(false)
    }
  }

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8))}>
      <header
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('start'),
          cm.justifyContent('between'),
          cm.gap(6),
          cm.flexWrap('wrap'),
          cm.sp('mb', 8),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.sp('mb', 2),
            )}
            style={{ color: BRAND_COLOR }}
          >
            {t(
              'notifications.eyebrow',
              { app: APP_NAME.toLowerCase() },
              { defaultValue: '$ {{app}} inbox' },
            )}
          </p>
          <h1
            className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
            style={{ color: 'var(--color-text)' }}
          >
            {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1))}
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {t('notifications.subheading', { unread }, { defaultValue: '{{unread}} unread' })}
          </p>
        </div>
        <button
          onClick={() => {
            if (!marking && unread > 0) onMarkAllRead()
          }}
          type="button"
          disabled={marking || unread === 0 || !(unread > 0)}
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.cornerRadius('md'),
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.borderWidth(),
            cm.transition('colors'),
            cm.when({ on: 'hover' }).bgColor('surface', 5),
            cm.when({ on: 'disabled' }).opacity(50),
            cm.when({ on: 'disabled' }).cursor('not-allowed'),
          )}
          style={{ borderColor: 'var(--color-border)', color: 'var(--color-text)' }}
          data-mol-id="notifications-mark-all-read"
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            done_all
          </span>
          {marking
            ? t('common.markingEllipsis', {}, { defaultValue: 'Marking…' })
            : t('common.markAllRead', {}, { defaultValue: 'Mark all read' })}
        </button>
      </header>

      {error ? (
        <p
          className={cm.cn(
            cm.sp('py', 4),
            cm.sp('px', 4),
            cm.cornerRadius('md'),
            cm.textSize('xs'),
            cm.sp('mb', 4),
          )}
          style={{
            color: 'var(--color-severity-warning)',
            backgroundColor: 'var(--color-severity-warning-light)',
            border: '1px solid var(--color-severity-warning)',
          }}
        >
          {error}
        </p>
      ) : null}

      {loading ? (
        <p
          className={cm.cn(cm.sp('py', 16), cm.textCenter)}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : items.length === 0 ? (
        <div
          className={cm.cn(cm.sp('py', 16), cm.textCenter)}
          style={{ color: 'var(--color-text-secondary)' }}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('5xl'),
              cm.opacity(40),
              cm.sp('mb', 3),
              cm.display('inline-block'),
            )}
            aria-hidden="true"
          >
            inbox
          </span>
          <p className={cm.cn(cm.textSize('sm'))}>
            {t('notifications.empty', {}, { defaultValue: 'Nothing in your inbox.' })}
          </p>
        </div>
      ) : (
        <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
          {items.map((item) => (
            <li
              key={item.id}
              className={cm.cn(
                cm.cornerRadius('xl'),
                cm.sp('p', 4),
                cm.display('flex'),
                cm.alignItems('start'),
                cm.gap(3),
                cm.transition('all'),
                cm.when({ on: 'hover' }).translateY(-0.5),
              )}
              style={{
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                opacity: item.read ? 0.78 : 1,
              }}
              data-mol-id={`activity-${item.id}`}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize('base'),
                  cm.flexShrink(0),
                  cm.sp('mt', 0.5),
                )}
                style={{ color: BRAND_COLOR }}
                aria-hidden="true"
              >
                {KIND_ICON[item.kind] ?? 'notifications'}
              </span>
              <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.flexWrap('wrap'),
                  )}
                >
                  <SeverityPill severity={item.severity} />
                  <p
                    className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'))}
                    style={{ color: 'var(--color-text)' }}
                  >
                    {item.title}
                  </p>
                  {!item.read ? (
                    <span
                      className={cm.cn(
                        cm.sp('ml', 1),
                        cm.h(1.5),
                        cm.w(1.5),
                        cm.cornerRadius('full'),
                      )}
                      style={{ backgroundColor: BRAND_COLOR }}
                      aria-hidden="true"
                    />
                  ) : null}
                </div>
                <p
                  className={cm.cn(cm.sp('mt', 1), cm.fontFamily('mono'), cm.textSize('xs'))}
                  style={{ color: 'var(--color-text-secondary)' }}
                >
                  {item.detail}
                </p>
              </div>
              <span
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.whiteSpace('nowrap'),
                  cm.sp('mt', 0.5),
                )}
                style={{ color: 'var(--color-severity-muted)' }}
              >
                {fmtRelative(item.created_at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
