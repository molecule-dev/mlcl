import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/api.js'

interface ScheduleTeamRow {
  id?: string
  name?: string
  abbreviation?: string | null
  primary_color?: string | null
}

interface ScheduleGame {
  id: string | number
  date: string
  time?: string
  status: 'scheduled' | 'in_progress' | 'live' | 'final' | 'postponed'
  home_abbr?: string
  away_abbr?: string
  home_color?: string
  away_color?: string
  home_team?: ScheduleTeamRow | null
  away_team?: ScheduleTeamRow | null
  home_score?: number
  away_score?: number
  venue?: string
}

// The API returns hydrated `home_team` / `away_team` rows; legacy fallback rows
// (and older clients) used flattened `home_abbr` / `home_color` shapes. Fold
// both into the shape the calendar cells render so we don't see empty pills.
function normalizeGame(g: ScheduleGame): ScheduleGame {
  return {
    ...g,
    home_abbr: g.home_abbr ?? g.home_team?.abbreviation ?? undefined,
    away_abbr: g.away_abbr ?? g.away_team?.abbreviation ?? undefined,
    home_color: g.home_color ?? g.home_team?.primary_color ?? undefined,
    away_color: g.away_color ?? g.away_team?.primary_color ?? undefined,
  }
}

const FALLBACK: ScheduleGame[] = (() => {
  const today = new Date()
  const out: ScheduleGame[] = []
  const teams = [
    { abbr: 'ATL', color: '#0e7490' },
    { abbr: 'BOS', color: '#dc2626' },
    { abbr: 'CHI', color: '#16a34a' },
    { abbr: 'DAL', color: '#7c3aed' },
    { abbr: 'PHX', color: '#f59e0b' },
    { abbr: 'SEA', color: '#0c4a6e' },
    { abbr: 'MIA', color: '#22d3ee' },
    { abbr: 'TOR', color: '#10b981' },
    { abbr: 'NYC', color: '#0c4a6e' },
    { abbr: 'LAC', color: '#7c3aed' },
  ]
  const wrap = (n: number) => ((n % teams.length) + teams.length) % teams.length
  for (let d = -3; d <= 14; d++) {
    const date = new Date(today.getTime() + d * 86400000)
    const count = d === 0 ? 4 : d === 1 ? 3 : d % 2 === 0 ? 2 : 1
    for (let i = 0; i < count; i++) {
      const h = teams[wrap(d + i + 0)]
      const a = teams[wrap(d + i + 3)]
      out.push({
        id: `${d}-${i}`,
        date: date.toISOString(),
        time: ['7:00 PM', '7:30 PM', '8:00 PM', '8:30 PM'][(d + i) % 4],
        status: d < 0 ? 'final' : d === 0 ? (i === 0 ? 'in_progress' : 'scheduled') : 'scheduled',
        home_abbr: h.abbr,
        away_abbr: a.abbr,
        home_color: h.color,
        away_color: a.color,
        home_score: d < 0 ? Math.floor(Math.random() * 5) + 1 : i === 0 && d === 0 ? 3 : undefined,
        away_score: d < 0 ? Math.floor(Math.random() * 5) : i === 0 && d === 0 ? 2 : undefined,
        venue: '',
      })
    }
  }
  return out
})()

// Localized short weekday names (Sun-first), consistent with the browser-locale
// `monthLabel` below — avoids hardcoded English day headers.
const DAY_LABELS = Array.from({ length: 7 }, (_, i) =>
  // 2023-01-01 is a Sunday, so index 0 → Sun.
  new Date(2023, 0, 1 + i).toLocaleDateString(undefined, { weekday: 'short' }),
)

