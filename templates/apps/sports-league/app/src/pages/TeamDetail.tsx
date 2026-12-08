import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/api.js'

interface TeamProfile {
  id: string
  name: string
  abbreviation?: string
  city?: string
  division?: string
  color?: string
  wins?: number
  losses?: number
  draws?: number
  points?: number
  rank?: number
  goals_for?: number
  goals_against?: number
  founded?: number
  arena?: string
}

interface RosterEntry {
  id: string
  name: string
  position?: string
  jersey?: number
  goals?: number
  assists?: number
}

const FALLBACK_TEAM: TeamProfile = {
  id: 't1',
  name: 'Atlas United',
  abbreviation: 'ATL',
  city: 'Atlanta',
  division: 'East',
  color: '#0e7490',
  wins: 18,
  losses: 4,
  draws: 2,
  points: 56,
  rank: 1,
  goals_for: 67,
  goals_against: 28,
  founded: 1996,
  arena: 'Mercedes-Benz Stadium',
}

const FALLBACK_ROSTER: RosterEntry[] = [
  { id: 'p1', name: 'D. Marquez', position: 'F', jersey: 9, goals: 24, assists: 8 },
  { id: 'p2', name: 'J. Reeves', position: 'F', jersey: 11, goals: 18, assists: 12 },
  { id: 'p3', name: 'A. Petrov', position: 'M', jersey: 8, goals: 6, assists: 14 },
  { id: 'p4', name: 'K. Larsen', position: 'M', jersey: 6, goals: 4, assists: 11 },
  { id: 'p5', name: 'R. Kovacs', position: 'D', jersey: 4, goals: 2, assists: 3 },
  { id: 'p6', name: 'M. Diaz', position: 'D', jersey: 3, goals: 1, assists: 2 },
  { id: 'p7', name: 'C. Garcia', position: 'GK', jersey: 1, goals: 0, assists: 0 },
]

function unwrapSingle<T>(v: unknown): T | null {
  if (!v) return null
  if (typeof v === 'object' && 'data' in v) return (v as { data: T }).data
  return v as T
}

