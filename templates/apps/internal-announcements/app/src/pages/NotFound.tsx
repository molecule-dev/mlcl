/**
 * NotFound — catch-all 404 page rendered for unknown routes.
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from '../components/BrandWordmark.js'

export function NotFound() {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.sp('px', 6),
        cm.sp('py', 12),
        cm.bgColor('background'),
        cm.textAlign('center'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ direction: 'col', align: 'center', gap: 'md' }),
          cm.sp('p', 10),
          cm.position('relative'),
          cm.maxW('xl'),
          cm.cornerRadius({ rem: 2 }),
          cm.overflow('hidden'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-container'),
          cm.textColor('white'),
        )}
      >
        <div
          className={cm.cn(
            cm.w(60),
            cm.h(60),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 11 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary-fixed', 80),
            cm.position('relative'),
            cm.zIndex(10),
          )}
        >
          {t('notFound.eyebrow', {}, { defaultValue: '404 — off-channel' })}
        </span>
        <h1
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.position('relative'),
            cm.zIndex(10),
            cm.textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('notFound.title', {}, { defaultValue: 'This announcement is missing.' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('base'),
            cm.position('relative'),
            cm.zIndex(10),
            cm.lineHeight('relaxed'),
            cm.maxW('md'),
            cm.textColor('primary-fixed', 90),
          )}
        >
          {t(
            'notFound.body',
            {},
            {
              defaultValue:
                'It may have been archived, the link copied wrong, or the announcement was for a different team. Plenty more in the feed.',
            },
          )}
        </p>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.position('relative'),
            cm.zIndex(10),
            cm.flexWrap('wrap'),
            cm.justifyContent('center'),
          )}
        >
          <Link
            to="/feed"
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.cornerRadius('full'),
              cm.bgColor('surface'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).translateY(-0.5),
              cm.transition('transform'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>campaign</span>
            {t('notFound.ctaFeed', {}, { defaultValue: 'Back to feed' })}
          </Link>
          <Link
            to="/search"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 40),
              cm.textColor('white'),
              cm.when({ on: 'hover' }).bgColor('surface', 10),
              cm.backdropBlur('md'),
              cm.transition('colors'),
            )}
          >
            {t('notFound.ctaSearch', {}, { defaultValue: 'Search announcements' })}
          </Link>
        </div>
      </div>
      <p
        className={cm.cn(
          cm.sp('mt', 8),
          cm.textSize('xs'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <BrandWordmark as="span" footer withTagline />
      </p>
    </div>
  )
}

export default NotFound