export function Schedule() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [games, setGames] = useState<ScheduleGame[]>(FALLBACK)
  const [monthOffset, setMonthOffset] = useState(0)

  useEffect(() => {
    let cancelled = false
    http
      .get('/api/schedule?limit=200')
      .then((rows) => {
        if (!cancelled) {
          const list = unwrapList<ScheduleGame>(rows).map(normalizeGame)
          setGames(list.length ? list : FALLBACK)
        }
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [http])

  const { weeks, monthLabel } = useMemo(() => {
    const today = new Date()
    const target = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1)
    const monthStart = new Date(target.getFullYear(), target.getMonth(), 1)
    const monthEnd = new Date(target.getFullYear(), target.getMonth() + 1, 0)
    const startDow = monthStart.getDay()
    const totalDays = monthEnd.getDate()
    const cells: { date: Date; inMonth: boolean; isToday: boolean; games: ScheduleGame[] }[] = []
    for (let i = 0; i < startDow; i++) {
      const d = new Date(monthStart.getTime() - (startDow - i) * 86400000)
      cells.push({ date: d, inMonth: false, isToday: false, games: [] })
    }
    for (let i = 1; i <= totalDays; i++) {
      const d = new Date(monthStart.getFullYear(), monthStart.getMonth(), i)
      const isToday = d.toDateString() === today.toDateString()
      const cellGames = games.filter((g) => new Date(g.date).toDateString() === d.toDateString())
      cells.push({ date: d, inMonth: true, isToday, games: cellGames })
    }
    while (cells.length % 7 !== 0) {
      const last = cells[cells.length - 1].date
      cells.push({
        date: new Date(last.getTime() + 86400000),
        inMonth: false,
        isToday: false,
        games: [],
      })
    }
    const wks: (typeof cells)[] = []
    for (let i = 0; i < cells.length; i += 7) wks.push(cells.slice(i, i + 7))
    return {
      weeks: wks,
      monthLabel: target.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
    }
  }, [games, monthOffset])

  return (
    <div
      className={cm.cn(
        cm.sp('px', 4),
        cm.sp('py', 6),
        cm.when({ from: 'sm' }).sp('px', 8),
        cm.when({ from: 'sm' }).sp('py', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.stack(6),
      )}
    >
      <header>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.28 }),
            cm.textColor('primary'),
            cm.sp('mb', 2),
          )}
        >
          {t('schedule.eyebrow', {}, { defaultValue: 'The slate' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('nav.schedule', {}, { defaultValue: 'Schedule' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t(
            'schedule.subtitle',
            {},
            {
              defaultValue:
                'Calendar view of fixtures across the season — tap any day for box scores.',
            },
          )}
        </p>
      </header>

      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
        <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {monthLabel}
        </h2>
        <div className={cm.flex({ align: 'center', gap: 'xs' })}>
          <button
            type="button"
            onClick={() => setMonthOffset((o) => o - 1)}
            className={cm.cn(
              cm.sp('p', 2),
              cm.cornerRadius('full'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
            )}
          >
            <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
              chevron_left
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMonthOffset(0)}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            )}
          >
            {t('status.today', {}, { defaultValue: 'Today' })}
          </button>
          <button
            type="button"
            onClick={() => setMonthOffset((o) => o + 1)}
            className={cm.cn(
              cm.sp('p', 2),
              cm.cornerRadius('full'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
            )}
          >
            <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
              chevron_right
            </span>
          </button>
        </div>
      </div>

      <div
        className={cm.cn(
          cm.overflow('auto', 'x'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface'),
        )}
      >
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.minW({ px: 640 }),
            cm.gridColumns(7),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface-container-lowest'),
          )}
        >
          {DAY_LABELS.map((d) => (
            <div
              key={d}
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('p', 3),
                cm.textAlign('center'),
              )}
            >
              {d}
            </div>
          ))}
        </div>
        <div className={cm.cn(cm.display('grid'), cm.minW({ px: 640 }), cm.gridColumns(7))}>
          {weeks.flat().map((cell, i) => (
            <div
              key={i}
              className={cm.cn(
                cm.minH({ px: 110 }),
                cm.sp('p', 2),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderWidth(undefined, 'right'),
                cm.borderColor('outline-variant', undefined, 40),
                cm.transition('colors'),
                cell.inMonth
                  ? cm.bgColor('surface')
                  : cm.cn(cm.bgColor('surface-container-lowest'), cm.opacity(60)),
                cell.isToday ? cm.cn(cm.ring(2), cm.ringColor('primary'), cm.ringInset) : '',
              )}
            >
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cell.isToday
                      ? cm.cn(cm.fontWeight('extrabold'), cm.textColor('primary'))
                      : cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface-variant')),
                    cm.tabularNumbers,
                  )}
                >
                  {cell.date.getDate()}
                </span>
                {cell.games.length > 0 ? (
                  <span
                    className={cm.cn(
                      cm.textSize({ px: 9 }),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.fontWeight('black'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    {cell.games.length}
                  </span>
                ) : null}
              </div>
              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.sp('mt', 1))}>
                {cell.games.map((g) => {
                  const isLive = g.status === 'live' || g.status === 'in_progress'
                  const isFinal = g.status === 'final'
                  const tone = isLive
                    ? cm.cn(cm.borderColor('live', 'left'), cm.bgColor('live', 10))
                    : isFinal
                      ? cm.cn(cm.borderColor('final', 'left'), cm.bgColor('final', 10))
                      : cm.cn(cm.borderColor('upcoming', 'left'), cm.bgColor('primary', 5))
                  return (
                    <Link
                      key={g.id}
                      to={`/matches/${g.id}`}
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.borderWidth(2, 'left'),
                        cm.sp('px', 2),
                        cm.sp('py', 2),
                        cm.cornerRadius('default', 'right'),
                        cm.textSize({ px: 11 }),
                        cm.fontWeight('bold'),
                        cm.tabularNumbers,
                        cm.when({ on: 'hover' }).bgColor('primary', 10),
                        cm.transition('colors'),
                        tone,
                      )}
                    >
                      <span className={cm.cn(cm.textColor('on-surface-variant'), cm.textTruncate)}>
                        {g.home_abbr}
                      </span>
                      <span className={cm.cn(cm.textColor('on-surface-variant'))}>@</span>
                      <span className={cm.cn(cm.textColor('on-surface-variant'), cm.textTruncate)}>
                        {g.away_abbr}
                      </span>
                      {isFinal && g.home_score != null && g.away_score != null ? (
                        <span
                          className={cm.cn(cm.sp('ml', 'auto'), cm.textColor('on-surface'))}
                          style={{ fontFamily: "'JetBrains Mono', monospace" }}
                        >
                          {g.home_score}-{g.away_score}
                        </span>
                      ) : null}
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
