import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BookCover } from './BookCover.js'

/**
 * A written review — cover, star rating, review text, and the
 * finished-on date. Used by the Reviews feed and BookDetail.
 */

interface ReviewCardProps {
  bookId: string
  title: string
  author: string
  coverStyle: string | null
  rating: number | null
  review: string | null
  finishedAt: string | null
  compact?: boolean
}

export function Stars({ rating }: { rating: number | null }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const rounded = rating ?? 0
  return (
    <span
      className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}
      role="img"
      aria-label={
        rating == null
          ? t('reviewCard.unratedAria', {}, { defaultValue: 'Unrated' })
          : t(
              'reviewCard.starsAria',
              { rating: rating.toFixed(0), of: 5 },
              { defaultValue: 'Rated {{rating}} out of {{of}} stars' },
            )
      }
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
          style={{
            color: n <= rounded ? 'var(--color-achievement)' : 'var(--color-outline-variant)',
            fontVariationSettings: n <= rounded ? "'FILL' 1" : undefined,
          }}
        >
          star
        </span>
      ))}
    </span>
  )
}

export function ReviewCard({
  bookId,
  title,
  author,
  coverStyle,
  rating,
  review,
  finishedAt,
  compact = false,
}: ReviewCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <article
      className={cm.cn(
        cm.flex({ align: 'start', gap: 'md' }),
        cm.sp('p', compact ? 4 : 6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('transform'),
      )}
    >
      <Link to={`/books/${bookId}`} className={cm.cn(cm.shrink0)} aria-label={title}>
        <BookCover
          title={title}
          author={author}
          coverStyle={coverStyle}
          size={compact ? 'sm' : 'md'}
        />
      </Link>
      <div className={cm.cn(cm.flex1, cm.minW(0))}>
        <Link to={`/books/${bookId}`}>
          <h3
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {title}
          </h3>
        </Link>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>{author}</p>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mt', 2))}>
          <Stars rating={rating} />
          <span
            className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'), cm.textColor('on-surface'))}
          >
            {rating != null ? rating.toFixed(0) : ''}
          </span>
          {finishedAt ? (
            <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t(
                'reviewCard.finishedOn',
                { date: new Date(finishedAt).toLocaleDateString() },
                { defaultValue: 'finished {{date}}' },
              )}
            </span>
          ) : null}
        </div>
        {review ? (
          <blockquote
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 3),
              cm.textColor('on-surface-variant'),
              cm.borderWidth(2, 'left'),
              cm.borderColor('primary-container'),
              cm.sp('pl', 3),
            )}
            style={{ fontFamily: 'var(--font-headline)' }}
          >
            “{review}”
          </blockquote>
        ) : null}
      </div>
    </article>
  )
}
