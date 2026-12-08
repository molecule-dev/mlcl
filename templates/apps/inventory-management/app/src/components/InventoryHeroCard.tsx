import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Gradient hero card for the operations dashboard — large 6xl total-on-hand
 * value, frosted-glass period pill, decorative blurred orbs, and an inline
 * SVG sparkline showing the last 12 weeks of stock movement.
 *
 * Translated from personal-finance/NetWorthCard.tsx — same hero-card grammar
 * (gradient `from-primary to-secondary`, `rounded-[2rem]`, decorative orbs,
 * frosted change pill, area-fill sparkline) retuned to the inventory domain.
 */

interface InventoryHeroCardProps {
  totalUnits: number
  uniqueSkus: number
  changePercent: number
  trend: number[]
  periodLabel?: string
}

export function InventoryHeroCard({
  totalUnits,
  uniqueSkus,
  changePercent,
  trend,
  periodLabel,
}: InventoryHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const numberFmt = new Intl.NumberFormat('en-US')
  const positive = changePercent >= 0
  const changeLabel = `${positive ? '+' : ''}${changePercent.toFixed(1)}%`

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
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-dark'),
      )}
      style={{
        backgroundImage:
          'linear-gradient(135deg, var(--color-primary) 0%, var(--color-hero-gradient-mid) 55%, var(--color-sidebar) 100%)',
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
          cm.flexWrap('wrap'),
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
            {t('inventoryHeroCard.eyebrow', {}, { defaultValue: 'Total on hand' })}
          </p>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 70))}>
            {t(
              'inventoryHeroCard.subtitle',
              { count: numberFmt.format(uniqueSkus) },
              { defaultValue: 'Across {{count}} active SKUs' },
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
            data-icon={positive ? 'trending_up' : 'trending_down'}
          >
            {positive ? 'trending_up' : 'trending_down'}
          </span>
          {periodLabel
            ? t(
                'inventoryHeroCard.changeWithPeriod',
                { change: changeLabel, period: periodLabel },
                { defaultValue: '{{change}} · {{period}}' },
              )
            : changeLabel}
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
            {numberFmt.format(totalUnits)}
          </p>
          <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('white', 70))}>
            {t('inventoryHeroCard.units', {}, { defaultValue: 'units across all warehouses' })}
          </p>
        </div>

        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className={cm.cn(cm.h(24), cm.w('full'), cm.textColor('white'))}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="inv-hero-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="white" stopOpacity="0.45" />
              <stop offset="100%" stopColor="white" stopOpacity="0" />
            </linearGradient>
          </defs>
          <polygon points={`0,100 ${points} 100,100`} fill="url(#inv-hero-fill)" stroke="none" />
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

export default InventoryHeroCard
