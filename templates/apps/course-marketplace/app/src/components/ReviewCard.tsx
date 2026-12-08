/**
 * Review card — avatar + name + date + numeric rating + star row + body.
 * Editorial divider beneath each row so a vertical stack of reviews
 * reads as one continuous list.
 *
 * Translated from blog/personal-finance editorial activity-row treatment
 * into Lectura's purple/gold rating palette per DESIGN.md.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type ReviewCardProps = {
  authorName: string
  authorRole?: string
  rating: number
  postedAt: string
  body: string
  avatarSeed?: string
}

function StarRow({ rating }: { rating: number }) {
  const cm = getClassMap()
  const stars: string[] = []
  for (let i = 0; i < 5; i++) {
    if (i < Math.floor(rating)) stars.push('star')
    else if (i === Math.floor(rating) && rating - Math.floor(rating) >= 0.5) stars.push('star_half')
    else stars.push('star_outline')
  }
  return (
    <div
      className={cm.cn(
        cm.display('flex'),
        cm.alignItems('center'),
        cm.textColor({ var: '--market-star' }),
      )}
      aria-label={`${rating} of 5 stars`}
    >
      {stars.map((name, i) => (
        <span key={i} className={cm.cn(cm.iconGlyphFont, 'filled-icon', cm.textSize({ px: 14 }))}>
          {name}
        </span>
      ))}
    </div>
  )
}

export function ReviewCard(props: ReviewCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const seed = props.avatarSeed ?? props.authorName.toLowerCase().replace(/\s+/g, '-')
  return (
    <article
      className={cm.cn(
        cm.sp('py', 6),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 20),
        cm.when({ last: true }).borderWidth(0),
        cm.display('flex'),
        cm.gap(4),
      )}
      data-mol-id="review-card"
    >
      <img
        src={`https://i.pravatar.cc/80?u=${seed}`}
        alt={props.authorName}
        className={cm.cn(
          cm.w(10),
          cm.h(10),
          cm.cornerRadius('full'),
          cm.objectFit('cover'),
          cm.flexShrink(0),
        )}
      />
      <div className={cm.cn(cm.flexFactor(1), cm.minW(0))}>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.sp('mb', 1))}>
          <span
            className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'), cm.textColor('on-surface'))}
          >
            {props.authorName}
          </span>
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {props.postedAt}
          </span>
        </div>
        {props.authorRole && (
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.sp('mb', 2),
              cm.textColor('on-surface-variant'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontWeight('medium'),
            )}
          >
            {props.authorRole}
          </p>
        )}
        <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.sp('mb', 2))}>
          <StarRow rating={props.rating} />
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
            )}
          >
            {props.rating.toFixed(1)}
          </span>
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t('reviewCard.outOf5', {}, { defaultValue: '/ 5' })}
          </span>
        </div>
        <p
          className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface'), cm.lineHeight('relaxed'))}
        >
          {props.body}
        </p>
      </div>
    </article>
  )
}

export default ReviewCard
