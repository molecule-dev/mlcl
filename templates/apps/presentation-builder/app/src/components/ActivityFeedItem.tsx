import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Activity feed row — used on /notifications and as the right-rail on
 * /decks. Renders an actor avatar bubble (color-coded from the cursor
 * palette) + verb sentence + relative-time eyebrow, with an optional
 * inline comment-preview pill. Unread state signalled by a left primary
 * dot.
 *
 * Translated from design-canvas's ActivityFeedItem.tsx — kept the actor
 * avatar + kind-icon overlap pattern, retuned with presentation verbs
 * (commented, viewed, exported, presented) for Overture.
 */
export type ActivityKind =
  | 'mention'
  | 'comment'
  | 'invite'
  | 'edit'
  | 'share'
  | 'lock'
  | 'restore'
  | 'export'
  | 'view'
  | 'present'
  | 'create'

export interface ActivityFeedItemProps {
  item: {
    id: string
    kind: ActivityKind
    actorName: string
    actorColor: string
    /** Bold target (deck / template name) embedded in the sentence. */
    target?: string
    /** Optional href for the target. */
    targetHref?: string
    /** Free-form sentence connector ("commented on", "invited you to"…). */
    sentence: string
    /** Optional preview body — quoted comment or note text. */
    preview?: string
    timeLabel: string
    unread?: boolean
  }
}

const KIND_ICON: Record<ActivityKind, string> = {
  mention: 'alternate_email',
  comment: 'forum',
  invite: 'group_add',
  edit: 'edit',
  share: 'ios_share',
  lock: 'lock',
  restore: 'history',
  export: 'download',
  view: 'visibility',
  present: 'co_present',
  create: 'add_circle',
}

export function ActivityFeedItem({ item }: ActivityFeedItemProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <article
      className={cm.cn(
        cm.flex({ gap: 'md' }),
        cm.sp('p', 4),
        'group',
        cm.position('relative'),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 30),
        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
        cm.transition('colors'),
      )}
    >
      {item.unread && (
        <span
          aria-label={t('status.unread', {}, { defaultValue: 'Unread' })}
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', 2),
            cm.offset('top', '1/2'),
            cm.translateY('-1/2'),
            cm.w(1.5),
            cm.h(1.5),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
          )}
        ></span>
      )}
      <span
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.w(11),
          cm.h(11),
          cm.roundedFull,
          cm.fontWeight('bold'),
          cm.flexShrink(0),
          cm.textColor('white'),
          cm.textSize('sm'),
          cm.position('relative'),
        )}
        style={{ backgroundColor: item.actorColor }}
      >
        {item.actorName.charAt(0).toUpperCase()}
        <span
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(5),
            cm.h(5),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('bottom', -1),
            cm.offset('right', -1),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 12 }),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            {KIND_ICON[item.kind]}
          </span>
        </span>
      </span>
      <div className={cm.cn(cm.flex1, cm.stack(1))}>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('on-surface'),
          )}
        >
          <span className={cm.cn(cm.textColor('primary'))}>{item.actorName}</span>{' '}
          <span className={cm.cn(cm.textColor('on-surface-variant'), cm.fontWeight('medium'))}>
            {item.sentence}
          </span>{' '}
          {item.target && (
            <Link
              to={item.targetHref ?? '#'}
              className={cm.cn(
                cm.textColor('primary'),
                cm.fontWeight('bold'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {item.target}
            </Link>
          )}
        </p>
        {item.preview && (
          <div
            className={cm.cn(
              cm.sp('p', 3),
              cm.sp('mt', 1),
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('lg'),
              cm.italic,
              cm.textColor('on-surface-variant'),
              cm.borderWidth(2, 'left'),
              cm.borderColor('primary', undefined, 40),
            )}
          >
            “{item.preview}”
          </div>
        )}
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant', 70),
          )}
        >
          {item.timeLabel}
        </span>
      </div>
    </article>
  )
}

export default ActivityFeedItem
