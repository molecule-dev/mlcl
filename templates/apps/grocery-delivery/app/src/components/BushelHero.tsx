import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface CtaConfig {
  to: string
  key: string
  defaultLabel: string
  icon: string
}

interface BushelHeroProps {
  itemsInStock: number
  /** Average delivery window in minutes (rendered as `{{n}}m`). */
  averageDeliveryMins: string
  freshDealsCount: number
  /** Optional active "Delivering to" address rendered as a frosted pill. */
  deliverToLabel?: string
  headlineKey: string
  headlineDefault: string
  subtitleKey: string
  subtitleDefault: string
  primaryCta: CtaConfig
  secondaryCta?: CtaConfig
}

/**
 * Gradient hero card — Bushel's signature green→lime treatment.
 * Decorative blurred orbs, frosted-glass stat tiles (items / avg ETA /
 * deals), large headline, and 1-2 CTA pills.
 *
 * Translated from food-delivery/RestaurantsHero.tsx, recoloured to
 * Bushel's primary-green palette and adapted to grocery stat semantics.
 */
export function BushelHero({
  itemsInStock,
  averageDeliveryMins,
  freshDealsCount,
  deliverToLabel,
  headlineKey,
  headlineDefault,
  subtitleKey,
  subtitleDefault,
  primaryCta,
  secondaryCta,
}: BushelHeroProps) {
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
          'linear-gradient(135deg, var(--color-gradient-start) 0%, var(--color-gradient-mid) 50%, var(--color-gradient-end) 100%)',
        minHeight: '320px',
      }}
    >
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
          cm.pointerEvents('none'),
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
          cm.pointerEvents('none'),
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
          cm.bgColor('lime-300', 40),
          cm.blur('2xl'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      />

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
          cm.pointerEvents('none'),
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
          cm.pointerEvents('none'),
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
                'bushelHero.deliverTo',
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
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
            )}
          >
            {t('bushelHero.openLabel', {}, { defaultValue: 'Open now' })}
          </span>
        </div>

        <div className={cm.sp('mt', 6)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 85),
              cm.sp('mb', 2),
            )}
          >
            {t('bushelHero.eyebrow', {}, { defaultValue: 'Fresh aisles · live delivery' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('black'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 1.05 }),
            )}
            style={{ fontFamily: 'DM Sans, sans-serif' }}
          >
            {t(headlineKey, { count: itemsInStock }, { defaultValue: headlineDefault })}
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
            {t(subtitleKey, { count: itemsInStock }, { defaultValue: subtitleDefault })}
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
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 70),
              )}
            >
              {t('bushelHero.itemsLabel', {}, { defaultValue: 'In stock' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('black'),
                cm.tabularNumbers,
                cm.sp('mt', 1),
              )}
              style={{ fontFamily: 'DM Sans, sans-serif' }}
            >
              {itemsInStock.toLocaleString()}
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
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 70),
              )}
            >
              {t('bushelHero.etaLabel', {}, { defaultValue: 'Avg ETA' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('black'),
                cm.tabularNumbers,
                cm.sp('mt', 1),
              )}
              style={{ fontFamily: 'DM Sans, sans-serif' }}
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
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 70),
              )}
            >
              {t('bushelHero.dealsLabel', {}, { defaultValue: 'Fresh deals' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('black'),
                cm.tabularNumbers,
                cm.sp('mt', 1),
              )}
              style={{ fontFamily: 'DM Sans, sans-serif' }}
            >
              {freshDealsCount}
            </p>
          </div>
        </div>

        <div
          className={cm.cn(cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }), cm.sp('mt', 6))}
        >
          <Link
            to={primaryCta.to}
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 7),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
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
              {primaryCta.icon}
            </span>
            {t(primaryCta.key, {}, { defaultValue: primaryCta.defaultLabel })}
          </Link>
          {secondaryCta && (
            <Link
              to={secondaryCta.to}
              className={cm.cn(
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 7),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 30),
                cm.when({ on: 'hover' }).bgColor('surface', 10),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                {secondaryCta.icon}
              </span>
              {t(secondaryCta.key, {}, { defaultValue: secondaryCta.defaultLabel })}
            </Link>
          )}
        </div>
      </div>
    </section>
  )
}
