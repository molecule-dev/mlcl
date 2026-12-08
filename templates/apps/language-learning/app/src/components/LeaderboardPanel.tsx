import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface LeaderboardEntry {
  id: string
  rank: number
  name: string
  avatar: string
  xp: number
  isCurrentUser?: boolean
  /** Optional small flag emoji or short tag rendered next to the name. */
  flag?: string
}

interface LeaderboardPanelProps {
  entries: LeaderboardEntry[]
  /** Eyebrow above the panel title (e.g. "This week"). */
  period?: string
}

const RANK_COLOR: Record<number, string> = {
  get 1() {
    return getClassMap().cn(
      getClassMap().gradientDirection('br'),
      getClassMap().gradientFrom('yellow-400'),
      getClassMap().gradientTo('amber-500'),
      getClassMap().textColor('white'),
      getClassMap().shadow('md'),
      getClassMap().shadowColor('amber-400', 40),
    )
  },
  get 2() {
    return getClassMap().cn(
      getClassMap().gradientDirection('br'),
      getClassMap().gradientFrom('slate-300'),
      getClassMap().gradientTo('slate-400'),
      getClassMap().textColor('white'),
      getClassMap().shadow('md'),
      getClassMap().shadowColor('slate-300', 40),
    )
  },
  get 3() {
    return getClassMap().cn(
      getClassMap().gradientDirection('br'),
      getClassMap().gradientFrom('orange-400'),
      getClassMap().gradientTo('amber-700'),
      getClassMap().textColor('white'),
      getClassMap().shadow('md'),
      getClassMap().shadowColor('amber-700', 30),
    )
  },
}

/**
 * Friends leaderboard list — top 5 with podium-tinted rank chips for 1-3,
 * highlighted current-user row (border-l accent + primary tint), tabular
 * XP values right-aligned.
 *
 * Translated from lms's LeaderboardCard.tsx with rank chips upgraded to
 * podium-style gradient pills.
 */
export function LeaderboardPanel({ entries, period }: LeaderboardPanelProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const eyebrow = period ?? t('status.thisWeek', {}, { defaultValue: 'This week' })

  return (
    <section
      className={cm.cn(
        cm.sp('p', 6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 20),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 6))}>
        <div>
          <p
            className={cm.cn(
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textSize({ px: 10 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            {eyebrow}
          </p>
          <h3 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mt', 1))}>
            {t('leaderboardPanel.title', {}, { defaultValue: 'Friends leaderboard' })}
          </h3>
        </div>
        <span className={cm.cn('material-symbols-outlined', cm.textPrimary)} aria-hidden="true">
          emoji_events
        </span>
      </div>

      <ul className={cm.cn(cm.stack(2))}>
        {entries.map((entry) => (
          <li
            key={entry.id}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('py', 2),
              cm.sp('px', 3),
              cm.cornerRadius('xl'),
              cm.transition('colors'),
              entry.isCurrentUser
                ? cm.cn(cm.bgColor('primary-container', 30), cm.accentCard({ tone: 'primary' }))
                : cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            )}
          >
            <div
              className={cm.cn(
                cm.w(8),
                cm.h(8),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.roundedFull,
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.flexShrink(0),
                cm.tabularNumbers,
                RANK_COLOR[entry.rank] ??
                  cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant')),
              )}
            >
              {entry.rank}
            </div>
            <img
              alt={entry.name}
              src={entry.avatar}
              className={cm.cn(
                cm.w(10),
                cm.h(10),
                cm.roundedFull,
                cm.objectFit('cover'),
                cm.ring(2),
                cm.ringColor('surface-container'),
              )}
            />
            <div className={cm.cn(cm.flex1, cm.minW(0))}>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.textTruncate,
                  entry.isCurrentUser ? cm.textPrimary : '',
                )}
              >
                {entry.flag ? (
                  <span className={cm.cn(cm.sp('mr', 1))} aria-hidden="true">
                    {entry.flag}
                  </span>
                ) : null}
                {entry.name}
                {entry.isCurrentUser ? (
                  <span
                    className={cm.cn(
                      cm.sp('ml', 2),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textPrimary,
                    )}
                  >
                    {t('leaderboardPanel.you', {}, { defaultValue: '(You)' })}
                  </span>
                ) : null}
              </p>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'leaderboardPanel.rankSuffix',
                  { rank: entry.rank },
                  { defaultValue: 'Rank #{{rank}}' },
                )}
              </p>
            </div>
            <div
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.tabularNumbers,
                entry.isCurrentUser ? cm.textPrimary : cm.textColor('on-surface'),
              )}
            >
              {t(
                'leaderboardPanel.xp',
                { xp: entry.xp.toLocaleString() },
                { defaultValue: '{{xp}} XP' },
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default LeaderboardPanel
