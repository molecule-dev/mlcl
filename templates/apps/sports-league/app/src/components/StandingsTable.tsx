import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface StandingsRow {
  team_id: string | number
  rank: number
  name: string
  abbreviation?: string
  division?: string
  games_played: number
  wins: number
  losses: number
  draws: number
  points: number
  win_pct?: number
  /** Color hex from the team's brand (rendered as a 4px left border). */
  color?: string
  /** When true, the row is highlighted as the user's favorite team. */
  isFavorite?: boolean
}

interface StandingsTableProps {
  rows: StandingsRow[]
  /** Last rank that still qualifies for the playoffs (renders the dashed line below). */
  playoffLine?: number
  /** Show the division column. */
  showDivision?: boolean
}

/**
 * Editorial standings table — navy uppercase header, JetBrains-Mono
 * tabular-num stat columns, semantic W (emerald) / L (red) / D (muted)
 * pills, current-team accent border, optional dashed playoff line
 * between qualifying and non-qualifying ranks.
 *
 * Bespoke per DESIGN.md "Standings Table" spec. The visual treatment
 * borrows from personal-finance's AccountRecentTransactions editorial
 * row pattern (uppercase 10px headers, divide-y rows, hover tint).
 */
export function StandingsTable({ rows, playoffLine, showDivision }: StandingsTableProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  if (rows.length === 0) {
    return (
      <div
        className={cm.cn(
          cm.sp('p', 10),
          cm.textCenter,
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t(
          'standingsTable.empty',
          {},
          { defaultValue: 'Standings will appear once games are played.' },
        )}
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.overflow('auto', 'x'),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 40),
        cm.shadow('sm'),
      )}
    >
      <table className={cm.cn(cm.w('full'), cm.minW({ px: 640 }), cm.tableBorders('collapse'))}>
        <thead
          style={{ backgroundColor: 'var(--color-secondary)' }}
          className={cm.cn(cm.textColor('on-secondary'))}
        >
          <tr>
            <th
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textAlign('left'),
              )}
            >
              {t('standings.rank', {}, { defaultValue: '#' })}
            </th>
            <th
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textAlign('left'),
              )}
            >
              {t('nav.team', {}, { defaultValue: 'Team' })}
            </th>
            {showDivision ? (
              <th
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.textAlign('left'),
                )}
              >
                {t('standings.division', {}, { defaultValue: 'Div' })}
              </th>
            ) : null}
            <th
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('px', 3),
                cm.sp('py', 3),
                cm.textAlign('right'),
                cm.tabularNumbers,
              )}
            >
              {t('standings.gamesPlayed', {}, { defaultValue: 'GP' })}
            </th>
            <th
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('px', 3),
                cm.sp('py', 3),
                cm.textAlign('right'),
                cm.tabularNumbers,
              )}
            >
              {t('standings.wins', {}, { defaultValue: 'W' })}
            </th>
            <th
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('px', 3),
                cm.sp('py', 3),
                cm.textAlign('right'),
                cm.tabularNumbers,
              )}
            >
              {t('standings.losses', {}, { defaultValue: 'L' })}
            </th>
            <th
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('px', 3),
                cm.sp('py', 3),
                cm.textAlign('right'),
                cm.tabularNumbers,
              )}
            >
              {t('standings.draws', {}, { defaultValue: 'D' })}
            </th>
            <th
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textAlign('right'),
                cm.tabularNumbers,
              )}
            >
              {t('standings.points', {}, { defaultValue: 'PTS' })}
            </th>
            <th
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textAlign('right'),
                cm.tabularNumbers,
              )}
            >
              {t('standings.winPct', {}, { defaultValue: 'WIN%' })}
            </th>
          </tr>
        </thead>
        <tbody
          className={cm.cn(
            cm.divider('y'),
            cm.dividerColor('outline-variant', 40),
            cm.bgColor('surface'),
          )}
        >
          {rows.map((r, i) => {
            const isLastQualifier = playoffLine !== undefined && r.rank === playoffLine
            const winPct = r.win_pct ?? (r.games_played === 0 ? 0 : r.wins / r.games_played)
            return (
              <tr
                key={r.team_id}
                className={cm.cn(
                  'group',
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                  i % 2 === 0 ? cm.bgColor('surface') : cm.bgColor('surface-container-lowest'),
                  r.isFavorite ? cm.bgColor('primary-container', 30) : '',
                  isLastQualifier
                    ? cm.cn(
                        cm.borderWidth({ px: 2 }, 'bottom'),
                        cm.borderStyle('dashed'),
                        cm.borderColor('accent'),
                      )
                    : '',
                )}
                style={
                  r.isFavorite && r.color ? { boxShadow: `inset 4px 0 0 ${r.color}` } : undefined
                }
              >
                <td
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                    cm.textColor('on-surface-variant'),
                    cm.w(12),
                  )}
                >
                  {r.rank}
                </td>
                <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                  {/* -my-3 py-3: stretch the link over the cell's vertical
                      padding so the tap target is the full row height. */}
                  <Link
                    to={`/teams/${r.team_id}`}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.sp('my', -3),
                      cm.sp('py', 3),
                      cm.minH({ px: 44 }),
                    )}
                  >
                    {r.color ? (
                      <span
                        aria-hidden="true"
                        className={cm.cn(
                          cm.display('inline-block'),
                          cm.w(6),
                          cm.h(6),
                          cm.cornerRadius('md'),
                          cm.ring(1),
                          cm.ringColor('outline-variant', 60),
                        )}
                        style={{ backgroundColor: r.color }}
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textColor('on-surface-variant'),
                          cm.textSize('base'),
                        )}
                      >
                        shield
                      </span>
                    )}
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                        cm.when({ group: 'hover' }).textColor('primary'),
                        cm.transition('colors'),
                      )}
                    >
                      {r.name}
                    </span>
                    {r.abbreviation ? (
                      <span
                        className={cm.cn(
                          cm.textSize({ px: 11 }),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {r.abbreviation}
                      </span>
                    ) : null}
                  </Link>
                </td>
                {showDivision ? (
                  <td
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.textSize('xs'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {r.division ?? '—'}
                  </td>
                ) : null}
                <td
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.tabularNumbers,
                    cm.textColor('on-surface'),
                    cm.textAlign('right'),
                  )}
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  {r.games_played}
                </td>
                <td
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.tabularNumbers,
                    cm.textAlign('right'),
                    cm.textColor('win'),
                  )}
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  {r.wins}
                </td>
                <td
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.tabularNumbers,
                    cm.textAlign('right'),
                    cm.textColor('loss'),
                  )}
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  {r.losses}
                </td>
                <td
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.tabularNumbers,
                    cm.textColor('on-surface-variant'),
                    cm.textAlign('right'),
                  )}
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  {r.draws}
                </td>
                <td
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('base'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                    cm.textAlign('right'),
                    cm.textColor('primary'),
                  )}
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  {r.points}
                </td>
                <td
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.textSize('sm'),
                    cm.tabularNumbers,
                    cm.textColor('on-surface-variant'),
                    cm.textAlign('right'),
                  )}
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  {winPct.toFixed(3).replace(/^0/, '')}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
