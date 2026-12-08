import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Gradient hero card for the Sorthaus dashboard — large 6xl orders-shipped
 * number, frosted-glass status pill, decorative blurred orbs, and an inline
 * SVG sparkline showing the last 12 shifts of throughput.
 *
 * Translated from inventory-management/InventoryHeroCard.tsx, retuned to
 * the warehouse-fulfillment domain (orders shipped today, on-time rate,
 * teal→navy gradient that matches the dark sidebar from DESIGN.md).
 */

interface FulfillmentHeroCardProps {
  ordersShipped: number
  unitsShipped: number
  onTimePercent: number
  trend: number[]
  periodLabel?: string
}

export function FulfillmentHeroCard({
  ordersShipped,
  unitsShipped,
  onTimePercent,
  trend,
  periodLabel,
}: FulfillmentHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const numberFmt = new Intl.NumberFormat('en-US')
  const onTrack = onTimePercent >= 95

  const max = Math.max(...trend, 1)
  const min = Math.min(...trend, 0)
  const span = Math.max(max - min, 1)
  const points = trend
    .map((v, i) => {
      const x = (i / Math.max(trend.length - 1, 1)) * 100
      const y = 100 - ((v - min) / span) * 100
      return `${x.toFixed(2)},${y.toFixed(2)}`
    })
    .join(' ')

  return (
    <section
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.shadow('xl'),
        cm.shadowColor('primary', 20),
        cm.sp('p', 8),
      )}
      style={{
        backgroundImage:
          'linear-gradient(135deg, var(--color-primary) 0%, var(--color-primary-dark) 55%, var(--color-sidebar) 100%)',
      }}
    >
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.pointerEvents('none'),
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('top', -24),
          cm.h(72),
          cm.w(72),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
        )}
      />
      <div
        aria-hidden="true"
        className={cm.cn(
          cm.pointerEvents('none'),
          cm.position('absolute'),
          cm.offset('bottom', -24),
          cm.offset('left', -16),
          cm.h(64),
          cm.w(64),
          cm.cornerRadius('full'),
          cm.bgColor('secondary', 30),
          cm.blur('3xl'),
        )}
      />

      <div
        className={cm.cn(
          cm.flex({ align: 'start', justify: 'between', gap: 'md' }),
          cm.position('relative'),
        )}
      >
        <div className={cm.stack(2)}>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.22 }),
              cm.textColor('white', 70),
            )}
          >
            {t('fulfillmentHeroCard.eyebrow', {}, { defaultValue: 'Shifts in motion' })}
          </p>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 70))}>
            {t(
              'fulfillmentHeroCard.subtitle',
              { units: numberFmt.format(unitsShipped) },
              { defaultValue: '{{units}} units packed and out the dock' },
            )}
          </p>
        </div>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 20),
            cm.sp('px', 4),
            cm.sp('py', 1.5),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.letterSpacing('wide'),
            cm.backdropBlur('md'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
            data-icon={onTrack ? 'check_circle' : 'pending'}
          >
            {onTrack ? 'check_circle' : 'pending'}
          </span>
          {t(
            'fulfillmentHeroCard.onTime',
            { rate: onTimePercent.toFixed(1) },
            { defaultValue: '{{rate}}% on time' },
          )}
        </span>
      </div>

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.sp('mt', 8),
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'md' }).gridColumns(2),
          cm.alignItems('end'),
          cm.gap(6),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
              cm.tabularNumbers,
            )}
          >
            {numberFmt.format(ordersShipped)}
          </p>
          <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('white', 70))}>
            {periodLabel
              ? t(
                  'fulfillmentHeroCard.ordersShippedWithPeriod',
                  { period: periodLabel },
                  { defaultValue: 'orders shipped · {{period}}' },
                )
              : t(
                  'fulfillmentHeroCard.ordersShipped',
                  {},
                  { defaultValue: 'orders shipped today' },
                )}
          </p>
        </div>

        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className={cm.cn(cm.h(24), cm.w('full'), cm.textColor('white'))}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="sorthaus-hero-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="white" stopOpacity="0.45" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon
            points={`0,100 ${points} 100,100`}
            fill="url(#sorthaus-hero-fill)"
            stroke="none"
          />
          <polyline
            points={points}
            fill="none"
            stroke="white"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </section>
  )
}

export default FulfillmentHeroCard
