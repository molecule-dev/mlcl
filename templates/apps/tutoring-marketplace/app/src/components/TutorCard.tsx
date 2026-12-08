import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Featured/result tutor card — circular avatar overlapping a soft surface
 * card, headline, verified pill, subject pills (max 3 + "+N"), star rating,
 * hourly rate. Hover lifts the card and deepens the shadow.
 *
 * Translated from personal-finance's account triad pattern + lms's CourseCard
 * hover treatment.
 */

export type TutorCardProps = {
  id: string
  name: string
  avatarSeed?: string
  headline: string
  subjects: string[]
  ratePerHour: number
  rating: number
  reviewCount: number
  verified?: boolean
  topRated?: boolean
  online?: boolean
}

export function TutorCard({
  id,
  name,
  avatarSeed,
  headline,
  subjects,
  ratePerHour,
  rating,
  reviewCount,
  verified = false,
  topRated = false,
  online = false,
}: TutorCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const visibleSubjects = subjects.slice(0, 3)
  const overflow = Math.max(0, subjects.length - 3)
  const seed = avatarSeed ?? id

  return (
    <Link
      to={`/tutor/${id}`}
      data-mol-id={`tutor-card-${id}`}
      className={cm.cn(
        cm.position('relative'),
        'group',
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        cm.transition('all'),
        cm.duration(300),
        cm.when({ on: 'hover' }).translateY(-1),
        cm.when({ on: 'hover' }).shadow('lg'),
        cm.sp('pt', 12),
        cm.sp('pb', 6),
        cm.sp('px', 6),
        cm.sp('mt', 12),
        cm.display('block'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center' }),
          cm.position('absolute'),
          cm.offset('top', -10),
          cm.offset('left', '1/2'),
          cm.translateX('-1/2'),
        )}
      >
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.cornerRadius('full'),
            cm.ring(4),
            cm.ringColor('surface-container-lowest'),
            cm.shadow('md'),
            cm.overflow('hidden'),
          )}
          style={{ width: 80, height: 80 }}
        >
          <img
            src={`https://i.pravatar.cc/160?u=${encodeURIComponent(seed)}`}
            alt={t('tutorCard.avatarAlt', { name }, { defaultValue: 'Portrait of {{name}}' })}
            className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
          />
          {online && (
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', 1),
                cm.offset('right', 1),
                cm.w(3),
                cm.h(3),
                cm.cornerRadius('full'),
                cm.ring(2),
                cm.ringColor('surface-container-lowest'),
              )}
              style={{ backgroundColor: 'var(--chalk-available)' }}
            />
          )}
        </div>
      </div>

      <div className={cm.cn(cm.textCenter, cm.stack(2))}>
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'center', gap: 'xs' }))}>
          <h3
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('lg'),
              cm.fontFamily('display'),
              cm.letterSpacing('tight'),
            )}
          >
            {name}
          </h3>
          {verified && (
            <span
              aria-label={t('tutorCard.verified', {}, { defaultValue: 'Verified tutor' })}
              className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
              style={{ color: 'var(--chalk-verified)', fontVariationSettings: "'FILL' 1" }}
            >
              verified
            </span>
          )}
        </div>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.lineClamp(2),
            cm.minH(10),
          )}
        >
          {headline}
        </p>

        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
            cm.sp('mt', 1),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
            style={{ color: 'var(--chalk-top-rated)', fontVariationSettings: "'FILL' 1" }}
          >
            star
          </span>
          <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
            {rating.toFixed(1)}
          </span>
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            (
            {t(
              'common.countReviews',
              { count: reviewCount },
              { defaultValue: '{{count}} reviews' },
            )}
            )
          </span>
        </div>

        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
            cm.flexWrap('wrap'),
            cm.sp('mt', 3),
          )}
        >
          {visibleSubjects.map((subject) => (
            <span
              key={subject}
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.cornerRadius('full'),
                cm.sp('px', 3),
                cm.sp('py', 1),
              )}
              style={{
                backgroundColor: 'var(--chalk-booked-light)',
                color: 'var(--mol-color-primary-dark)',
              }}
            >
              {subject}
            </span>
          ))}
          {overflow > 0 && (
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.cornerRadius('full'),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.bgColor('surface-container'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('tutorCard.subjectOverflow', { count: overflow }, { defaultValue: '+{{count}}' })}
            </span>
          )}
        </div>

        <div
          className={cm.cn(
            cm.flex({ align: 'baseline', justify: 'between' }),
            cm.sp('mt', 5),
            cm.sp('pt', 4),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 30),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'xs' }))}>
            <span
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.fontFamily('display'),
                cm.letterSpacing('tight'),
                cm.tabularNumbers,
              )}
            >
              ${ratePerHour}
            </span>
            <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
              {t('tutorCard.perHour', {}, { defaultValue: '/ hr' })}
            </span>
          </div>
          {topRated && (
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.cornerRadius('full'),
                cm.sp('px', 2),
                cm.sp('py', 0.5),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              style={{
                backgroundColor: 'var(--chalk-top-rated-light)',
                color: 'var(--chalk-top-rated)',
                fontSize: '0.625rem',
              }}
            >
              {t('tutorCard.topRated', {}, { defaultValue: 'Top rated' })}
            </span>
          )}
        </div>
      </div>
    </Link>
  )
}

export default TutorCard
