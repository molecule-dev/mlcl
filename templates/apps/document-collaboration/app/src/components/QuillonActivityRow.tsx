import { Link } from 'react-router'

import type { TranslateFunction } from '@molecule/app-i18n'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Editorial activity row — circular toned icon, actor + verb sentence,
 * relative timestamp, optional link to the document. Used by the
 * Dashboard "What's happening" feed and the Notifications page.
 *
 * Translated from contract-management/Dashboard activity items and
 * crm/ActivityFeed — adapted to Quillon's literary verb taxonomy.
 */
export type QuillonActivityType =
  | 'comment_added'
  | 'comment_resolved'
  | 'mention'
  | 'shared'
  | 'edited'
  | 'suggestion'
  | 'restored'
  | 'system_message'

const ACTIVITY_ICON: Record<QuillonActivityType, string> = {
  comment_added: 'chat_bubble',
  comment_resolved: 'task_alt',
  mention: 'alternate_email',
  shared: 'share',
  edited: 'edit',
  suggestion: 'lightbulb',
  restored: 'restore',
  system_message: 'info',
}

const ACTIVITY_TONE: Record<QuillonActivityType, string> = {
  get comment_added() {
    return getClassMap().cn(
      getClassMap().bgColor('warning', 15),
      getClassMap().textColor('warning'),
    )
  },
  get comment_resolved() {
    return getClassMap().cn(
      getClassMap().bgColor('success', 15),
      getClassMap().textColor('success'),
    )
  },
  get mention() {
    return getClassMap().cn(
      getClassMap().bgColor('primary', 15),
      getClassMap().textColor('primary'),
    )
  },
  get shared() {
    return getClassMap().cn(getClassMap().bgColor('info', 15), getClassMap().textColor('info'))
  },
  get edited() {
    return getClassMap().cn(
      getClassMap().bgColor('tertiary', 15),
      getClassMap().textColor('tertiary'),
    )
  },
  get suggestion() {
    return getClassMap().cn(
      getClassMap().bgColor('secondary', 15),
      getClassMap().textColor('secondary'),
    )
  },
  get restored() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
  get system_message() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
}

export interface QuillonActivityRowProps {
  id: string
  type: QuillonActivityType
  actor: string
  /** A short verb phrase, e.g. "commented on \"Q4 Strategy\"". */
  description: string
  /** ISO timestamp. */
  createdAt: string
  /** Optional link target (defaults to none). */
  href?: string
  unread?: boolean
}

function fmtRelative(iso: string, t: TranslateFunction): string {
  const diffH = Math.floor((Date.now() - new Date(iso).getTime()) / (1000 * 60 * 60))
  if (diffH < 1) return t('time.justNow', {}, { defaultValue: 'just now' })
  if (diffH < 24) return t('time.hoursAgo', { hours: diffH }, { defaultValue: '{{hours}}h ago' })
  return t('time.daysAgo', { days: Math.floor(diffH / 24) }, { defaultValue: '{{days}}d ago' })
}

export function QuillonActivityRow({
  type,
  actor,
  description,
  createdAt,
  href,
  unread = false,
}: QuillonActivityRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const inner = (
    <>
      <span
        className={cm.cn(
          cm.display('inline-flex'),
          cm.h(9),
          cm.w(9),
          cm.flexShrink(0),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.cornerRadius('full'),
          ACTIVITY_TONE[type],
        )}
      >
        <span
          className={cm.cn('material-symbols-outlined')}
          style={{ fontSize: '1.125rem' }}
          aria-hidden="true"
        >
          {ACTIVITY_ICON[type]}
        </span>
      </span>
      <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'))}>
          <span className={cm.fontWeight('extrabold')}>{actor}</span> {description}
        </p>
        <p className={cm.cn(cm.textSize('xs'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {fmtRelative(createdAt, t)}
        </p>
      </div>
      {unread ? (
        <span
          aria-label={t('status.unread', {}, { defaultValue: 'Unread' })}
          className={cm.cn(
            cm.sp('ml', 'auto'),
            cm.display('inline-flex'),
            cm.h(2),
            cm.w(2),
            cm.flexShrink(0),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
          )}
        />
      ) : null}
    </>
  )

  const wrapperClass = cm.cn(
    cm.flex({ align: 'start', gap: 'sm' }),
    cm.sp('px', 3),
    cm.sp('py', 3),
    cm.cornerRadius('xl'),
    cm.transition('colors'),
    cm.when({ on: 'hover' }).bgColor('surface-container'),
    unread ? cm.bgColor('primary', 5) : '',
  )

  if (href) {
    return (
      <Link to={href} className={wrapperClass}>
        {inner}
      </Link>
    )
  }
  return <div className={wrapperClass}>{inner}</div>
}
