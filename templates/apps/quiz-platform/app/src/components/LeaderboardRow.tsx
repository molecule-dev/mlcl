/**
 * Leaderboard row — medal-coloured rank chip for the top 3, neutral for
 * the rest. Current-user rows lift on a primary tint background with a
 * left border. Streak/delta indicator on the right.
 *
 * Translated from lms/LeaderboardCard.tsx (rank + avatar + name + xp +
 * highlighted-current-user variant).
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type LeaderboardEntry = {
  rank: number
  username: string
  displayName: string
  avatarSeed: string
  score: number
  streakDays?: number
  delta?: number
  isCurrentUser?: boolean
}

export type LeaderboardRowProps = LeaderboardEntry

const RANK_COLOR: Record<number, string> = {
  get 1() {
    return getClassMap().cn(
      getClassMap().bgColor('amber-400'),
      getClassMap().textColor('amber-950'),
    )
  },
  get 2() {
    return getClassMap().cn(
      getClassMap().bgColor('border-secondary'),
      getClassMap().textColor('foreground'),
    )
  },
  get 3() {
    return getClassMap().cn(getClassMap().bgColor('amber-700'), getClassMap().textColor('amber-50'))
  },
}

export function LeaderboardRow({
  rank,
  username,
  displayName,
  avatarSeed,
  score,
  streakDays,
  delta,
  isCurrentUser,
}: LeaderboardRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const rankBadgeClass =
    rank <= 3
      ? RANK_COLOR[rank]
      : cm.cn(cm.bgColor('surface-container-low'), cm.textColor('on-surface-variant'))
  const deltaSign = delta && delta > 0 ? '+' : ''
  const deltaTone =
    delta && delta > 0
      ? cm.textColor('success')
      : delta && delta < 0
        ? cm.textColor('error')
        : cm.textColor('on-surface-variant')

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', gap: 4 }),
        cm.sp('pr', 4),
        cm.sp('py', 3),
        // Every row keeps the accent recipe's left padding so the current
        // user's row (which carries the bar) lines up with the others.
        cm.cornerRadius('xl'),
        cm.transition('colors'),
        cm.sp('pl', { px: 30 }),
        isCurrentUser
          ? cm.cn(
              cm.accentCard({ tone: 'primary' }),
              cm.bgColor('primary-container', 30),
              cm.shadow('sm'),
            )
          : cm.when({ on: 'hover' }).bgColor('surface-container-low'),
      )}
    >
      <span
        className={cm.cn(
          cm.w(9),
          cm.h(9),
          cm.cornerRadius('full'),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.fontWeight('black'),
          cm.textSize('sm'),
          cm.letterSpacing('tight'),
          cm.shadow('sm'),
          rankBadgeClass,
        )}
      >
        {rank <= 3 ? (
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
            {rank === 1 ? 'trophy' : rank === 2 ? 'workspace_premium' : 'military_tech'}
          </span>
        ) : (
          rank
        )}
      </span>
      <img
        src={`https://picsum.photos/seed/${avatarSeed}/64/64`}
        alt=""
        className={cm.cn(
          cm.w(10),
          cm.h(10),
          cm.cornerRadius('full'),
          cm.objectFit('cover'),
          cm.ring(2),
          cm.ringColor('surface-container-lowest'),
        )}
      />
      <div className={cm.cn(cm.flex1, cm.minW(0))}>
        <p
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.textSize('sm'),
            isCurrentUser ? cm.textColor('primary') : '',
            cm.textTruncate,
          )}
        >
          {displayName}
        </p>
        <p
          className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'), cm.textTruncate)}
        >
          @{username}
        </p>
      </div>
      {streakDays !== undefined ? (
        <span
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1),
            cm.sp('px', 2.5),
            cm.sp('py', 1),
            cm.cornerRadius('full'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.gradientDirection('r'),
            cm.gradientFrom('amber-500'),
            cm.gradientTo('rose-500'),
            cm.textColor('white'),
            cm.shadow('sm'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
            local_fire_department
          </span>
          {t('leaderboardRow.streak', { days: streakDays }, { defaultValue: '{{days}}d' })}
        </span>
      ) : null}
      <div className={cm.cn(cm.textRight)}>
        <p
          className={cm.cn(
            cm.fontWeight('extrabold'),
            cm.textSize('base'),
            cm.letterSpacing('tight'),
            cm.tabularNumbers,
            isCurrentUser ? cm.textColor('primary') : '',
          )}
        >
          {score.toLocaleString()}
        </p>
        {delta !== undefined ? (
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.tabularNumbers,
              deltaTone,
            )}
          >
            {deltaSign}
            {delta}
          </p>
        ) : (
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t('leaderboardRow.points', {}, { defaultValue: 'pts' })}
          </p>
        )}
      </div>
    </div>
  )
}

export default LeaderboardRow
