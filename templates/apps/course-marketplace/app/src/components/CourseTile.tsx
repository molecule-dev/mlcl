/**
 * Course marketplace tile — 16:9 cover image, optional badge, title,
 * instructor, star rating, review count, price (with optional sale
 * strikethrough). Bestseller / New / Free badges sit top-left absolute.
 *
 * Translated from lms's CourseCard.tsx (image-over-card editorial
 * treatment) into the Lectura purple/gold palette per DESIGN.md.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type CourseTileBadge = 'bestseller' | 'new' | 'free'

export type CourseTileProps = {
  id: string
  title: string
  instructor: string
  rating: number
  reviewCount: number
  priceCents?: number
  originalPriceCents?: number
  imageSeed?: string
  badge?: CourseTileBadge
}

function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`
}

function StarRow({ rating }: { rating: number }) {
  const cm = getClassMap()
  const full = Math.floor(rating)
  const half = rating - full >= 0.5
  const stars: string[] = []
  for (let i = 0; i < 5; i++) {
    if (i < full) stars.push('star')
    else if (i === full && half) stars.push('star_half')
    else stars.push('star_outline')
  }
  return (
    <div
      className={cm.cn(cm.flex({ align: 'center' }), cm.textColor({ var: '--market-star' }))}
      aria-hidden="true"
    >
      {stars.map((name, i) => (
        <span key={i} className={cm.cn(cm.iconGlyphFont, 'filled-icon', cm.textSize({ px: 16 }))}>
          {name}
        </span>
      ))}
    </div>
  )
}

export function CourseTile(props: CourseTileProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const seed = props.imageSeed ?? `course-${props.id}`
  const badgeMap: Record<CourseTileBadge, { label: string; cls: string }> = {
    bestseller: {
      label: t('courseTile.badge.bestseller', {}, { defaultValue: 'Bestseller' }),
      cls: cm.cn(cm.bgColor('secondary-container'), cm.textColor('on-secondary-container')),
    },
    new: {
      label: t('status.new', {}, { defaultValue: 'New' }),
      cls: cm.cn(cm.bgColor('primary'), cm.textColor('on-primary')),
    },
    free: {
      label: t('nav.free', {}, { defaultValue: 'Free' }),
      cls: cm.cn(cm.bgColor({ var: '--color-lectura-green' }), cm.textColor('white')),
    },
  }
  const badge = props.badge ? badgeMap[props.badge] : null
  return (
    <Link
      to={`/courses/${props.id}`}
      data-mol-id={`course-tile-${props.id}`}
      className={cm.cn(
        'group',
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.overflow('hidden'),
        cm.shadow('sm'),
        cm
          .when({ on: 'hover' })
          .shadow({ x: 0, y: 12, blur: 32, color: { rgb: [75, 8, 201], alpha: 0.08 } }),
        cm.transition('all'),
        cm.duration(300),
      )}
    >
      <div
        className={cm.cn(cm.position('relative'), cm.aspectRatio('video'), cm.overflow('hidden'))}
      >
        <img
          alt={props.title}
          className={cm.cn(
            cm.w('full'),
            cm.h('full'),
            cm.objectFit('cover'),
            cm.when({ group: 'hover' }).scale(105),
            cm.transition('transform'),
            cm.duration(500),
          )}
          src={`https://picsum.photos/seed/${seed}/640/360`}
        />
        {badge && (
          <span
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 3),
              cm.offset('left', 3),
              cm.sp('px', 2.5),
              cm.sp('py', 1),
              cm.cornerRadius('default'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.letterSpacing('widest'),
              cm.textTransform('uppercase'),
              cm.shadow('sm'),
              badge.cls,
            )}
          >
            {badge.label}
          </span>
        )}
      </div>
      <div
        className={cm.cn(
          cm.sp('p', 5),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.flexGrow(),
          cm.gap(2),
        )}
      >
        <h3
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('base'),
            cm.lineHeight('tight'),
            cm.textColor('on-surface'),
            cm.lineClamp(2),
            cm.when({ group: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          {props.title}
        </h3>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('primary-container'),
            cm.fontWeight('medium'),
          )}
        >
          {props.instructor}
        </p>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.sp('mt', 1))}>
          <span
            className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'), cm.textColor('on-surface'))}
          >
            {props.rating.toFixed(1)}
          </span>
          <StarRow rating={props.rating} />
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            ({props.reviewCount.toLocaleString()})
          </span>
        </div>
        <div className={cm.cn(cm.flex({ align: 'baseline', gap: 2 }), cm.sp('mt', 2))}>
          {props.priceCents === undefined ? (
            <span
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('bold'),
                cm.textColor({ var: '--color-lectura-green' }),
              )}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {t('nav.free', {}, { defaultValue: 'Free' })}
            </span>
          ) : (
            <>
              <span
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                )}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {formatPrice(props.priceCents)}
              </span>
              {props.originalPriceCents !== undefined &&
                props.originalPriceCents > props.priceCents && (
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.textDecoration('line-through'),
                    )}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatPrice(props.originalPriceCents)}
                  </span>
                )}
            </>
          )}
        </div>
      </div>
    </Link>
  )
}

export default CourseTile
