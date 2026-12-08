import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Review card — compact reviewer chip (avatar + name + relative date),
 * inline 5-star rating, body text with 1.6 line-height. Used on
 * TutorProfile and TutorDashboard.
 *
 * Translated from personal-finance ActivityRow + crm ActivityFeed.
 */

export type ReviewCardProps = {
  id: string
  reviewerName: string
  reviewerAvatarSeed?: string
  rating: number
  body: string
  postedAgo: string
  subject?: string
}

export function ReviewCard({
  id,
  reviewerName,
  reviewerAvatarSeed,
  rating,
  body,
  postedAgo,
  subject,
}: ReviewCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const seed = reviewerAvatarSeed ?? id
  const stars = Math.max(0, Math.min(5, Math.round(rating)))

  return (
    <article
      className={cm.cn(
        cm.sp('p', 5),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 20),
        cm.shadow('sm'),
        cm.transition('all'),
        cm.when({ on: 'hover' }).shadow('md'),
      )}
    >
      {/* A <div>, not <header>: a review attribution row is card content,
          not a page banner — <header> here reads as a duplicated app bar. */}
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          // Stars are one rigid run; in narrow cards (e.g. 3-up testimonial
          // grids at tablet) let them wrap below the name instead of pushing
          // the card past the viewport.
          cm.flexWrap('wrap'),
        )}
      >
        <div
          className={cm.cn(
            cm.cornerRadius('full'),
            cm.overflow('hidden'),
            cm.ring(2),
            cm.ringColor('surface-container-lowest'),
            cm.shadow('sm'),
            cm.flexShrink(0),
          )}
          style={{ width: 36, height: 36 }}
        >
          <img
            src={`https://i.pravatar.cc/72?u=${encodeURIComponent(seed)}`}
            alt=""
            className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
          />
        </div>
        <div className={cm.cn(cm.flex1, cm.minW(0))}>
          <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textTruncate)}>
            {reviewerName}
          </p>
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {subject
              ? t(
                  'reviewCard.headlineWithSubject',
                  { subject, ago: postedAgo },
                  { defaultValue: '{{subject}} • {{ago}}' },
                )
              : t('reviewCard.headline', { ago: postedAgo }, { defaultValue: '{{ago}}' })}
          </p>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexShrink(0))}>
          {Array.from({ length: 5 }).map((_, i) => (
            <span
              key={i}
              aria-hidden="true"
              className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
              style={{
                color: i < stars ? 'var(--chalk-top-rated)' : 'var(--mol-color-border)',
                fontVariationSettings: i < stars ? "'FILL' 1" : "'FILL' 0",
              }}
            >
              star
            </span>
          ))}
        </div>
      </div>
      <p
        className={cm.cn(
          cm.textSize('sm'),
          cm.sp('mt', 3),
          cm.textColor('on-surface'),
          cm.lineHeight({ ratio: 1.65 }),
        )}
      >
        {body}
      </p>
    </article>
  )
}

export default ReviewCard
