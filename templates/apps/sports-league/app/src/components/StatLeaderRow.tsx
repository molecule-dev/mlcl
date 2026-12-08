import { Link } from 'react-router'

import { getClassMap } from '@molecule/app-ui'

export interface StatLeader {
  player_id: string | number
  rank: number
  name: string
  team_abbr: string
  team_color?: string
  /** Headline stat value (already formatted upstream — e.g. "27.4" or "1,284"). */
  value: string
  /** Sub-label below the value (e.g. "PPG"). */
  unit: string
  /** Optional rank-change indicator vs prior week. */
  delta?: 'up' | 'down' | 'flat'
}

interface StatLeaderRowProps {
  leader: StatLeader
  /** Highlights the row as a top-3 leader (subtle accent tint). */
  podium?: boolean
}

/**
 * Editorial leaderboard row — rank chip + colored team accent + player
 * name + tabular-mono headline stat + optional rank-delta arrow. Top-3
 * podium ranks get a subtle emerald accent background.
 *
 * Translated from crm/blog ActivityFeed editorial-row pattern with the
 * podium accent riff lifted from polished podcast/leaderboard treatments.
 */
export function StatLeaderRow({ leader, podium }: StatLeaderRowProps) {
  const cm = getClassMap()
  const deltaIcon =
    leader.delta === 'down'
      ? 'trending_down'
      : leader.delta === 'flat'
        ? 'trending_flat'
        : 'trending_up'
  const deltaColor =
    leader.delta === 'down'
      ? cm.textColor('loss')
      : leader.delta === 'flat'
        ? cm.textColor('draw')
        : cm.textColor('win')

  return (
    <Link
      to={`/players/${leader.player_id}`}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'md' }),
        cm.sp('p', 4),
        cm.cornerRadius('xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
        cm.transition('colors'),
        'group',
        podium
          ? cm.cn(cm.bgColor('accent', 5), cm.accentCard({ tone: 'custom' }))
          : cm.bgColor('surface'),
      )}
      style={podium ? { ['--mol-accent' as string]: 'var(--color-accent)' } : undefined}
    >
      <span
        className={cm.cn(
          cm.display('inline-flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.w(10),
          cm.h(10),
          cm.cornerRadius('lg'),
          cm.textSize('sm'),
          cm.fontWeight('extrabold'),
          cm.tabularNumbers,
          podium
            ? cm.bgColor('accent')
            : cm.cn(cm.bgColor('surface-container-low'), cm.textColor('on-surface-variant')),
        )}
        style={{
          fontFamily: "'JetBrains Mono', monospace",
          ...(podium ? { color: 'var(--color-on-accent)' } : {}),
        }}
      >
        {leader.rank}
      </span>
      <span
        aria-hidden="true"
        className={cm.cn(cm.display('inline-block'), cm.w(2), cm.h(10), cm.cornerRadius('full'))}
        style={{ backgroundColor: leader.team_color ?? 'var(--color-primary)' }}
      />
      <div className={cm.cn(cm.flex({ direction: 'col' }), cm.flex1)}>
        <span
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textColor('on-surface'),
            cm.when({ group: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          {leader.name}
        </span>
        <span
          className={
            podium
              ? cm.accentCardLabel({ tone: 'custom' })
              : cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface-variant'),
                )
          }
        >
          {leader.team_abbr}
        </span>
      </div>
      {leader.delta ? (
        <span
          aria-hidden="true"
          className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), deltaColor)}
        >
          {deltaIcon}
        </span>
      ) : null}
      <div className={cm.cn(cm.flex({ direction: 'col', align: 'end' }))}>
        <span
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('extrabold'),
            cm.tabularNumbers,
            cm.textColor('on-surface'),
          )}
          style={{ fontFamily: "'JetBrains Mono', monospace" }}
        >
          {leader.value}
        </span>
        <span
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {leader.unit}
        </span>
      </div>
    </Link>
  )
}
