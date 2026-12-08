import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function formatTimeAgo(
  dateStr: string,
  t: (key: string, values?: Record<string, unknown>, opts?: { defaultValue: string }) => string,
): string {
  const diffMs = Date.now() - new Date(dateStr).getTime()
  const diffMin = Math.floor(diffMs / 60000)
  if (diffMin < 1) return t('common.justNow', {}, { defaultValue: 'just now' })
  if (diffMin < 60)
    return t('common.minutesAgo', { count: diffMin }, { defaultValue: '{{count}}m ago' })
  const diffHours = Math.floor(diffMin / 60)
  if (diffHours < 24)
    return t('common.hoursAgo', { count: diffHours }, { defaultValue: '{{count}}h ago' })
  return t(
    'common.daysAgo',
    { count: Math.floor(diffHours / 24) },
    { defaultValue: '{{count}}d ago' },
  )
}

export default function DiscussionThreadCard({
  discussion,
}: {
  discussion: Record<string, unknown>
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const category = String(discussion.category ?? 'general')
  const CATEGORY_LABELS: Record<string, string> = {
    'project-help': t('categories.projectHelp', {}, { defaultValue: 'Project Help' }),
    qa: t('categories.qa', {}, { defaultValue: 'Q&A' }),
    general: t('categories.general', {}, { defaultValue: 'General' }),
    'off-topic': t('categories.offTopic', {}, { defaultValue: 'Off-topic' }),
  }
  const categoryLabel = CATEGORY_LABELS[category] ?? category
  const categoryTone: Record<string, string> = {
    'project-help': cm.cn(
      cm.textColor('violet-700'),
      cm.when({ dark: true }).textColor('violet-300'),
    ),
    qa: cm.cn(cm.textColor('sky-700'), cm.when({ dark: true }).textColor('sky-300')),
    general: cm.textColor('warning'),
    'off-topic': cm.textColor('foreground-secondary'),
  }
  const categoryClass = categoryTone[category] ?? cm.textColor('primary')
  const dateStr = String(discussion.updatedAt ?? discussion.createdAt ?? '')
  const timeAgo = dateStr ? formatTimeAgo(dateStr, t) : ''
  return (
    <article
      className={cm.cn(
        cm.flex({ gap: 5 }),
        cm.sp('p', 6),
        cm.cursorPointer,
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.transition('all'),
        cm.when({ on: 'hover' }).scale({ ratio: 1.01 }),
        cm.when({ on: 'hover' }).shadow('xl'),
        cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
        'group',
        cm.position('relative'),
      )}
    >
      <div
        className={cm.cn(
          cm.w(1),
          cm.position('absolute'),
          cm.offset('left', 0),
          cm.offset('top', 0),
          cm.offset('bottom', 0),
          cm.bgColor('primary'),
          cm.cornerRadius('xl', 'left'),
        )}
      ></div>
      <img
        className={cm.cn(cm.w(12), cm.h(12), cm.roundedFull, cm.shrink0, cm.objectFit('cover'))}
        src={String(
          discussion.authorAvatar ??
            `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(
              String(discussion.authorId ?? discussion.authorName ?? discussion.id ?? 'student'),
            )}`,
        )}
        alt={String(discussion.authorName ?? '')}
      />
      <div className={cm.flex1}>
        <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 1))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              categoryClass,
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
            )}
          >
            {categoryLabel}
          </span>
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {timeAgo}
          </span>
        </div>
        <h3
          className={cm.cn(
            cm.textSize('lg'),
            cm.fontWeight('bold'),
            cm.sp('mb', 2),
            cm.textColor('on-surface'),
            cm.lineHeight('snug'),
            cm.when({ group: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          <Link
            to={`/discussions/${String(discussion.id ?? '')}`}
            className={cm.cn(
              cm.when({ part: 'after' }).position('absolute'),
              cm.when({ part: 'after' }).inset(0),
            )}
          >
            {String(discussion.title ?? '')}
          </Link>
        </h3>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mb', 4),
            cm.textColor('on-surface-variant'),
            cm.lineClamp(1),
            cm.opacity(80),
          )}
        >
          {String(discussion.body ?? discussion.excerpt ?? '')}
        </p>
        <div className={cm.flex({ align: 'center', gap: 6 })}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} data-icon="forum">
              forum
            </span>
            {t(
              'discussionThreadCard.replies',
              { count: Number(discussion.replyCount ?? 0) },
              { defaultValue: '{{count}} replies' },
            )}
          </div>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} data-icon="person">
              person
            </span>
            {t(
              'discussionThreadCard.author',
              { name: String(discussion.authorName ?? '') },
              { defaultValue: '{{name}}' },
            )}
          </div>
        </div>
      </div>
      <div className={cm.flex({ direction: 'col', align: 'end', justify: 'center' })}>
        <div
          className={cm.cn(
            cm.roundedFull,
            cm.sp('mb', 2),
            cm.w(2.5),
            cm.h(2.5),
            cm.bgColor('primary'),
            'shadow-glow',
            cm.shadowColor('primary', 50),
          )}
        ></div>
      </div>
    </article>
  )
}
export { DiscussionThreadCard }
