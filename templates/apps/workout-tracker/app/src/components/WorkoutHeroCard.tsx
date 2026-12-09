import { getClassMap } from '@molecule/app-ui'

interface WorkoutHeroCardProps {
  /** Total volume (kg or lbs) for the headline number. */
  totalVolume: number
  /** Display unit ("kg" or "lbs"). */
  unit?: string
  /** Sub-eyebrow above the number ("This Week", "Last 30 Days", …). */
  eyebrow: string
  /** Tonal change pill — e.g. "+12.4% vs last week". */
  change?: {
    value: string
    direction: 'up' | 'down' | 'flat'
  }
  /** Sparkline points (volume per session over the lookback window). */
  trend: number[]
  /** Optional secondary stat: total sets logged this period. */
  setsLogged?: number
  /** Optional secondary stat: number of workouts logged this period. */
  workouts?: number
}

/**
 * Brand hero — gradient orange card with the headline volume number rendered
 * in 6xl extrabold tabular-num, a frosted-glass change pill, two decorative
 * blurred orbs, and an inline SVG sparkline that adapts to the data.
 *
 * Translated from banking-dashboard's BalanceHeroCard.tsx (volume gradient
 * + frosted pill + sparkline) — adapted to the Forja palette and to the
 * workout-volume domain.
 */
export function WorkoutHeroCard({
  totalVolume,
  unit = 'kg',
  eyebrow,
  change,
  trend,
  setsLogged,
  workouts,
}: WorkoutHeroCardProps) {
  const cm = getClassMap()

  const directionIcon =
    change?.direction === 'down'
      ? 'trending_down'
      : change?.direction === 'flat'
        ? 'trending_flat'
        : 'trending_up'

  const sparklinePath = useSparklinePath(trend)
  const sparklineFill = useSparklineFill(trend)

  return (
    <section
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 8),
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientTo('primary-dark'),
        cm.textColor('on-primary'),
        cm.shadow('lg'),
      )}
      style={{ borderRadius: '2rem' }}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('top', -20),
          cm.w(64),
          cm.h(64),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 10),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -16),
          cm.offset('bottom', -24),
          cm.w(72),
          cm.h(72),
          cm.cornerRadius('full'),
          cm.bgColor('accent', 30),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        aria-hidden="true"
      />

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.flex({ direction: 'col', gap: 'sm' }),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.textColor('on-primary', 70),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.28 }),
          )}
        >
          {eyebrow}
        </span>
        <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'sm' }), cm.flexWrap('wrap'))}>
          <span
            className={cm.cn(
              cm.textSize('6xl'),
              cm.when({ from: 'md' }).textSize('7xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
              cm.tabularNumbers,
              cm.lineHeight('none'),
            )}
          >
            {totalVolume.toLocaleString()}
          </span>
          <span
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('semibold'),
              cm.textColor('on-primary', 80),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {unit}
          </span>
        </div>
        {change ? (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.display('inline-flex'),
              cm.w('fit'),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
              cm.textColor('on-primary'),
            )}
          >
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
              {directionIcon}
            </span>
            <span className={cm.tabularNumbers}>{change.value}</span>
          </div>
        ) : null}
      </div>

      <svg
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.w('full'),
          cm.h(24),
          cm.sp('mt', 6),
        )}
        viewBox="0 0 100 32"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d={sparklineFill}
          fill="color-mix(in srgb, var(--color-on-primary) 18%, transparent)"
        />
        <path
          d={sparklinePath}
          fill="none"
          stroke="color-mix(in srgb, var(--color-on-primary) 92%, transparent)"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {setsLogged !== undefined || workouts !== undefined ? (
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('grid'),
            cm.gridColumns(2),
            cm.gap(4),
            cm.sp('mt', 4),
          )}
        >
          {workouts !== undefined ? (
            <div>
              <div
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-primary', 70),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.18 }),
                )}
              >
                Workouts
              </div>
              <div
                className={cm.cn(cm.textSize('2xl'), cm.fontWeight('extrabold'), cm.tabularNumbers)}
              >
                {workouts}
              </div>
            </div>
          ) : null}
          {setsLogged !== undefined ? (
            <div>
              <div
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-primary', 70),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.18 }),
                )}
              >
                Sets logged
              </div>
              <div
                className={cm.cn(cm.textSize('2xl'), cm.fontWeight('extrabold'), cm.tabularNumbers)}
              >
                {setsLogged.toLocaleString()}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}

function useSparklinePath(points: number[]): string {
  if (points.length < 2) return ''
  const max = Math.max(...points)
  const min = Math.min(...points)
  const range = max - min || 1
  const step = 100 / (points.length - 1)
  return points
    .map((v, i) => {
      const x = i * step
      const y = 32 - ((v - min) / range) * 28 - 2
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`
    })
    .join(' ')
}

function useSparklineFill(points: number[]): string {
  const path = useSparklinePath(points)
  if (!path) return ''
  return `${path} L 100 32 L 0 32 Z`
}
