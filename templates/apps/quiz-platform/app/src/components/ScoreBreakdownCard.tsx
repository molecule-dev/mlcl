/**
 * Results signature card — gradient hero with circular accuracy ring,
 * 3-up stats divider (correct / accuracy / rank), streak pill. Used on
 * the post-quiz Results page.
 *
 * Translated from personal-finance/NetWorthCard.tsx (gradient hero +
 * extrabold numeric value + frosted-glass change pill + decorative orbs)
 * with the inline SVG sparkline swapped for a percentage ring.
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type ScoreBreakdownCardProps = {
  correct: number
  total: number
  rank: number
  totalPlayers: number
  pointsEarned: number
  streakBonusPct?: number
  quizTitle: string
}

export function ScoreBreakdownCard({
  correct,
  total,
  rank,
  totalPlayers,
  pointsEarned,
  streakBonusPct,
  quizTitle,
}: ScoreBreakdownCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const accuracy = total > 0 ? Math.round((correct / total) * 100) : 0
  const radius = 52
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (circumference * accuracy) / 100

  return (
    <section
      className={cm.cn(
        cm.position('relative'),
        cm.overflow('hidden'),
        cm.cornerRadius({ rem: 2 }),
        cm.gradientDirection('br'),
        cm.gradientFrom('primary'),
        cm.gradientVia('primary'),
        cm.gradientTo('tertiary'),
        cm.textColor('white'),
        cm.shadow('2xl'),
        cm.shadowColor('primary', 20),
        cm.sp('p', 10),
      )}
    >
      <span
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -20),
          cm.offset('bottom', -20),
          cm.w(72),
          cm.h(72),
          cm.cornerRadius('full'),
          cm.bgColor('amber-400', 30),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <span
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -16),
          cm.offset('top', -16),
          cm.w(60),
          cm.h(60),
          cm.cornerRadius('full'),
          cm.bgColor('surface', 15),
          cm.blur('3xl'),
        )}
        aria-hidden="true"
      />
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.zIndex(10),
          cm.flex({ direction: 'col', gap: 8 }),
          cm.when({ from: 'lg' }).flexDirection('row'),
          cm.when({ from: 'lg' }).alignItems('center'),
        )}
      >
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.flexShrink(0),
            cm.flex({ align: 'center', justify: 'center' }),
          )}
        >
          <svg width="160" height="160" viewBox="0 0 160 160" className={cm.cn(cm.rotate(-90))}>
            <circle
              cx="80"
              cy="80"
              r={radius}
              stroke="color-mix(in srgb, white 18%, transparent)"
              strokeWidth="14"
              fill="none"
            />
            <circle
              cx="80"
              cy="80"
              r={radius}
              stroke="var(--quiz-gold)"
              strokeWidth="14"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.tabularNumbers,
              )}
            >
              {accuracy}%
            </span>
            <span
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('black'),
                cm.opacity(80),
              )}
            >
              {t('scoreBreakdownCard.accuracyLabel', {}, { defaultValue: 'Accuracy' })}
            </span>
          </div>
        </div>
        <div className={cm.cn(cm.flex1)}>
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
              cm.sp('mb', 4),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
              celebration
            </span>
            {t('scoreBreakdownCard.eyebrow', {}, { defaultValue: 'Quiz Complete' })}
          </span>
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight('tight'),
              cm.sp('mb', 2),
            )}
          >
            {t(
              'scoreBreakdownCard.headline',
              { quizTitle },
              { defaultValue: 'Nice work on "{{quizTitle}}"!' },
            )}
          </h2>
          <p
            className={cm.cn(
              cm.textColor('white', 80),
              cm.textSize('sm'),
              cm.sp('mb', 6),
              cm.maxW('md'),
            )}
          >
            {t(
              'scoreBreakdownCard.subhead',
              {},
              {
                defaultValue:
                  'Your spark is showing. Review the breakdown below to keep climbing the leaderboard.',
              },
            )}
          </p>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(3),
              cm.gap(4),
              cm.divider('x'),
              cm.dividerColor('white', 20),
            )}
          >
            <div>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('black'),
                  cm.opacity(80),
                )}
              >
                {t('scoreBreakdownCard.correctLabel', {}, { defaultValue: 'Correct' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tighter'),
                  cm.tabularNumbers,
                )}
              >
                {correct}
                <span className={cm.cn(cm.textSize('base'), cm.opacity(70))}>/{total}</span>
              </p>
            </div>
            <div className={cm.cn(cm.sp('pl', 4))}>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('black'),
                  cm.opacity(80),
                )}
              >
                {t('scoreBreakdownCard.rankLabel', {}, { defaultValue: 'Rank' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tighter'),
                  cm.tabularNumbers,
                )}
              >
                #{rank}
                <span className={cm.cn(cm.textSize('base'), cm.opacity(70))}>/{totalPlayers}</span>
              </p>
            </div>
            <div className={cm.cn(cm.sp('pl', 4))}>
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('black'),
                  cm.opacity(80),
                )}
              >
                {t('scoreBreakdownCard.pointsLabel', {}, { defaultValue: 'Points' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tighter'),
                  cm.tabularNumbers,
                  cm.textColor('amber-300'),
                )}
              >
                +{pointsEarned.toLocaleString()}
              </p>
            </div>
          </div>
          {streakBonusPct !== undefined ? (
            <p
              className={cm.cn(
                cm.sp('mt', 4),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.cornerRadius('full'),
                cm.bgColor('amber-400', 20),
                cm.textColor('amber-100'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.borderWidth(),
                cm.borderColor('amber-300', undefined, 30),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
                bolt
              </span>
              {t(
                'scoreBreakdownCard.streakBonus',
                { pct: streakBonusPct },
                { defaultValue: 'Streak bonus +{{pct}}%' },
              )}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  )
}

export default ScoreBreakdownCard
