import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface RestaurantsHeroProps {
  totalRestaurants: number
  averageDeliveryMins: string
  promoCount: number
  /** Optional active address to display in the chip. */
  deliverToLabel?: string
}

/**
 * Appetizing photo-rich hero for Chariot's restaurants page — warm
 * crimson-amber gradient, large headline, frosted-glass stat tiles, and a
 * decorative ring of "menu plates" floating in the corner.
 *
 * Translated from online-store's StorefrontTrendingSection / banking's
 * BalanceHero pattern, recoloured to Chariot's primary-amber palette.
 */
export function RestaurantsHero({
  totalRestaurants,
  averageDeliveryMins,
  promoCount,
  deliverToLabel,
}: RestaurantsHeroProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <section
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.shadow('2xl'),
        cm.shadowColor('primary', 20),
      )}
      style={{
        background:
          'linear-gradient(135deg, var(--color-primary) 0%, var(--color-accent) 50%, var(--color-star) 100%)',
        minHeight: '320px',
      }}
    >
      {/* Decorative orbs / plates */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -20),
          cm.w(72),
          cm.h(72),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 15),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 12),
          cm.offset('top', 12),
          cm.w(20),
          cm.h(20),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 20),
          cm.blur('2xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 32),
          cm.offset('bottom', 12),
          cm.w(32),
          cm.h(32),
          cm.cornerRadius('full'),
          cm.bgColor('amber-400', 40),
          cm.blur('2xl'),
        )}
        aria-hidden="true"
      />

      {/* Floating plate ornaments */}
      <div
        className={cm.cn(
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('block'),
          cm.position('absolute'),
          cm.offset('right', 12),
          cm.offset('top', 16),
          cm.w(32),
          cm.h(32),
          cm.cornerRadius('full'),
          cm.borderWidth(4),
          cm.borderColor('surface', undefined, 20),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('block'),
          cm.position('absolute'),
          cm.offset('right', 20),
          cm.offset('top', 32),
          cm.w(20),
          cm.h(20),
          cm.cornerRadius('full'),
          cm.borderWidth(2),
          cm.borderColor('surface', undefined, 30),
        )}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('p', 8),
          cm.when({ from: 'lg' }).sp('p', 10),
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.justifyContent('between'),
          cm.minH({ px: 320 }),
        )}
      >
        <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
          {deliverToLabel && (
            <span
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
                location_on
              </span>
              {t(
                'restaurantsHero.deliverTo',
                { addr: deliverToLabel },
                { defaultValue: 'Delivering to {{addr}}' },
              )}
            </span>
          )}
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('full'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
            )}
          >
            {t('restaurantsHero.openNowLabel', {}, { defaultValue: 'Open now' })}
          </span>
        </div>

        <div className={cm.sp('mt', 6)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 80),
              cm.sp('mb', 2),
            )}
          >
            {t(
              'restaurantsHero.eyebrow',
              {},
              { defaultValue: 'Local restaurants · live delivery' },
            )}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 1.05 }),
            )}
          >
            {t(
              'restaurantsHero.headline',
              { count: totalRestaurants },
              { defaultValue: '{{count}} kitchens, hot at your door' },
            )}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.when({ from: 'md' }).textSize('base'),
              cm.textColor('white', 85),
              cm.sp('mt', 3),
              cm.maxW('lg'),
            )}
          >
            {t(
              'restaurantsHero.subline',
              { mins: averageDeliveryMins },
              { defaultValue: 'Average delivery {{mins}} min · most orders arrive earlier' },
            )}
          </p>
        </div>

        <div className={cm.cn(cm.grid({ cols: 3, gap: 'md' }), cm.sp('mt', 8), cm.maxW('xl'))}>
          <div
            className={cm.cn(
              cm.bgColor('surface', 10),
              cm.backdropBlur('md'),
              cm.cornerRadius('xl'),
              cm.sp('p', 3),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 60),
              )}
            >
              {t('restaurantsHero.openNow', {}, { defaultValue: 'Open now' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                cm.sp('mt', 1),
              )}
            >
              {totalRestaurants}
            </p>
          </div>
          <div
            className={cm.cn(
              cm.bgColor('surface', 10),
              cm.backdropBlur('md'),
              cm.cornerRadius('xl'),
              cm.sp('p', 3),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 60),
              )}
            >
              {t('restaurantsHero.avgEta', {}, { defaultValue: 'Avg ETA' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                cm.sp('mt', 1),
              )}
            >
              {averageDeliveryMins}m
            </p>
          </div>
          <div
            className={cm.cn(
              cm.bgColor('surface', 10),
              cm.backdropBlur('md'),
              cm.cornerRadius('xl'),
              cm.sp('p', 3),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 60),
              )}
            >
              {t('restaurantsHero.promos', {}, { defaultValue: 'Deals on' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                cm.sp('mt', 1),
              )}
            >
              {promoCount}
            </p>
          </div>
        </div>

        <div
          className={cm.cn(cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }), cm.sp('mt', 6))}
        >
          <Link
            to="/search"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 7),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.bgColor('surface'),
              cm.textColor('on-surface'),
              cm.cornerRadius('full'),
              cm.when({ on: 'hover' }).bgColor('surface', 90),
              cm.transition('colors'),
              cm.shadow('lg'),
              cm.shadowColor('black', 10),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              search
            </span>
            {t('restaurantsHero.searchCta', {}, { defaultValue: 'Search dishes & cuisines' })}
          </Link>
          <Link
            to="/favorites"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 7),
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 30),
              cm.when({ on: 'hover' }).bgColor('surface', 10),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              favorite
            </span>
            {t('restaurantsHero.favoritesCta', {}, { defaultValue: 'Reorder favorites' })}
          </Link>
        </div>
      </div>
    </section>
  )
}
