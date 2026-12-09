import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import type { RealtimeConnection } from '@molecule/app-realtime'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/api.js'
import { getRealtimeConnection, SPORTS_LEAGUE_ROOM } from '../lib/realtime.js'

interface MatchDetail {
  id: string
  status: 'in_progress' | 'live' | 'final' | 'scheduled' | 'postponed'
  period?: string | number
  game_clock?: string
  date?: string
  time?: string
  venue?: string | null
  home_team_id?: string
  away_team_id?: string
  home_score?: number | null
  away_score?: number | null
  home_team?: {
    id?: string
    name: string
    abbreviation?: string
    logo_url?: string | null
    color?: string
    primary_color?: string
  } | null
  away_team?: {
    id?: string
    name: string
    abbreviation?: string
    logo_url?: string | null
    color?: string
    primary_color?: string
  } | null
}

const teamColor = (
  t: { color?: string; primary_color?: string } | null | undefined,
  fallback: string,
) => t?.color ?? t?.primary_color ?? fallback

interface GameEvent {
  id?: string
  type: string
  description?: string
  period?: string | number
  game_clock?: string
  team?: 'home' | 'away'
}

const FALLBACK_MATCH: MatchDetail = {
  id: 'sample',
  status: 'in_progress',
  period: 3,
  game_clock: '4:21',
  date: new Date().toISOString(),
  venue: 'Mercedes-Benz Stadium',
  home_score: 3,
  away_score: 2,
  home_team: { name: 'Atlanta Hawks', abbreviation: 'ATL', color: '#0e7490' },
  away_team: { name: 'Boston Reign', abbreviation: 'BOS', color: '#dc2626' },
}

const FALLBACK_EVENTS: GameEvent[] = [
  {
    id: 'e1',
    type: 'GOAL',
    description: 'Marquez (ATL) on a 30-foot strike — assist Reeves',
    period: 3,
    game_clock: '4:21',
    team: 'home',
  },
  {
    id: 'e2',
    type: 'YELLOW',
    description: 'Petrov (BOS) cautioned for tactical foul',
    period: 3,
    game_clock: '7:48',
    team: 'away',
  },
  {
    id: 'e3',
    type: 'SUB',
    description: 'Larsen → Kovacs (BOS)',
    period: 2,
    game_clock: '12:30',
    team: 'away',
  },
  {
    id: 'e4',
    type: 'GOAL',
    description: 'Reeves (ATL) tap-in from a corner',
    period: 2,
    game_clock: '6:14',
    team: 'home',
  },
  {
    id: 'e5',
    type: 'GOAL',
    description: 'Garcia (BOS) curling shot from the top of the box',
    period: 1,
    game_clock: '23:55',
    team: 'away',
  },
  {
    id: 'e6',
    type: 'GOAL',
    description: 'Marquez (ATL) header off a set piece',
    period: 1,
    game_clock: '14:02',
    team: 'home',
  },
  {
    id: 'e7',
    type: 'GOAL',
    description: 'Diaz (BOS) penalty kick — confidently slotted',
    period: 1,
    game_clock: '8:33',
    team: 'away',
  },
]

function unwrapSingle<T>(v: unknown): T | null {
  if (!v) return null
  if (typeof v === 'object' && 'data' in v) return (v as { data: T }).data
  return v as T
}

