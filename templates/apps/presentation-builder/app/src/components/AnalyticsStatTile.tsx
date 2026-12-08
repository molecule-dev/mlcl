import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * KPI stat tile — uppercase 10px tracking-widest label, 4xl extrabold
 * value, change pill (with up/down/flat arrow), and a thin sparkline. The
 * left-border accent is the cursor-palette color tied to the metric.
 *
 * Translated from personal-finance's NetWorthCard chrome (large numeric
 * values + change pill) + crm's StatsRow border-l-4 accent + sparkline
 * recipe from catalog §2.3 KPI/category. Sparklines use 30%-opacity area
 * fills and a contrast stroke matching the accent.
 */
export interface AnalyticsStatTileProps {
  label: string
  value: string
  /** Optional eyebrow placed above the label (e.g. "LAST 30 DAYS"). */
  eyebrow?: string
  /** Change percentage; positive numbers render up arrow + tertiary, negative down + error, 0 flat + neutral. */
  changePct?: number
  changeLabel?: string
  /** Sparkline data (0-1 normalized values, max ~24 points). */
  sparkline?: number[]
  accentColor: string
  /** Material Symbols icon name shown as a circular badge. */
  iconName?: string
}

function buildSparkPath(values: number[], width: number, height: number, padY: number): string {
  if (values.length < 2) return ''
  const stepX = width / (values.length - 1)
  const usableH = height - padY * 2
  return values
    .map((v, i) => {
      const x = i * stepX
      const y = height - padY - v * usableH
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(' ')
}

function buildSparkAreaPath(values: number[], width: number, height: number, padY: number): string {
  const line = buildSparkPath(values, width, height, padY)
  if (!line) return ''
  return `${line} L ${width.toFixed(1)} ${height.toFixed(1)} L 0 ${height.toFixed(1)} Z`
}

export function AnalyticsStatTile({
  label,
  value,
  eyebrow,
  changePct,
  changeLabel,
  sparkline,
  accentColor,
  iconName,
}: AnalyticsStatTileProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const arrow =
    changePct == null
      ? null
      : changePct > 0
        ? 'arrow_upward'
        : changePct < 0
          ? 'arrow_downward'
          : 'remove'
  const changeTone =
    changePct == null
      ? cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant'))
      : changePct > 0
        ? cm.cn(cm.bgColor('tertiary', 15), cm.textColor('tertiary'))
        : changePct < 0
          ? cm.cn(cm.bgColor('error-container', 40), cm.textColor('on-error-container'))
          : cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant'))

  const sparkW = 200
  const sparkH = 56

  return (
    <article
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.sp('p', 6),
        cm.stack(3),
        cm.accentCard({ tone: 'custom' }),
        'group',
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('all'),
      )}
      style={{ ['--mol-accent' as string]: accentColor }}
    >
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 'sm' }))}>
        <div className={cm.stack(1)}>
          {eyebrow && (
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant', 70),
              )}
            >
              {eyebrow}
            </span>
          )}
          <span className={cm.accentCardLabel({ tone: 'custom' })}>{label}</span>
        </div>
        {iconName && (
          <span
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(9),
              cm.h(9),
              cm.roundedFull,
              cm.textColor('white'),
              cm.shadow('md'),
            )}
            style={{ backgroundColor: accentColor }}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              {iconName}
            </span>
          </span>
        )}
      </div>
      <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'sm' }), cm.flexWrap('wrap'))}>
        <span
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.textColor('on-surface'),
            cm.tabularNumbers,
          )}
        >
          {value}
        </span>
        {arrow && (
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 2),
              cm.sp('py', 1),
              cm.roundedFull,
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              changeTone,
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>{arrow}</span>
            {changePct != null
              ? t(
                  'analyticsStatTile.changePct',
                  { value: `${Math.abs(changePct).toFixed(1)}%` },
                  { defaultValue: '{{value}}' },
                )
              : null}
            {changeLabel && (
              <span
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.fontWeight('bold'),
                  cm.textTransform('normal'),
                  cm.letterSpacing('normal'),
                )}
              >
                {changeLabel}
              </span>
            )}
          </span>
        )}
      </div>
      {sparkline && sparkline.length >= 2 && (
        <svg viewBox={`0 0 ${sparkW} ${sparkH}`} className={cm.cn(cm.w('full'), cm.h(14))}>
          <path
            d={buildSparkAreaPath(sparkline, sparkW, sparkH, 4)}
            fill={accentColor}
            fillOpacity="0.18"
          />
          <path
            d={buildSparkPath(sparkline, sparkW, sparkH, 4)}
            stroke={accentColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </svg>
      )}
    </article>
  )
}

export default AnalyticsStatTile
