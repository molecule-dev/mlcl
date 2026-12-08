import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * 4:3 image-first card for browsing box themes. Status badge top-left,
 * optional "New" / "Limited Edition" corner ribbon, retail value bar at
 * the bottom of the content area.
 *
 * Translated from online-store/ArrivalCard.tsx (image-above-title pattern,
 * §20.1) and crm/ContactRow's status-pill treatment, fused with DESIGN.md
 * Box Card spec (16px radius, 4:3 image, corner ribbon).
 */
export interface BoxTheme {
  id: string
  slug: string
  name: string
  tagline: string
  imageUrl: string
  imageAlt: string
  retailValueLabel: string
  monthlyPriceLabel: string
  itemCount: number
  badge?: 'new' | 'limited' | null
  status?: 'available' | 'subscribed' | 'sold_out'
}

const ribbonStyles: Record<NonNullable<BoxTheme['badge']>, { bg: string; label: string }> = {
  new: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('primary'),
        getClassMap().textColor('on-primary'),
      )
    },
    label: 'NEW',
  },
  limited: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('secondary'),
        getClassMap().textColor('on-secondary'),
      )
    },
    label: 'LIMITED',
  },
}

const statusStyles: Record<NonNullable<BoxTheme['status']>, { bg: string; label: string }> = {
  available: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('surface'),
        getClassMap().textColor('on-surface'),
      )
    },
    label: 'AVAILABLE',
  },
  subscribed: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('success'),
        getClassMap().textColor('on-success'),
      )
    },
    label: 'SUBSCRIBED',
  },
  sold_out: {
    get bg() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-container-highest'),
        getClassMap().textColor('on-surface'),
      )
    },
    label: 'SOLD OUT',
  },
}

export interface BoxThemeCardProps {
  box: BoxTheme
  /** Override the destination link. Defaults to `/boxes/${box.id}`. */
  to?: string
}

export function BoxThemeCard({ box, to }: BoxThemeCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const ribbon = box.badge ? ribbonStyles[box.badge] : null
  const status = box.status ? statusStyles[box.status] : null

  return (
    <Link
      to={to ?? `/boxes/${box.id}`}
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        'group',
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.overflow('hidden'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 30),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('lg'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
        cm.duration(200),
      )}
    >
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.aspectRatio([4, 3]),
          cm.overflow('hidden'),
          cm.bgColor('primary-fixed', 20),
        )}
      >
        <img
          src={box.imageUrl}
          alt={box.imageAlt}
          className={cm.cn(
            cm.w('full'),
            cm.h('full'),
            cm.objectFit('cover'),
            cm.transition('transform'),
            cm.duration(500),
            cm.when({ group: 'hover' }).scale(105),
          )}
        />
        {status && (
          <span
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.position('absolute'),
              cm.offset('top', 3),
              cm.offset('left', 3),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.shadow('sm'),
              status.bg,
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>
              {box.status === 'subscribed'
                ? 'check_circle'
                : box.status === 'sold_out'
                  ? 'block'
                  : 'inventory_2'}
            </span>
            {t(`boxThemeCard.status.${box.status}`, {}, { defaultValue: status.label })}
          </span>
        )}
        {ribbon && (
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.position('absolute'),
              cm.offset('right', -10),
              cm.offset('top', 6),
              cm.rotate(45),
              cm.textSize({ px: 10 }),
              cm.letterSpacing('widest'),
              cm.textAlign('center'),
              cm.w(36),
              cm.sp('py', 1),
              cm.shadow('md'),
              ribbon.bg,
            )}
          >
            {t(`boxThemeCard.badge.${box.badge}`, {}, { defaultValue: ribbon.label })}
          </span>
        )}
      </div>
      <div className={cm.cn(cm.sp('p', 5), cm.flex({ direction: 'col', gap: 'sm' }))}>
        <div className={cm.cn(cm.flex({ justify: 'between', align: 'start', gap: 'sm' }))}>
          <div className={cm.cn(cm.flex({ direction: 'col' }), cm.minW(0))}>
            <h3
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
                cm.when({ group: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              {box.name}
            </h3>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.lineClamp(2),
              )}
            >
              {box.tagline}
            </p>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', align: 'end' }), cm.flexShrink(0))}>
            <span
              className={cm.cn(
                cm.textSize('xl'),
                cm.fontWeight('extrabold'),
                cm.textColor('primary'),
                cm.letterSpacing('tight'),
                cm.tabularNumbers,
              )}
            >
              {box.monthlyPriceLabel}
            </span>
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('boxThemeCard.perMonth', {}, { defaultValue: '/ month' })}
            </span>
          </div>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('mt', 2),
            cm.sp('pt', 3),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 30),
          )}
        >
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textColor('success'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>redeem</span>
            {t(
              'boxThemeCard.retailValue',
              { value: box.retailValueLabel },
              { defaultValue: 'Retail value {{value}}' },
            )}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'boxThemeCard.itemCount',
              { count: box.itemCount },
              { defaultValue: '{{count}} items' },
            )}
          </span>
        </div>
      </div>
    </Link>
  )
}

export default BoxThemeCard