export function MatchDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id = 'sample' } = useParams<{ id: string }>()
  const [match, setMatch] = useState<MatchDetail>(FALLBACK_MATCH)
  const [events, setEvents] = useState<GameEvent[]>(FALLBACK_EVENTS)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      http.get(`/api/scores/${id}`).catch(() => null),
      http.get(`/api/scores/${id}/events`).catch(() => null),
    ]).then(([m, ev]) => {
      if (cancelled) return
      const detail = unwrapSingle<MatchDetail>(m)
      if (detail) setMatch(detail)
      const list = unwrapList<GameEvent>(ev)
      if (list.length) setEvents(list)
    })
    return () => {
      cancelled = true
    }
  }, [http, id])

  // Live scoreboard: the global `sports-league` room broadcasts every game's
  // updates, so we filter to THIS match by game_id. score-update patches the
  // score in place; game-final sets the final score + status; game-started
  // refetches (to pick up the authoritative status/period/clock); game-event
  // prepends to the play feed. Server: api/src/handlers/scores.ts.
  useEffect(() => {
    let active = true
    let connection: RealtimeConnection | null = null

    const asRecord = (data: unknown): Record<string, unknown> | null =>
      typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : null
    const isThisGame = (rec: Record<string, unknown> | null): boolean =>
      !!rec && rec.game_id !== undefined && rec.game_id !== null && String(rec.game_id) === id
    const numOr = (v: unknown, fallback: number | null | undefined): number | null | undefined =>
      typeof v === 'number' ? v : fallback

    const onScoreUpdate = (data: unknown) => {
      const rec = asRecord(data)
      if (!isThisGame(rec)) return
      setMatch((prev) => ({
        ...prev,
        home_score: numOr(rec!.home_score, prev.home_score),
        away_score: numOr(rec!.away_score, prev.away_score),
      }))
    }
    const onGameFinal = (data: unknown) => {
      const rec = asRecord(data)
      if (!isThisGame(rec)) return
      setMatch((prev) => ({
        ...prev,
        status: 'final',
        home_score: numOr(rec!.home_score, prev.home_score),
        away_score: numOr(rec!.away_score, prev.away_score),
      }))
    }
    const onGameStarted = (data: unknown) => {
      const rec = asRecord(data)
      if (!isThisGame(rec)) return
      void http
        .get(`/api/scores/${id}`)
        .then((m) => {
          const detail = unwrapSingle<MatchDetail>(m)
          if (detail) setMatch(detail)
        })
        .catch(() => setMatch((prev) => ({ ...prev, status: 'in_progress' })))
    }
    const onGameEvent = (data: unknown) => {
      const rec = asRecord(data)
      if (!isThisGame(rec)) return
      const ev = asRecord(rec!.event)
      if (!ev) return
      setEvents((prev) => [ev as unknown as GameEvent, ...prev].slice(0, 50))
    }

    getRealtimeConnection()
      .then((conn) => {
        if (!active) return
        connection = conn
        conn.on('score-update', onScoreUpdate)
        conn.on('game-final', onGameFinal)
        conn.on('game-started', onGameStarted)
        conn.on('game-event', onGameEvent)
        return conn.joinRoom(SPORTS_LEAGUE_ROOM)
      })
      .catch(() => {
        // Realtime is best-effort; the initial fetch already populated the view.
      })

    return () => {
      active = false
      if (connection) {
        connection.off('score-update', onScoreUpdate)
        connection.off('game-final', onGameFinal)
        connection.off('game-started', onGameStarted)
        connection.off('game-event', onGameEvent)
        connection.leaveRoom(SPORTS_LEAGUE_ROOM).catch(() => {})
      }
    }
  }, [http, id])

  const isLive = match.status === 'live' || match.status === 'in_progress'
  const isFinal = match.status === 'final'
  const homeWon = isFinal && (match.home_score ?? 0) > (match.away_score ?? 0)
  const awayWon = isFinal && (match.away_score ?? 0) > (match.home_score ?? 0)

  return (
    <div
      className={cm.cn(
        cm.sp('px', 4),
        cm.sp('py', 6),
        cm.when({ from: 'sm' }).sp('px', 8),
        cm.when({ from: 'sm' }).sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.stack(8),
      )}
    >
      <Link
        to="/matches"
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
        {t('matchDetail.back', {}, { defaultValue: 'Back to matches' })}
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
          // scoreboard (not secondary): the hero carries white text and must
          // start near-black in BOTH modes — secondary flips light in dark.
          background:
            'linear-gradient(135deg, var(--color-scoreboard), var(--color-primary-dark) 60%, var(--color-primary))',
        }}
      >
        <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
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
            {isLive
              ? t('matchDetail.liveNow', {}, { defaultValue: 'Live now' })
              : isFinal
                ? t('matchDetail.finalScore', {}, { defaultValue: 'Final' })
                : t('status.upcoming', {}, { defaultValue: 'Upcoming' })}
          </p>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(3),
              cm.alignItems('center'),
              cm.gap(2),
              cm.when({ from: 'sm' }).gap(4),
              cm.when({ from: 'md' }).gap(6),
            )}
          >
            <div
              className={cm.cn(cm.textAlign('center'), cm.when({ from: 'md' }).textAlign('left'))}
            >
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(3),
                  cm.justifyContent('center'),
                  cm.when({ from: 'md' }).justifyContent('start'),
                  cm.sp('mb', 2),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.display('inline-block'),
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('md'),
                    cm.ring(1),
                    cm.ringColor('white', 20),
                  )}
                  style={{ backgroundColor: teamColor(match.home_team, 'var(--color-primary)') }}
                />
                <span
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {match.home_team?.name ?? match.home_team_id}
                </span>
              </div>
              <span
                className={cm.cn(
                  cm.display('block'),
                  cm.tabularNumbers,
                  cm.lineHeight('none'),
                  awayWon ? cm.textColor('white', 50) : cm.textColor('white'),
                  cm.textSize('5xl'),
                  cm.when({ from: 'sm' }).textSize('6xl'),
                  cm.when({ from: 'md' }).textSize('7xl'),
                  cm.when({ from: 'lg' }).textSize('8xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tighter'),
                )}
                style={{ fontFamily: "'JetBrains Mono', monospace" }}
              >
                {match.home_score ?? '–'}
              </span>
            </div>

            <div className={cm.cn(cm.textAlign('center'))}>
              {isLive ? (
                <div className={cm.cn(cm.flex({ direction: 'col', align: 'center', gap: 'xs' }))}>
                  <span
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.cornerRadius('full'),
                      cm.bgColor('live'),
                      cm.textSize('xs'),
                      cm.fontWeight('extrabold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.gap(2),
                    )}
                    style={{ color: 'var(--color-on-live)' }}
                  >
                    <span
                      aria-hidden="true"
                      className={cm.cn(
                        cm.display('inline-block'),
                        cm.w(2),
                        cm.h(2),
                        cm.cornerRadius('full'),
                        cm.bgColor('surface'),
                        cm.animation('pulse'),
                      )}
                    />
                    {t('matchDetail.live', {}, { defaultValue: 'LIVE' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                    )}
                    style={{ fontFamily: "'JetBrains Mono', monospace" }}
                  >
                    {t(
                      'matchDetail.periodClock',
                      { period: String(match.period ?? ''), clock: String(match.game_clock ?? '') },
                      { defaultValue: 'Q{{period}} · {{clock}}' },
                    )}
                  </span>
                </div>
              ) : isFinal ? (
                <span
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface', 20),
                    cm.backdropBlur('md'),
                    cm.textSize('xs'),
                    cm.fontWeight('extrabold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                >
                  {t('matchDetail.final', {}, { defaultValue: 'FINAL' })}
                </span>
              ) : (
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('white', 80),
                    cm.tabularNumbers,
                  )}
                >
                  {match.date ? new Date(match.date).toLocaleDateString() : ''}
                  {match.time ? ` · ${match.time}` : ''}
                </span>
              )}
            </div>

            <div
              className={cm.cn(cm.textAlign('center'), cm.when({ from: 'md' }).textAlign('right'))}
            >
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(3),
                  cm.justifyContent('center'),
                  cm.when({ from: 'md' }).justifyContent('end'),
                  cm.sp('mb', 2),
                )}
              >
                <span
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {match.away_team?.name ?? match.away_team_id}
                </span>
                <span
                  aria-hidden="true"
                  className={cm.cn(
                    cm.display('inline-block'),
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('md'),
                    cm.ring(1),
                    cm.ringColor('white', 20),
                  )}
                  style={{ backgroundColor: teamColor(match.away_team, 'var(--color-danger)') }}
                />
              </div>
              <span
                className={cm.cn(
                  cm.display('block'),
                  cm.tabularNumbers,
                  cm.lineHeight('none'),
                  homeWon ? cm.textColor('white', 50) : cm.textColor('white'),
                  cm.textSize('5xl'),
                  cm.when({ from: 'sm' }).textSize('6xl'),
                  cm.when({ from: 'md' }).textSize('7xl'),
                  cm.when({ from: 'lg' }).textSize('8xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tighter'),
                )}
                style={{ fontFamily: "'JetBrains Mono', monospace" }}
              >
                {match.away_score ?? '–'}
              </span>
            </div>
          </div>

          {match.venue ? (
            <p
              className={cm.cn(
                cm.sp('mt', 8),
                cm.textAlign('center'),
                cm.textSize('sm'),
                cm.textColor('white', 70),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontWeight('bold'),
              )}
            >
              <span
                aria-hidden="true"
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize('sm'),
                  cm.verticalAlign('text-bottom'),
                  cm.sp('mr', 1),
                )}
              >
                place
              </span>
              {match.venue}
            </p>
          ) : null}
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('bottom', -24),
            cm.w(80),
            cm.h(80),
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
            cm.offset('top', -16),
            cm.w(48),
            cm.h(48),
            cm.cornerRadius('full'),
            cm.bgColor('accent', 30),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
          aria-hidden="true"
        />
      </section>

      <section className={cm.stack(4)}>
        <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
          {t('matchDetail.eventsHeading', {}, { defaultValue: 'Play-by-play' })}
        </h2>
        {events.length === 0 ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('matchDetail.noEvents', {}, { defaultValue: 'No events recorded yet.' })}
          </p>
        ) : (
          <ol
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.divider('y'),
              cm.dividerColor('outline-variant', 40),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.overflow('hidden'),
            )}
          >
            {events.map((evt, i) => (
              <li
                key={evt.id ?? i}
                className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.sp('p', 4))}
              >
                <span
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.w(16),
                    cm.textSize('xs'),
                    cm.fontWeight('extrabold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.tabularNumbers,
                    cm.cornerRadius('md'),
                    cm.sp('py', 1),
                    evt.team === 'home'
                      ? cm.cn(cm.bgColor('primary-container'), cm.textColor('on-primary-container'))
                      : evt.team === 'away'
                        ? cm.cn(cm.bgColor('error-container'), cm.textColor('on-error-container'))
                        : cm.cn(
                            cm.bgColor('surface-container'),
                            cm.textColor('on-surface-variant'),
                          ),
                  )}
                >
                  {evt.type}
                </span>
                <p className={cm.cn(cm.textSize('sm'), cm.flex1, cm.textColor('on-surface'))}>
                  {evt.description ?? '—'}
                </p>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.tabularNumbers,
                    cm.textColor('on-surface-variant'),
                  )}
                  style={{ fontFamily: "'JetBrains Mono', monospace" }}
                >
                  Q{evt.period ?? '–'} · {evt.game_clock ?? '–'}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}
