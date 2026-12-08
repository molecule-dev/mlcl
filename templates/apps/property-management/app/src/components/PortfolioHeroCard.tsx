import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Gradient navy hero card — total monthly rent in 6xl-extrabold
 * tracking-tighter, frosted-glass change pill, decorative blurred
 * orbs, inline SVG sparkline of last 12-month rent collection.
 *
 * Translated from personal-finance/NetWorthCard.tsx with Hearthstone
 * navy palette and a property-management lens (rent collected, not
 * net worth).
 */
export interface PortfolioHeroCardProps {
  /** Total rent collected this month, in cents. */
  totalCents: number
  /** Month-over-month delta in cents (positive = up). */
  changeCents: number
  /** 12-point monthly history (cents) for the inline sparkline. */
  history?: ReadonlyArray<number>
}

function fmtCurrency(cents: number): string {
  const sign = cents < 0 ? '-' : ''
  const abs = Math.abs(cents)
  return `${sign}$${(abs / 100).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

function buildSparklinePath(history: ReadonlyArray<number>): { area: string; line: string } {
  if (!history.length) return { area: '', line: '' }
  const max = Math.max(...history)
  const min = Math.min(...history)
  const range = max - min || 1
  const w = 400
  const h = 100
  const stepX = w / Math.max(history.length - 1, 1)
  const points = history.map((v, i) => {
    const x = i * stepX
    const y = h - ((v - min) / range) * (h - 12) - 6
    return `${x.toFixed(1)},${y.toFixed(1)}`
  })
  const line = `M${points.join(' L')}`
  const area = `${line} L${w},${h} L0,${h} Z`
  return { area, line }
}

export function PortfolioHeroCard({ totalCents, changeCents, history }: PortfolioHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isUp = changeCents >= 0
  const { area, line } = buildSparklinePath(
    history && history.length ? history : [82, 84, 81, 86, 88, 87, 90, 89, 92, 95, 93, 97],
  )

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 10),
        cm.minH({ px: 320 }),
        cm.when({ from: 'lg' }).columnSpan(8),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-container'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('on-primary'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
      data-mol-id="portfolio-hero-card"
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.sp('mb', 2),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-primary', 70),
          )}
        >
          {t('portfolioHeroCard.title', {}, { defaultValue: 'Total Rent Collected · This Month' })}
        </h2>
        <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'md', wrap: 'wrap' }))}>
          <span
            className={cm.cn(
              cm.textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
              cm.tabularNumbers,
            )}
          >
            {fmtCurrency(totalCents)}
          </span>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
            )}
          >
            <span
              className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
              aria-hidden="true"
            >
              {isUp ? 'trending_up' : 'trending_down'}
            </span>
            {t(
              'portfolioHeroCard.change',
              { sign: isUp ? '+' : '', amount: fmtCurrency(changeCents) },
              { defaultValue: '{{sign}}{{amount}} vs last month' },
            )}
          </span>
        </div>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 4),
            cm.textColor('on-primary', 70),
            cm.maxW('md'),
          )}
        >
          {t(
            'portfolioHeroCard.subtitle',
            {},
            { defaultValue: 'Rent roll across every building, every unit. Updated continuously.' },
          )}
        </p>
      </div>
      <div
        className={cm.cn(
          cm.sp('mt', 8),
          cm.h(24),
          cm.w('full'),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <svg
          className={cm.cn(cm.w('full'), cm.h('full'))}
          viewBox="0 0 400 100"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d={area} fill="white" opacity="0.3" />
          <path d={line} fill="none" stroke="white" strokeWidth="3" />
        </svg>
      </div>
      {/* Decorative orbs */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -20),
          cm.w(80),
          cm.h(80),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 10),
          cm.offset('top', 10),
          cm.w(20),
          cm.h(20),
          cm.cornerRadius('full'),
          cm.bgColor('secondary', 30),
          cm.blur('2xl'),
        )}
        aria-hidden="true"
      />
    </div>
  )
}

export default PortfolioHeroCard
