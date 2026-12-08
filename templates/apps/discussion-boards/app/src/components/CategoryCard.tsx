/**
 * Category card — anchor entry on the CategoriesList page. Per DESIGN.md:
 * 32-icon left, name + description center, stats right, with a colored left
 * border accent that reflects the category's brand color. Hover lifts and
 * tints the border into the indigo-primary.
 *
 * Translated from personal-finance's DashboardAccountOverview tile (icon
 * tile + label + value + soft surface) and blog's PostListItem (group
 * hover + uppercase tracking-widest stat row).
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface CategoryCardProps {
  slug: string
  name: string
  description: string
  icon?: string
  color?: string
  threadCount: number
  postCount: number
  lastActivityAt?: string
  lastThreadTitle?: string
  status?: 'live' | 'pinned' | 'archived'
}

const STATUS_LABEL: Record<NonNullable<CategoryCardProps['status']>, string> = {
  live: 'Live',
  pinned: 'Pinned',
  archived: 'Archived',
}

const STATUS_TONE: Record<NonNullable<CategoryCardProps['status']>, string> = {
  get live() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light'),
      getClassMap().textColor('success'),
    )
  },
  get pinned() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light'),
      getClassMap().textColor('warning'),
    )
  },
  get archived() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-secondary'),
      getClassMap().textColor('foreground-secondary'),
    )
  },
}

const formatCompact = (n: number | undefined | null) => {
  const v = typeof n === 'number' && Number.isFinite(n) ? n : 0
  return v >= 1000 ? `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k` : v.toLocaleString()
}

const formatRelative = (iso?: string) => {
  if (!iso) return ''
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return iso
  const diff = Math.max(Date.now() - then, 0)
  const minutes = Math.round(diff / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days}d ago`
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function CategoryCard({
  slug,
  name,
  description,
  icon = 'forum',
  color = 'var(--mol-color-primary)',
  threadCount,
  postCount,
  lastActivityAt,
  lastThreadTitle,
  status = 'live',
}: CategoryCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <Link
      to={`/c/${slug}`}
      className={cm.cn(
        cm.flex({ align: 'stretch', gap: 'lg' }),
        cm.sp('p', 5),
        // Stats wrap BELOW the text on phones (a side column crushed the
        // name into mid-word breaks at 390px); side-by-side from sm up.
        'group',
        cm.position('relative'),
        cm.flexWrap('wrap'),
        cm.overflow('hidden'),
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('lg'),
        cm.when({ on: 'hover' }).shadowColor('primary', 10),
        cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
        cm.transition('all'),
      )}
    >
      <div
        aria-hidden
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0, 'y'),
          cm.offset('left', 0),
          cm.w(1.5),
        )}
        style={{ background: color }}
      />
      <div
        className={cm.cn(
          cm.w(12),
          cm.h(12),
          cm.flex({ align: 'center', justify: 'center' }),
          cm.roundedFull,
          cm.flexShrink(0),
          cm.sp('ml', 2),
          cm.textColor('white'),
          cm.shadow('sm'),
          cm.shadowColor('primary', 30),
          cm.transition('transform'),
          cm.when({ group: 'hover' }).scale(105),
        )}
        style={{ background: color }}
      >
        <span className="material-symbols-outlined" aria-hidden>
          {icon}
        </span>
      </div>
      <div className={cm.cn(cm.flex1, cm.stack(2), cm.minW(0))}>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
          <h3
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              // Wrap whole words to two lines instead of truncating: category
              // names are the primary scan target on a phone.
              cm.textColor('on-surface'),
              cm.when({ group: 'hover' }).textColor('primary'),
              cm.transition('colors'),
              cm.lineClamp(2),
            )}
          >
            {name}
          </h3>
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.sp('py', 0.5),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              STATUS_TONE[status],
            )}
          >
            {t(`categoryCard.status.${status}`, {}, { defaultValue: STATUS_LABEL[status] })}
          </span>
        </div>
        <p
          className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.lineClamp(2))}
        >
          {description}
        </p>
        {lastThreadTitle && (
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.textTruncate,
            )}
          >
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
                cm.sp('mr', 2),
              )}
            >
              {t('categoryCard.latestLabel', {}, { defaultValue: 'Latest' })}
            </span>
            {lastThreadTitle}
          </p>
        )}
      </div>
      <div
        className={cm.cn(
          cm.display('flex'),
          cm.w('full'),
          cm.flexDirection('row'),
          cm.alignItems('end'),
          cm.justifyContent('between'),
          cm.gap(4),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 20),
          cm.sp('pt', 3),
          cm.when({ from: 'sm' }).w('auto'),
          cm.when({ from: 'sm' }).flexDirection('col'),
          cm.when({ from: 'sm' }).alignItems('end'),
          cm.when({ from: 'sm' }).gap(2),
          cm.when({ from: 'sm' }).borderWidth(0, 'top'),
          cm.when({ from: 'sm' }).sp('pt', 0),
        )}
      >
        <div className={cm.cn(cm.textRight)}>
          <p
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('categoryCard.threadsLabel', {}, { defaultValue: 'Threads' })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.tabularNumbers,
              cm.textColor('on-surface'),
            )}
          >
            {formatCompact(threadCount)}
          </p>
        </div>
        <div className={cm.cn(cm.textRight)}>
          <p
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('categoryCard.postsLabel', {}, { defaultValue: 'Posts' })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.tabularNumbers,
              cm.textColor('on-surface-variant'),
            )}
          >
            {formatCompact(postCount)}
          </p>
        </div>
        {lastActivityAt && (
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {formatRelative(lastActivityAt)}
          </p>
        )}
      </div>
    </Link>
  )
}

export default CategoryCard