export function TeamDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id = 't1' } = useParams<{ id: string }>()
  const [team, setTeam] = useState<TeamProfile>(FALLBACK_TEAM)
  const [roster, setRoster] = useState<RosterEntry[]>(FALLBACK_ROSTER)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      http.get(`/api/teams/${id}`).catch(() => null),
      http.get(`/api/teams/${id}/roster`).catch(() => null),
    ]).then(([tm, rs]) => {
      if (cancelled) return
      const detail = unwrapSingle<TeamProfile>(tm)
      if (detail) setTeam(detail)
      const list = unwrapList<RosterEntry>(rs)
      if (list.length) setRoster(list)
    })
    return () => {
      cancelled = true
    }
  }, [http, id])

  const totalGames = (team.wins ?? 0) + (team.losses ?? 0) + (team.draws ?? 0)
  const winPct = totalGames > 0 ? (team.wins ?? 0) / totalGames : 0
  const goalDiff = (team.goals_for ?? 0) - (team.goals_against ?? 0)

  return (
    <div
      className={cm.cn(
        cm.sp('px', 4),
        cm.sp('py', 6),
        cm.when({ from: 'sm' }).sp('px', 8),
        cm.when({ from: 'sm' }).sp('py', 8),
        cm.maxW('6xl'),
        cm.mxAuto,
        cm.stack(8),
      )}
    >
      <Link
        to="/teams"
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('bold'),
          cm.textColor('primary'),
          cm.when({ on: 'hover' }).textDecoration('underline'),
          cm.display('inline-flex'),
          cm.alignItems('center'),
          cm.gap(1),
          cm.w('fit'),
        )}
      >
        <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
          arrow_back
        </span>
        {t('teamDetail.back', {}, { defaultValue: 'Back to teams' })}
      </Link>

      <section
        className={cm.cn(
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.shadow('xl'),
          cm.sp('p', 5),
          cm.when({ from: 'sm' }).sp('p', 8),
          cm.when({ from: 'md' }).sp('p', 10),
        )}
        style={{
          background: `linear-gradient(135deg, ${team.color ?? 'var(--color-primary)'} 0%, #0c4a6e 75%, #0f172a 100%)`,
        }}
      >
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(3),
            cm.gap(6),
            cm.alignItems('start'),
          )}
        >
          <div className={cm.cn(cm.when({ from: 'md' }).columnSpan(2))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.28 }),
                cm.textColor('white', 70),
                cm.sp('mb', 3),
              )}
            >
              {team.division ?? '—'} ·{' '}
              {t(
                'teamDetail.rankLabel',
                { rank: team.rank ?? '—' },
                { defaultValue: 'Rank #{{rank}}' },
              )}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
              )}
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              {team.name}
            </h1>
            <p
              className={cm.cn(
                cm.sp('mt', 3),
                cm.textSize('sm'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('bold'),
                cm.textColor('white', 80),
              )}
            >
              {team.city ? `${team.city} · ` : ''}
              {team.arena ?? ''}
            </p>
          </div>
          <div className={cm.cn(cm.when({ from: 'md' }).textAlign('right'))}>
            <span
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                cm.lineHeight('none'),
                cm.display('block'),
              )}
              style={{ fontFamily: "'JetBrains Mono', monospace" }}
            >
              {team.points ?? 0}
            </span>
            <span
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing({ em: 0.28 }),
                cm.textColor('white', 70),
              )}
            >
              {t('teamDetail.pointsLabel', {}, { defaultValue: 'Points' })}
            </span>
          </div>
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('bottom', -24),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
          aria-hidden="true"
        />
      </section>

      <section
        className={cm.cn(
          cm.grid({ gap: 'md' }),
          cm.gridColumns(2),
          cm.when({ from: 'md' }).gridColumns(4),
        )}
      >
        {[
          {
            k: 'record',
            label: t('teamDetail.statRecord', {}, { defaultValue: 'Record' }),
            value: `${team.wins ?? 0}-${team.losses ?? 0}-${team.draws ?? 0}`,
            tone: 'var(--color-primary)',
          },
          {
            k: 'winPct',
            label: t('teamDetail.statWinPct', {}, { defaultValue: 'Win %' }),
            value: winPct.toFixed(3).replace(/^0/, ''),
            tone: 'var(--color-win)',
          },
          {
            k: 'gf',
            label: t('teamDetail.statGF', {}, { defaultValue: 'Goals For' }),
            value: String(team.goals_for ?? 0),
            tone: 'var(--color-accent)',
          },
          {
            k: 'gd',
            label: t('teamDetail.statGD', {}, { defaultValue: 'Goal Diff' }),
            value: `${goalDiff >= 0 ? '+' : ''}${goalDiff}`,
            tone: goalDiff >= 0 ? 'var(--color-win)' : 'var(--color-loss)',
          },
        ].map((s) => (
          <div
            key={s.k}
            className={cm.cn(
              cm.flex({ direction: 'col', gap: 'xs' }),
              cm.sp('p', 5),
              cm.cornerRadius('xl'),
              cm.bgColor('surface'),
              cm.shadow('sm'),
              cm.borderWidth(),
              cm.borderColor('outline', undefined, 40),
              cm.accentCard({ tone: 'custom' }),
            )}
            style={{ ['--mol-accent' as string]: s.tone }}
          >
            <span className={cm.cn(cm.accentCardLabel({ tone: 'custom' }), cm.fontWeight('black'))}>
              {s.label}
            </span>
            <span
              className={cm.cn(cm.textSize('3xl'), cm.fontWeight('extrabold'), cm.tabularNumbers)}
              style={{ fontFamily: "'JetBrains Mono', monospace" }}
            >
              {s.value}
            </span>
          </div>
        ))}
      </section>

      <section className={cm.stack(4)}>
        <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
          {t('teamDetail.rosterHeading', {}, { defaultValue: 'Roster' })}
        </h2>
        <div
          className={cm.cn(
            cm.overflow('auto', 'x'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface'),
          )}
        >
          <table className={cm.cn(cm.w('full'), cm.minW({ px: 480 }))}>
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
                  #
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
                  {t('teamDetail.colName', {}, { defaultValue: 'Player' })}
                </th>
                <th
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.sp('px', 3),
                    cm.sp('py', 3),
                    cm.textAlign('left'),
                  )}
                >
                  {t('teamDetail.colPos', {}, { defaultValue: 'Pos' })}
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
                  )}
                >
                  {t('teamDetail.colGoals', {}, { defaultValue: 'G' })}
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
                  )}
                >
                  {t('teamDetail.colAssists', {}, { defaultValue: 'A' })}
                </th>
              </tr>
            </thead>
            <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
              {roster.map((p) => (
                <tr
                  key={p.id}
                  className={cm.cn(
                    cm.when({ on: 'hover' }).bgColor('surface-container-lowest'),
                    cm.transition('colors'),
                  )}
                >
                  <td
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.textSize('sm'),
                      cm.fontWeight('bold'),
                      cm.tabularNumbers,
                      cm.textColor('on-surface-variant'),
                      cm.w(12),
                    )}
                    style={{ fontFamily: "'JetBrains Mono', monospace" }}
                  >
                    {p.jersey ?? '—'}
                  </td>
                  <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                    <Link
                      to={`/players/${p.id}`}
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                        cm.when({ on: 'hover' }).textColor('primary'),
                      )}
                    >
                      {p.name}
                    </Link>
                  </td>
                  <td
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 3),
                      cm.textSize({ px: 11 }),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {p.position ?? '—'}
                  </td>
                  <td
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 3),
                      cm.textSize('sm'),
                      cm.tabularNumbers,
                      cm.textAlign('right'),
                      cm.textColor('on-surface'),
                    )}
                    style={{ fontFamily: "'JetBrains Mono', monospace" }}
                  >
                    {p.goals ?? 0}
                  </td>
                  <td
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 3),
                      cm.textSize('sm'),
                      cm.tabularNumbers,
                      cm.textAlign('right'),
                      cm.textColor('on-surface'),
                    )}
                    style={{ fontFamily: "'JetBrains Mono', monospace" }}
                  >
                    {p.assists ?? 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
