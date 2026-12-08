import { useEffect, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
interface NotificationsPageHeaderProps {
  onMarkedAllRead?: () => void
  unreadCount?: number
}

function NotificationsPageHeader({
  onMarkedAllRead,
  unreadCount,
}: NotificationsPageHeaderProps = {}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [marking, setMarking] = useState(false)
  const [markedAt, setMarkedAt] = useState<number | null>(null)

  useEffect(() => {
    if (markedAt === null) return
    const timer = setTimeout(() => setMarkedAt(null), 2500)
    return () => clearTimeout(timer)
  }, [markedAt])

  async function handleMarkAllRead() {
    if (marking || (unreadCount !== undefined && unreadCount === 0)) return
    setMarking(true)
    try {
      await http.post('/api/notifications/mark-all-read', {})
      setMarkedAt(Date.now())
      onMarkedAllRead?.()
    } finally {
      setMarking(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.sp('mb', 8),
        cm.flex({ direction: 'col', justify: 'between', gap: 4 }),
        cm.when({ from: 'md' }).flexDirection('row'),
        cm.when({ from: 'md' }).alignItems('end'),
      )}
    >
      <div>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('bold'),
            cm.sp('mb', 2),
            cm.fontFamily('headline'),
            cm.textColor('on-surface'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('settings.notifications', {}, { defaultValue: 'Notifications' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.fontFamily('body'),
          )}
        >
          {t(
            'notificationsPageHeader.subtitle',
            {},
            { defaultValue: 'Stay in sync with your collaborators' },
          )}
        </p>
      </div>
      <button
        data-mol-id="notifications-mark-all-read"
        onClick={handleMarkAllRead}
        disabled={marking || (unreadCount !== undefined && unreadCount === 0)}
        className={cm.cn(
          cm.flex({ align: 'center', gap: 2 }),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.textColor('foreground-secondary'),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.transition('colors'),
          'group',
          cm.whiteSpace('nowrap'),
          cm.when({ on: 'disabled' }).opacity(50),
        )}
      >
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textSize({ px: 20 }),
            cm.when({ group: 'hover' }).textColor('primary'),
          )}
        >
          done_all
        </span>
        {markedAt
          ? t('notificationsPageHeader.allCaughtUp', {}, { defaultValue: 'All caught up!' })
          : marking
            ? t('common.markingEllipsis', {}, { defaultValue: 'Marking…' })
            : t('common.markAllAsRead', {}, { defaultValue: 'Mark all as read' })}
      </button>
    </div>
  )
}

export default NotificationsPageHeader
export { NotificationsPageHeader }
