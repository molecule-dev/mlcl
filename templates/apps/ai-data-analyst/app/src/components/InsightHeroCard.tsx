/**
 * Gradient hero card — month-to-date "Insights surfaced" headline with
 * 6xl-extrabold value, frosted-glass change pill, decorative blurred orbs,
 * and an inline SVG area-chart of the recent sparkline.
 *
 * Translated from personal-finance's NetWorthCard.tsx — same gradient + orb
 * vocabulary, retuned to the data-analyst brand (insights instead of net
 * worth, sparkle icon instead of trending_up, indigo→cyan hint via the
 * primary→primary-container gradient already pinned in theme.css).
 */
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

export interface InsightHeroCardProps {
  /** Month-to-date metric — e.g. insights surfaced count, queries run, etc. */
  value: string
  /** Caption above the hero number. */
  label: string
  /** Percent change shown in the frosted pill. */
  deltaPct: number
  /** 8-point sparkline series for the inline area chart. */
  sparkline: number[]
  /** Optional CTA button text (e.g. "Ask Clarion"). When set, renders a CTA link. */
  ctaLabel?: string
  /** CTA destination route. */
  ctaTo?: string
}

export function InsightHeroCard({
  value,
  label,
  deltaPct,
  sparkline,
  ctaLabel,
  ctaTo,
}: InsightHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const max = Math.max(...sparkline, 1)
  const min = Math.min(...sparkline, 0)
  const range = Math.max(1, max - min)
  const points = sparkline
    .map((p, i, arr) => {
      const x = (i / Math.max(1, arr.length - 1)) * 400
      const y = 90 - ((p - min) / range) * 70
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
  const areaPath = `M0,100 L${points.split(' ').join(' L')} L400,100 Z`
  const positive = deltaPct >= 0

  return (
    <section
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 10),
        cm.minH({ px: 320 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-container'),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('on-primary'),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.shadow({ x: 0, y: 24, blur: 48, color: { rgb: [53, 37, 205], alpha: 0.18 } }),
      )}
    >
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.flex({ direction: 'col', gap: 3 }),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
          <span
            className={cm.cn(
              'material-symbols-outlined',
              cm.textSize('base'),
              cm.textColor('on-primary', 80),
            )}
            aria-hidden="true"
          >
            auto_awesome
          </span>
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('xs'),
              cm.fontFamily('headline'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.18 }),
              cm.textColor('on-primary', 80),
            )}
          >
            {label}
          </h2>
        </div>
        <div className={cm.cn(cm.flex({ align: 'baseline', gap: 4 }), cm.flexWrap('wrap'))}>
          <span
            className={cm.cn(
              cm.textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
              cm.tabularNumbers,
              cm.lineHeight('none'),
            )}
          >
            {value}
          </span>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 1 }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
              cm.tabularNumbers,
            )}
          >
            <span
              className={cm.cn('material-symbols-outlined', cm.textSize('sm'))}
              aria-hidden="true"
            >
              {positive ? 'trending_up' : 'trending_down'}
            </span>
            {positive ? '+' : ''}
            {deltaPct.toFixed(1)}%
          </span>
        </div>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-primary', 70),
            cm.maxW('md'),
            cm.lineHeight('relaxed'),
          )}
        >
          {t(
            'insightHeroCard.subtitle',
            { appName: APP_NAME },
            {
              defaultValue:
                'Trends, anomalies, and correlations {{appName}} has surfaced from your datasets this month.',
            },
          )}
        </p>
        {ctaLabel && ctaTo ? (
          <Link
            to={ctaTo}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              cm.roundedFull,
              cm.sp('mt', 2),
              cm.alignSelf('start'),
              cm.bgColor('surface'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).bgColor('surface', 90),
              cm.transition('colors'),
              cm.shadow('sm'),
            )}
          >
            <span
              className={cm.cn('material-symbols-outlined', cm.textSize('base'))}
              aria-hidden="true"
            >
              auto_awesome
            </span>
            {ctaLabel}
          </Link>
        ) : null}
      </div>

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('mt', 6),
          cm.h(24),
          cm.w('full'),
        )}
      >
        <svg
          viewBox="0 0 400 100"
          preserveAspectRatio="none"
          className={cm.cn(cm.w('full'), cm.h('full'), cm.opacity(90))}
          aria-hidden="true"
        >
          <path d={areaPath} fill="white" opacity="0.18" />
          <polyline
            points={points}
            fill="none"
            stroke="white"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <span
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('bottom', -24),
          cm.w(80),
          cm.h(80),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
        )}
      />
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 12),
          cm.offset('top', 12),
          cm.w(24),
          cm.h(24),
          cm.cornerRadius('full'),
          cm.bgColor('secondary-container', 30),
          cm.blur('2xl'),
        )}
      />
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -16),
          cm.offset('top', '1/3'),
          cm.w(48),
          cm.h(48),
          cm.cornerRadius('full'),
          cm.bgColor('secondary', 20),
          cm.blur('3xl'),
        )}
      />
    </section>
  )
}

export default InsightHeroCard
