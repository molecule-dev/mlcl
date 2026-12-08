import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Property card — gradient placeholder image, occupancy progress
 * track, monthly revenue with tabular-nums. Used on the Properties
 * list page.
 *
 * Translated from property-listing/SearchPropertyCard.tsx with a
 * landlord-portfolio lens (units occupied, monthly revenue) instead
 * of a buyer-search lens (price, beds, baths).
 */
export interface PropertySummary {
  id: string
  name: string
  address: string
  unit_count: number
  occupied_units: number
  monthly_revenue_cents: number
  photo_url?: string | null
  status?: 'active' | 'archived' | 'onboarding'
}

function fmtCurrency(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(cents)
  return `${sign}$${(abs / 100).toLocaleString('en-US', { maximumFractionDigits: 0 })}`
}

const STATUS_PILL: Record<
  NonNullable<PropertySummary['status']>,
  { label: string; classes: string }
> = {
  active: {
    label: 'Active',
    get classes() {
      return getClassMap().cn(
        getClassMap().bgColor('success-light'),
        getClassMap().textColor('success'),
      )
    },
  },
  archived: {
    label: 'Archived',
    get classes() {
      return getClassMap().cn(
        getClassMap().bgColor('surface-secondary'),
        getClassMap().textColor('foreground'),
      )
    },
  },
  onboarding: {
    label: 'Onboarding',
    get classes() {
      return getClassMap().cn(
        getClassMap().bgColor('warning-light'),
        getClassMap().textColor('warning'),
      )
    },
  },
}

export function PropertyListCard({ property }: { property: PropertySummary }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const status = property.status ?? 'active'
  const pill = STATUS_PILL[status]
  const occupancyPct =
    property.unit_count > 0 ? Math.round((property.occupied_units / property.unit_count) * 100) : 0

  return (
    <Link
      to={`/properties/${property.id}`}
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('lg'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
        cm.overflow('hidden'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
      )}
      data-mol-id="property-list-card"
    >
      <div
        className={cm.cn(
          cm.aspectRatio([16, 9]),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary', 80),
          cm.gradientTo('primary-container'),
        )}
      >
        {property.photo_url ? (
          <img
            src={property.photo_url}
            alt=""
            loading="lazy"
            className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
          />
        ) : (
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'center' }), cm.h('full'))}>
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('on-primary', 60))}
              style={{ fontSize: '64px' }}
              aria-hidden="true"
            >
              apartment
            </span>
          </div>
        )}
        <span
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('top', 3),
            cm.offset('right', 3),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.shadow('sm'),
            pill.classes,
          )}
        >
          {t(`propertyListCard.status.${status}`, {}, { defaultValue: pill.label })}
        </span>
      </div>

      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.sp('p', 5))}>
        <div>
          <h3
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.textColor('on-surface'),
              cm.lineClamp(1),
            )}
          >
            {property.name}
          </h3>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.lineClamp(1),
            )}
          >
            {property.address}
          </p>
        </div>

        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.sp('mt', 1))}>
          <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('propertyListCard.occupancy', {}, { defaultValue: 'Occupancy' })}
            </span>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.tabularNumbers,
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'propertyListCard.occupancyValue',
                {
                  occupied: property.occupied_units,
                  total: property.unit_count,
                  pct: occupancyPct,
                },
                { defaultValue: '{{occupied}}/{{total}} · {{pct}}%' },
              )}
            </span>
          </div>
          <div
            className={cm.cn(
              cm.h(2),
              cm.roundedFull,
              cm.bgColor('surface-container'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(
                cm.h('full'),
                cm.roundedFull,
                cm.gradientDirection('r'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
              )}
              style={{ width: `${occupancyPct}%` }}
            />
          </div>
        </div>

        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('mt', 3),
            cm.sp('pt', 3),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('propertyListCard.monthlyRevenue', {}, { defaultValue: 'Monthly revenue' })}
          </span>
          <span
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.tabularNumbers,
              cm.textColor('on-surface'),
            )}
          >
            {fmtCurrency(property.monthly_revenue_cents)}
          </span>
        </div>
      </div>
    </Link>
  )
}

export default PropertyListCard
