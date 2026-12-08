/**
 * Thread row — single-column readable list item used on CategoryDetail,
 * UserProfile (Recent threads), Bookmarks, and Search results. Shows the
 * unread dot, status pills (Pinned / Locked / Resolved / Hot), title +
 * excerpt, author with reputation, and reply / view counts. Hover lifts
 * the title into the indigo-primary.
 *
 * Translated from blog's PostListItem (status-pill row, hover-target
 * title, view/comment meta) plus DESIGN.md ThreadRow specs.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { ReputationBadge, type ReputationTier } from './ReputationBadge.js'

export type ThreadStatus = 'pinned' | 'locked' | 'resolved' | 'hot' | 'open'

const STATUS_PILL: Record<
  Exclude<ThreadStatus, 'open'>,
  { icon: string; label: string; tone: string }
> = {
  pinned: {
    icon: 'push_pin',
    label: 'Pinned',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('warning-light'),
        getClassMap().textColor('warning'),
      )
    },
  },
  locked: {
    icon: 'lock',
    label: 'Locked',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('border'),
        getClassMap().textColor('foreground-secondary'),
      )
    },
  },
  resolved: {
    icon: 'check_circle',
    label: 'Resolved',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('success-light'),
        getClassMap().textColor('success'),
      )
    },
  },
  hot: {
    icon: 'local_fire_department',
    label: 'Hot',
    get tone() {
      return getClassMap().cn(
        getClassMap().bgColor('error-light'),
        getClassMap().textColor('error'),
      )
    },
  },
}

interface ThreadRowProps {
  id: string
  slug?: string
  title: string
  excerpt?: string
  author: { username: string; reputation?: number; tier?: ReputationTier }
  category?: { name: string; slug: string; color?: string }
  replyCount: number
  viewCount: number
  lastActivityAt: string
  statuses?: ThreadStatus[]
  unread?: boolean
  votes?: number
  isModeratorAuthor?: boolean
}

const formatCompact = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : n.toLocaleString()

const formatRelative = (iso: string) => {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return iso
  const diff = Math.max(Date.now() - then, 0)
  const minutes = Math.round(diff / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days}d`
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function ThreadRow({
  id,
  slug,
  title,
  excerpt,
  author,
  category,
  replyCount,
  viewCount,
  lastActivityAt,
  statuses = [],
  unread = false,
  votes,
  isModeratorAuthor = false,
}: ThreadRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const visibleStatuses = statuses.filter((s): s is keyof typeof STATUS_PILL => s !== 'open')
  const initials = author.username.slice(0, 2).toUpperCase()
  return (
    <article
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'lg' }),
        cm.sp('px', 5),
        cm.sp('py', 4),
        'group',
        cm.position('relative'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 30),
        cm.when({ on: 'hover' }).bgColor('surface-container-lowest'),
        cm.transition('colors'),
      )}
    >
      {unread && (
        <span
          aria-label={t('status.unread', {}, { defaultValue: 'Unread' })}
          className={cm.cn(
            cm.roundedFull,
            cm.w(2),
            cm.h(2),
            cm.position('absolute'),
            cm.offset('left', 1),
            cm.offset('top', '1/2'),
            cm.translateY('-1/2'),
            cm.bgColor('primary'),
          )}
        />
      )}
      <div
        className={cm.cn(
          cm.flexShrink(0),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('flex'),
          cm.flex({ direction: 'col', align: 'center' }),
        )}
      >
        <div
          className={cm.cn(
            cm.w(10),
            cm.h(10),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.fontWeight('bold'),
            cm.roundedFull,
            cm.bgColor('primary', 10),
            cm.textColor('primary'),
            cm.textSize('xs'),
          )}
          aria-hidden
        >
          {initials}
        </div>
        {typeof votes === 'number' && (
          <div className={cm.cn(cm.textCenter, cm.sp('mt', 2))}>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.tabularNumbers,
                cm.textColor('on-surface'),
              )}
            >
              {votes}
            </span>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('none'),
              )}
            >
              {t('threadRow.votes', {}, { defaultValue: 'votes' })}
            </p>
          </div>
        )}
      </div>
      <div className={cm.cn(cm.flex1, cm.stack(2), cm.minW(0))}>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
          {visibleStatuses.map((status) => {
            const pill = STATUS_PILL[status]
            return (
              <span
                key={status}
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
                  pill.tone,
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))} aria-hidden>
                  {pill.icon}
                </span>
                {t(`threadRow.status.${status}`, {}, { defaultValue: pill.label })}
              </span>
            )
          })}
          <Link
            to={`/t/${slug ?? id}`}
            className={cm.cn(
              cm.textSize('base'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
              cm.when({ group: 'hover' }).textColor('primary'),
              cm.transition('colors'),
              cm.textTruncate,
            )}
          >
            {title}
          </Link>
        </div>
        {excerpt && (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.lineClamp(2),
            )}
          >
            {excerpt}
          </p>
        )}
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'md' }),
            cm.textSize('xs'),
            cm.flexWrap('wrap'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <Link
            to={`/u/${author.username}`}
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {`@${author.username}`}
          </Link>
          {isModeratorAuthor && (
            <span
              className={cm.cn(
                cm.sp('px', 2),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.sp('py', 0.5),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.bgColor({ var: '--color-moderator-light' }),
                cm.textColor({ var: '--color-moderator' }),
                cm.ring(1),
                cm.ringColor({ var: '--color-moderator' }, 30),
              )}
            >
              {t('threadRow.moderatorBadge', {}, { defaultValue: 'Moderator' })}
            </span>
          )}
          <ReputationBadge score={author.reputation ?? 0} tier={author.tier} />
          {category && (
            <Link
              to={`/c/${category.slug}`}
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
                cm.textColor('on-surface-variant'),
                cm.bgColor('surface-container'),
                cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                cm.transition('colors'),
              )}
              style={
                category.color ? { boxShadow: `inset 3px 0 0 0 ${category.color}` } : undefined
              }
            >
              {category.name}
            </Link>
          )}
          <span className={cm.cn(cm.textColor('on-surface-variant'))}>·</span>
          <span>{formatRelative(lastActivityAt)}</span>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'end', gap: 'xs' }),
          cm.textRight,
          cm.flexShrink(0),
        )}
      >
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1),
            cm.textColor('on-surface'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }), cm.textColor('primary'))}
            aria-hidden
          >
            chat_bubble
          </span>
          <span className={cm.tabularNumbers}>{formatCompact(replyCount)}</span>
        </span>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden>
            visibility
          </span>
          <span className={cm.tabularNumbers}>{formatCompact(viewCount)}</span>
        </span>
      </div>
    </article>
  )
}

export default ThreadRow
