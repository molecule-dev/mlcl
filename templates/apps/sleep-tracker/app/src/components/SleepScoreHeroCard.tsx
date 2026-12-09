import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Gradient hero card — last night's sleep score in 6xl-extrabold tabular,
 * frosted-glass duration pill, decorative blurred indigo/violet orbs, and
 * a 14-night recovery sparkline rendered as inline SVG.
 *
 * Translated from habit-tracker/StreakHeroCard.tsx (which itself derives
 * from personal-finance/NetWorthCard.tsx). Replaces the streak number with
 * a 0-100 sleep score; the active-streak pill becomes the night's hr/min
 * duration; sparkline charts the past two weeks of nightly scores.
 */

export type SleepQuality = 'excellent' | 'good' | 'fair' | 'poor'

const QUALITY_META: Record<SleepQuality, { icon: string; label: string }> = {
  excellent: { icon: 'auto_awesome', label: 'Excellent' },
  good: { icon: 'mood', label: 'Good' },
  fair: { icon: 'sentiment_neutral', label: 'Fair' },
  poor: { icon: 'sentiment_dissatisfied', label: 'Poor' },
}

interface SleepScoreHeroCardProps {
  score: number
  quality: SleepQuality
  durationMinutes: number
  bedtime: string
  wakeTime: string
  insight: string
  trend?: { date: string; score: number }[]
}

function formatDuration(minutes: number): { hours: number; mins: number } {
  return { hours: Math.floor(minutes / 60), mins: minutes % 60 }
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  } catch (_error) {
    // invalid date string — return raw value as fallback
    return iso
  }
}

export function SleepScoreHeroCard({
  score,
  quality,
  durationMinutes,
  bedtime,
  wakeTime,
  insight,
  trend = [],
}: SleepScoreHeroCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const meta = QUALITY_META[quality]
  const { hours, mins } = formatDuration(durationMinutes)

  const points =
    trend.length > 0
      ? trend
      : [
          { date: 'M1', score: 62 },
          { date: 'T1', score: 71 },
          { date: 'W1', score: 68 },
          { date: 'T2', score: 74 },
          { date: 'F1', score: 79 },
          { date: 'S1', score: 71 },
          { date: 'S2', score: 83 },
          { date: 'M2', score: 78 },
          { date: 'T3', score: 80 },
          { date: 'W2', score: 85 },
          { date: 'T4', score: 79 },
          { date: 'F2', score: 87 },
          { date: 'S3', score: 84 },
          { date: 'S4', score: 91 },
        ]
  const w = 480
  const h = 110
  const stepX = points.length > 1 ? w / (points.length - 1) : w
  const linePath = points
    .map((p, i) => {
      const x = i * stepX
      const y = h - (p.score / 100) * h * 0.85 - 10
      return `${i === 0 ? 'M' : 'L'}${x},${y}`
    })
    .join(' ')
  const areaPath = `${linePath} L${w},${h} L0,${h} Z`

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 10),
        cm.minH({ px: 340 }),
        cm.cornerRadius({ rem: 2 }),
        cm.textColor('white'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
      style={{
        background:
          'linear-gradient(135deg, var(--color-hero-gradient-start) 0%, var(--color-primary) 45%, #6c5ce7 100%)',
      }}
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.sp('mb', 2),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('white', 75),
          )}
        >
          {t('sleepScoreHeroCard.title', {}, { defaultValue: 'Last night' })}
        </h2>
        <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'md' }), cm.flexWrap('wrap'))}>
          <span
            className={cm.cn(
              cm.textSize('6xl'),
              cm.when({ from: 'md' }).textSize('7xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tighter'),
            )}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {score}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('semibold'),
              cm.textColor('white', 85),
            )}
          >
            {t('sleepScoreHeroCard.outOf', {}, { defaultValue: '/ 100' })}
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
              cm.letterSpacing('widest'),
            )}
          >
            <span
              className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
              aria-hidden="true"
            >
              {meta.icon}
            </span>
            {t(`sleepScoreHeroCard.quality.${quality}`, {}, { defaultValue: meta.label })}
          </span>
        </div>
        <p
          className={cm.cn(
            cm.textSize('lg'),
            cm.sp('mt', 4),
            cm.textColor('white', 90),
            cm.maxW('md'),
          )}
        >
          {insight}
        </p>
      </div>

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.sp('mt', 6),
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          cm.flexWrap('wrap'),
        )}
      >
        <div className={cm.cn(cm.h(20), cm.flex1, cm.opacity(90), cm.minW({ px: 200 }))}>
          <svg
            className={cm.cn(cm.w('full'), cm.h('full'))}
            viewBox={`0 0 ${w} ${h}`}
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="sleepHeroAreaGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="white" stopOpacity="0.4" />
                <stop offset="100%" stopColor="white" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d={areaPath} fill="url(#sleepHeroAreaGradient)" />
            <path
              d={linePath}
              fill="none"
              stroke="white"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
              cm.whiteSpace('nowrap'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            <span
              className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
              aria-hidden="true"
            >
              bedtime
            </span>
            {t(
              'sleepScoreHeroCard.duration',
              { hours, mins },
              { defaultValue: '{{hours}}h {{mins}}m' },
            )}
          </span>
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.whiteSpace('nowrap'),
              cm.textColor('white', 80),
            )}
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              nights_stay
            </span>
            {formatTime(bedtime)} — {formatTime(wakeTime)}
          </span>
        </div>
      </div>

      {/* Decorative blurred orbs in indigo/violet */}
      <div
        className={cm.cn(
          cm.w(80),
          cm.h(80),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -20),
          cm.bgColor('surface', 15),
          cm.blur('3xl'),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -20),
          cm.offset('top', '1/4'),
          cm.w(56),
          cm.h(56),
          cm.cornerRadius('full'),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
        style={{ background: 'rgba(167, 139, 250, 0.45)' }}
      />
      <div
        className={cm.cn(
          cm.w(20),
          cm.h(20),
          cm.roundedFull,
          cm.position('absolute'),
          cm.offset('right', 12),
          cm.offset('top', 10),
          cm.bgColor('surface', 30),
          cm.blur('xl'),
        )}
      />
      {/* Tiny stars */}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', 8),
          cm.offset('left', 12),
          cm.w(1),
          cm.h(1),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 80),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', 20),
          cm.offset('left', 32),
          cm.w(1),
          cm.h(1),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 60),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('top', 14),
          cm.offset('right', 32),
          cm.w(1),
          cm.h(1),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 70),
        )}
      />
    </div>
  )
}
