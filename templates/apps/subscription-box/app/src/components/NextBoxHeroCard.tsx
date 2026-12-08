import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

/**
 * Gradient hero card — the next subscription box headline. Massive
 * countdown number in 6xl-extrabold, frosted-glass status pill, decorative
 * blurred orbs, inline SVG ribbon arc.
 *
 * Translated from personal-finance/NetWorthCard.tsx (§1.1 Dashboard
 * Gradient Hero) — same gradient + frosted pill + blurred orb recipe,
 * brand-shifted to Crate's citrus orange palette and re-purposed for
 * countdown-to-next-shipment narrative.
 */
export interface NextBoxHeroCardProps {
  boxTitle: string
  boxTagline: string
  shipsInDays: number
  shipDate: string
  status: 'active' | 'paused' | 'processing'
  itemCount: number
}

export function NextBoxHeroCard({
  boxTitle,
  boxTagline,
  shipsInDays,
  shipDate,
  status,
  itemCount,
}: NextBoxHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const statusKey =
    status === 'active'
      ? 'nextBoxHeroCard.statusActive'
      : status === 'paused'
        ? 'nextBoxHeroCard.statusPaused'
        : 'nextBoxHeroCard.statusProcessing'
  const statusFallback =
    status === 'active' ? 'On the way' : status === 'paused' ? 'Paused' : 'Curating'
  const statusIcon =
    status === 'active' ? 'local_shipping' : status === 'paused' ? 'pause_circle' : 'inventory_2'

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
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.sp('mb', 2),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary-fixed', 80),
          )}
        >
          {t(
            'nextBoxHeroCard.eyebrow',
            { appName: APP_NAME },
            { defaultValue: 'Your next {{appName}}' },
          )}
        </h2>
        <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'md' }))}>
          <span
            className={cm.cn(
              cm.textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
            )}
          >
            {shipsInDays}
          </span>
          <span className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.opacity(90))}>
            {t(
              'nextBoxHeroCard.daysLabel',
              { count: shipsInDays },
              { defaultValue: shipsInDays === 1 ? 'day until ship' : 'days until ship' },
            )}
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
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
            )}
          >
            <span className={cm.cn(cm.textSize('sm'), cm.iconGlyphFont)}>{statusIcon}</span>
            {t(statusKey, {}, { defaultValue: statusFallback })}
          </span>
        </div>
        <div className={cm.cn(cm.sp('mt', 6), cm.flex({ direction: 'col', gap: 'xs' }))}>
          <p
            className={cm.cn(cm.textSize('2xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {boxTitle}
          </p>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-primary', 80),
              cm.maxW('md'),
            )}
          >
            {boxTagline}
          </p>
        </div>
      </div>
      <div
        className={cm.cn(
          cm.sp('mt', 8),
          cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'md' }),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }))}>
          <div className={cm.cn(cm.flex({ direction: 'col' }))}>
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-primary', 70),
              )}
            >
              {t('nextBoxHeroCard.shipsOnLabel', {}, { defaultValue: 'Ships on' })}
            </span>
            <span className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'))}>{shipDate}</span>
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col' }))}>
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-primary', 70),
              )}
            >
              {t('nextBoxHeroCard.itemsLabel', {}, { defaultValue: 'Curated items' })}
            </span>
            <span className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'))}>
              {t(
                'nextBoxHeroCard.itemCount',
                { count: itemCount },
                { defaultValue: '{{count}} pieces inside' },
              )}
            </span>
          </div>
        </div>
        <div className={cm.cn(cm.h(16), cm.w(40), cm.opacity(30))}>
          <svg
            className={cm.cn(cm.w('full'), cm.h('full'))}
            viewBox="0 0 200 60"
            preserveAspectRatio="none"
          >
            <path d="M0,50 Q40,10 80,30 T160,15 T200,25 L200,60 L0,60 Z" fill="white" />
            <path
              d="M0,50 Q40,10 80,30 T160,15 T200,25"
              fill="none"
              stroke="white"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
      {/* Decorative orbs */}
      <div
        className={cm.cn(
          cm.w(80),
          cm.h(80),
          cm.cornerRadius('full'),
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -20),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
        )}
      />
      <div
        className={cm.cn(
          cm.w(20),
          cm.h(20),
          cm.cornerRadius('full'),
          cm.position('absolute'),
          cm.offset('right', 10),
          cm.offset('top', 10),
          cm.bgColor('primary-fixed', 30),
          cm.blur('xl'),
        )}
      />
      <div
        className={cm.cn(
          cm.w(24),
          cm.h(24),
          cm.cornerRadius('full'),
          cm.position('absolute'),
          cm.offset('left', -8),
          cm.offset('top', '1/3'),
          cm.bgColor('surface', 10),
          cm.blur('2xl'),
        )}
      />
    </div>
  )
}

export default NextBoxHeroCard
