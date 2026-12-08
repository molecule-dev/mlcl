import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface ReviewQueueItem {
  id: string
  title: string
  /** Material symbol icon name (e.g. "language", "science"). */
  icon: string
  /** "Due in 2 hrs" / "Due today" / "Due tomorrow". */
  dueLabel: string
  /** Card count waiting to be reviewed. */
  cardCount: number
  /** Whether this item is the most-urgent / featured one. */
  featured?: boolean
  to?: string
}

/**
 * Snap-card used in the dashboard "Review Queue" horizontal scroller. The
 * featured variant uses the gradient primary CTA; non-featured items use a
 * tonal surface variant with a soft-button CTA.
 */
export function ReviewQueueCard({ item }: { item: ReviewQueueItem }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const featured = !!item.featured

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 5),
        cm.minW({ px: 280 }),
        cm.snapAlign('start'),
        cm.cornerRadius({ rem: 1.5 }),
        cm.transition('colors'),
        featured
          ? cm.cn(
              cm.bgColor('surface-container-low'),
              cm.when({ on: 'hover' }).bgColor('surface-container-high'),
            )
          : cm.cn(
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 20),
              cm.bgColor('surface-container-lowest'),
              'hover:shadow-ambient',
            ),
      )}
      data-mol-id={`review-queue-card-${item.id}`}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 4))}>
        <span
          className={cm.cn(
            cm.sp('p', 2),
            cm.cornerRadius('lg'),
            cm.iconGlyphFont,
            featured
              ? cm.cn(cm.bgColor('secondary-fixed-dim', 20), cm.textColor('secondary'))
              : cm.cn(cm.bgColor('surface-container-high'), cm.textColor('on-surface-variant')),
          )}
          aria-hidden="true"
        >
          {item.icon}
        </span>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            featured ? cm.textColor('secondary') : cm.textColor('on-surface-variant'),
          )}
        >
          {item.dueLabel}
        </span>
      </div>
      <h4 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.textColor('on-surface'))}>
        {item.title}
      </h4>
      <p
        className={cm.cn(
          cm.textSize('sm'),
          'serif-text',
          cm.sp('mt', 1),
          cm.sp('mb', 6),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t(
          'reviewQueueCard.cardsWaiting',
          { count: item.cardCount },
          { defaultValue: '{{count}} cards waiting' },
        )}
      </p>
      <Link
        to={item.to ?? `/study/${item.id}`}
        className={cm.cn(
          cm.sp('py', 3),
          cm.textCenter,
          cm.fontWeight('semibold'),
          cm.display('block'),
          cm.w('full'),
          cm.cornerRadius('xl'),
          cm.transition('opacity'),
          featured
            ? cm.cn(
                'gradient-primary',
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).opacity(90),
              )
            : cm.cn(
                cm.bgColor('surface-container-high'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
              ),
        )}
      >
        {t('reviewQueueCard.startReview', {}, { defaultValue: 'Start Review' })}
      </Link>
    </div>
  )
}
