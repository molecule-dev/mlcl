/**
 * Activity feed item — colored icon-tile (status-driven), actor avatar,
 * inline message with bold actor name, relative timestamp, optional
 * primary CTA. Hover row background + the inset accent bar while unread.
 *
 * Translated from crm/ActivityFeed.tsx and team-chat/MessagePreviewCard.tsx.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type ActivityType =
  'invited' | 'mentioned' | 'recording_ready' | 'hand_raised' | 'transcript_ready' | 'reminder'

const TYPE_STYLES: Record<ActivityType, { icon: string; bg: string; fg: string }> = {
  invited: {
    icon: 'mail',
    get bg() {
      return getClassMap().bgColor('primary-container', 40)
    },
    get fg() {
      return getClassMap().textColor('primary')
    },
  },
  mentioned: {
    icon: 'alternate_email',
    get bg() {
      return getClassMap().bgColor('secondary', 15)
    },
    get fg() {
      return getClassMap().textColor('secondary')
    },
  },
  recording_ready: {
    icon: 'play_circle',
    get bg() {
      return getClassMap().bgColor('error-container', 50)
    },
    get fg() {
      return getClassMap().textColor('error')
    },
  },
  hand_raised: {
    icon: 'pan_tool',
    get bg() {
      return getClassMap().bgColor('warning', 15)
    },
    get fg() {
      return getClassMap().textColor('warning')
    },
  },
  transcript_ready: {
    icon: 'description',
    get bg() {
      return getClassMap().bgColor('success', 15)
    },
    get fg() {
      return getClassMap().textColor('success')
    },
  },
  reminder: {
    icon: 'notifications',
    get bg() {
      return getClassMap().bgColor('info', 15)
    },
    get fg() {
      return getClassMap().textColor('info')
    },
  },
}

const TYPE_KEY: Record<ActivityType, { key: string; defaultValue: string }> = {
  invited: { key: 'activityFeedItem.invited', defaultValue: 'invited you to {{title}}' },
  mentioned: { key: 'activityFeedItem.mentioned', defaultValue: 'mentioned you in {{context}}' },
  recording_ready: {
    key: 'activityFeedItem.recordingReady',
    defaultValue: 'recording for {{title}} is ready',
  },
  hand_raised: {
    key: 'activityFeedItem.handRaised',
    defaultValue: 'raised their hand in {{title}}',
  },
  transcript_ready: {
    key: 'activityFeedItem.transcriptReady',
    defaultValue: 'transcript for {{title}} is ready',
  },
  reminder: { key: 'activityFeedItem.reminder', defaultValue: 'reminder: {{title}}' },
}

export interface ActivityFeedItemProps {
  id: string
  type: ActivityType
  actorName: string
  actorAvatarUrl?: string
  contextTitle: string
  timestampLabel: string
  unread?: boolean
  ctaLabel?: string
  onCta?: () => void
}

export function ActivityFeedItem({
  type,
  actorName,
  actorAvatarUrl,
  contextTitle,
  timestampLabel,
  unread,
  ctaLabel,
  onCta,
}: ActivityFeedItemProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const styles = TYPE_STYLES[type]
  const messageDef = TYPE_KEY[type]
  const messageVars: Record<string, string> =
    type === 'mentioned' ? { context: contextTitle } : { title: contextTitle }

  return (
    <article
      className={cm.cn(
        cm.flex({ align: 'start', gap: 4 }),
        cm.sp('p', 4),
        cm.cornerRadius('xl'),
        cm.transition('colors'),
        cm.when({ on: 'hover' }).bgColor('surface-container-lowest'),
        unread
          ? cm.cn(cm.accentCard({ tone: 'primary' }), cm.bgColor('primary-container', 10))
          : '',
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.w(10),
          cm.h(10),
          cm.cornerRadius('xl'),
          cm.flexShrink(0),
          styles.bg,
          styles.fg,
        )}
      >
        <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>{styles.icon}</span>
      </div>
      <div className={cm.cn(cm.flex1, cm.stack(2))}>
        <div className={cm.flex({ align: 'center', gap: 3 })}>
          {actorAvatarUrl ? (
            <img
              src={actorAvatarUrl}
              alt=""
              className={cm.cn(cm.w(6), cm.h(6), cm.cornerRadius('full'), cm.objectFit('cover'))}
            />
          ) : (
            <div
              className={cm.cn(
                cm.w(6),
                cm.h(6),
                cm.cornerRadius('full'),
                cm.bgColor('primary-container'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textColor('on-primary-container'),
              )}
            >
              {actorName.charAt(0)}
            </div>
          )}
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>
            <span className={cm.cn(cm.fontWeight('semibold'))}>{actorName}</span>{' '}
            <span className={cm.textColor('on-surface-variant')}>
              {t(messageDef.key, messageVars, { defaultValue: messageDef.defaultValue })}
            </span>
          </p>
        </div>
        <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant', 80))}>
          {timestampLabel}
        </span>
      </div>
      {ctaLabel && onCta && (
        <button
          type="button"
          onClick={onCta}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.roundedFull,
            cm.bgColor('surface-container'),
            cm.when({ on: 'hover' }).bgColor('primary-container'),
            cm.when({ on: 'hover' }).textColor('on-primary-container'),
            cm.textColor('on-surface'),
            cm.transition('colors'),
            cm.flexShrink(0),
          )}
        >
          {ctaLabel}
        </button>
      )}
    </article>
  )
}
