import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface LeaderboardResponse {
  date: string
  daily: {
    date: string
    players: number
    solves: number
    solvesByAttempt: Array<{ attempts: number; players: number }>
  }
  streakLeaders: Array<{
    rank: number
    name: string
    played: number
    wins: number
    currentStreak: number
    maxStreak: number
  }>
}

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in (res as object)) {
    return (res as { data: T }).data
  }
  return res as T
}

const MEDALS = ['🥇', '🥈', '🥉'] as const

/**
 * Private mini-league demo standings (the design's "Sunday Brunch Club").
 * Static sample data, like the seeded demo players on the global board —
 * the real group backend is not part of this template.
 */
const BRUNCH_LEAGUE = [
  { rank: 1, name: '@claire_b', score: '3 · 01:15', you: false, solving: false },
  { rank: 2, name: '@morning_thinker', score: '4 · 01:42', you: true, solving: false },
  { rank: 3, name: '@dad_crosswords', score: '4 · 02:30', you: false, solving: false },
  { rank: 4, name: '@timmy_t', score: '5 · 03:12', you: false, solving: false },
  { rank: 5, name: '@sophie_k', score: '', you: false, solving: true },
] as const

/**
 * Global stats: today's solve distribution (how the field fared, attempt by
 * attempt) beside the all-time streak leaders. Seeded demo players keep the
 * board alive on a fresh DB; real finishes join them as they happen.
 */
export function Leaderboard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [data, setData] = useState<LeaderboardResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [nudged, setNudged] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    http
      .get('/api/leaderboard')
      .then((res) => {
        if (!cancelled) setData(unwrap<LeaderboardResponse>(res))
      })
      .catch(() => {
        if (!cancelled)
          setError(
            t('leaderboard.loadError', {}, { defaultValue: 'Could not load the leaderboard.' }),
          )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const distribution: Record<string, number> = {}
  for (let i = 1; i <= 6; i++) {
    distribution[String(i)] =
      data?.daily.solvesByAttempt.find((bin) => bin.attempts === i)?.players ?? 0
  }
  const solveRate =
    data && data.daily.players > 0 ? Math.round((100 * data.daily.solves) / data.daily.players) : 0
  const maxBar = Math.max(1, ...Object.values(distribution))

  return (
    <section className={cm.cn(cm.container({ size: 'md' }), cm.sp('py', 10))}>
      <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'))}>
        {t('leaderboard.title', {}, { defaultValue: 'Leaderboard' })}
      </h1>
      <p
        className={cm.cn(
          cm.textSize('base'),
          cm.textColor('on-surface-variant'),
          cm.sp('mt', 1),
          cm.sp('mb', 6),
        )}
      >
        {t(
          'leaderboard.subhead',
          {},
          {
            defaultValue: 'How the field fared today, and who is holding the longest streaks.',
          },
        )}
      </p>

      {loading && (
        <span
          className={cm.spinner()}
          aria-label={t('common.loading', {}, { defaultValue: 'Loading' })}
        />
      )}
      {error && <p className={cm.alert({ variant: 'error' })}>{error}</p>}

      {data && (
        <div className={cm.cn(cm.grid({ cols: 2 }), cm.gap(6), cm.alignItems('start'))}>
          {/* Today's solve distribution */}
          <section
            className={cm.cn(cm.card(), cm.cardPadding('md'))}
            data-mol-id="daily-distribution"
          >
            <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
              {t('leaderboard.daily.title', {}, { defaultValue: 'Today’s solves' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 1),
                cm.sp('mb', 4),
              )}
            >
              {t(
                'leaderboard.daily.summary',
                { players: data.daily.players, solves: data.daily.solves, rate: solveRate },
                {
                  defaultValue: `${data.daily.players} players · ${data.daily.solves} solved · ${solveRate}% solve rate`,
                },
              )}
            </p>
            <div className={cm.cn(cm.flex({ direction: 'col', gap: 2 }))}>
              {Array.from({ length: 6 }, (_, i) => {
                const count = distribution[String(i + 1)]
                return (
                  <div key={i} className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.w(4),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {i + 1}
                    </span>
                    <div
                      className={cm.cn(
                        cm.flexFactor(1),
                        cm.h(6),
                        cm.bgColor('surface-container-high'),
                        cm.cornerRadius('default'),
                        cm.overflow('hidden'),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.h('full'),
                          cm.cornerRadius('default'),
                          cm.bgColor('secondary'),
                          cm.textColor('on-secondary'),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('end'),
                          cm.sp('px', 1.5),
                          cm.minW({ rem: 1.75 }),
                        )}
                        style={{ width: `${Math.max(10, (100 * count) / maxBar)}%` }}
                      >
                        <span className={cm.cn(cm.textSize('xs'), cm.fontWeight('bold'))}>
                          {count}
                        </span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          {/* Streak leaders */}
          <section className={cm.cn(cm.card(), cm.cardPadding('md'))} data-mol-id="streak-leaders">
            <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
              {t('leaderboard.streaks.title', {}, { defaultValue: 'Streak leaders' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
                cm.sp('mt', 1),
                cm.sp('mb', 4),
              )}
            >
              {t(
                'leaderboard.streaks.subhead',
                {},
                {
                  defaultValue: 'All-time longest win streaks.',
                },
              )}
            </p>
            {data.streakLeaders.length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'leaderboard.streaks.empty',
                  {},
                  {
                    defaultValue: 'No streaks yet — be the first.',
                  },
                )}
              </p>
            ) : (
              <ol className={cm.cn(cm.flex({ direction: 'col', gap: 2 }))}>
                {data.streakLeaders.map((leader) => (
                  <li
                    key={leader.rank}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-container-low'),
                    )}
                    data-mol-id={`streak-leader-${leader.rank}`}
                  >
                    <span className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
                      <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.w(6))}>
                        {MEDALS[leader.rank - 1] ?? leader.rank}
                      </span>
                      <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
                        {leader.name}
                      </span>
                    </span>
                    <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      🔥{' '}
                      {t(
                        'leaderboard.maxStreak',
                        { count: leader.maxStreak },
                        { defaultValue: `${leader.maxStreak} max` },
                      )}{' '}
                      ·{' '}
                      {t(
                        'leaderboard.currentStreak',
                        { count: leader.currentStreak },
                        { defaultValue: `${leader.currentStreak} now` },
                      )}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}

      {/* Private mini-league: demo group standings beside the global board. */}
      <section
        className={cm.cn(cm.card(), cm.cardPadding('md'), cm.sp('mt', 6))}
        data-mol-id="mini-league"
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 2 }),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.sp('pb', 3),
          )}
        >
          <div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('leaderboard.group.eyebrow', {}, { defaultValue: 'Private group' })}
            </p>
            <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
              {t('leaderboard.group.title', {}, { defaultValue: 'Sunday Brunch Club' })}
            </h2>
          </div>
          <span
            className={cm.cn(
              cm.badge({ variant: 'info' }),
              cm.fontWeight('semibold'),
              cm.whiteSpace('nowrap'),
            )}
          >
            {t(
              'leaderboard.group.members',
              { count: BRUNCH_LEAGUE.length },
              { defaultValue: '5 members' },
            )}
          </span>
        </div>
        <ol className={cm.cn(cm.flex({ direction: 'col', gap: 2 }), cm.sp('mt', 4))}>
          {BRUNCH_LEAGUE.map((member) => (
            <li
              key={member.name}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between', gap: 2 }),
                cm.cornerRadius('xl'),
                cm.sp('px', 3),
                cm.sp('py', 2),
                member.solving
                  ? cm.cn(
                      cm.borderWidth(),
                      cm.borderStyle('dashed'),
                      cm.borderColor('outline-variant'),
                      cm.bgColor('surface-container'),
                    )
                  : cm.bgColor('surface-container-low'),
              )}
            >
              <span className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.w(4),
                    member.rank === 1
                      ? cm.textColor('primary')
                      : cm.textColor('on-surface-variant'),
                  )}
                >
                  {member.rank}.
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    member.you ? cm.fontWeight('bold') : cm.fontWeight('medium'),
                    member.solving
                      ? cm.cn(cm.italic, cm.textColor('on-surface-variant'))
                      : cm.textColor('on-surface'),
                    cm.flex({ align: 'center', gap: 1 }),
                  )}
                >
                  {member.name}
                  {member.you && (
                    <span
                      className={cm.cn(
                        cm.badge({ variant: 'primary' }),
                        cm.sp('px', 1),
                        cm.sp('py', 0),
                        cm.textSize({ px: 9 }),
                        cm.fontWeight('bold'),
                        cm.textTransform('uppercase'),
                      )}
                    >
                      {t('leaderboard.group.you', {}, { defaultValue: 'You' })}
                    </span>
                  )}
                </span>
              </span>
              {member.solving ? (
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 1 }),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textColor('secondary'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.h(1.5),
                      cm.w(1.5),
                      cm.cornerRadius('full'),
                      cm.bgColor('secondary'),
                      cm.animation('pulse'),
                    )}
                  />
                  {t('leaderboard.group.solvingNow', {}, { defaultValue: 'Solving now…' })}
                </span>
              ) : (
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.fontFamily('mono'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {member.score}
                </span>
              )}
            </li>
          ))}
        </ol>
        <div
          className={cm.cn(
            cm.grid({ cols: 2 }),
            cm.gap(2),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.sp('pt', 3),
            cm.sp('mt', 4),
          )}
        >
          <button
            type="button"
            onClick={() => setNudged(true)}
            disabled={nudged}
            className={cm.button({ variant: 'outline', color: 'secondary', size: 'sm' })}
            data-mol-id="mini-league-nudge"
          >
            {nudged
              ? t('leaderboard.group.nudged', {}, { defaultValue: 'Nudged!' })
              : t('leaderboard.group.nudge', {}, { defaultValue: 'Nudge the group' })}
          </button>
          <button
            type="button"
            onClick={() => {
              const text = [
                t('leaderboard.group.title', {}, { defaultValue: 'Sunday Brunch Club' }),
                ...BRUNCH_LEAGUE.map(
                  (m) => `${m.rank}. ${m.name}${m.score ? ` — ${m.score}` : ' — solving…'}`,
                ),
              ].join('\n')
              void copyTextWithFallback(text).then((copied) => {
                if (!copied) return
                setCopied(true)
              })
            }}
            className={cm.button({ variant: 'ghost', color: 'secondary', size: 'sm' })}
            data-mol-id="mini-league-copy"
          >
            {copied
              ? t('leaderboard.group.copied', {}, { defaultValue: 'Scores copied' })
              : t('leaderboard.group.copyScores', {}, { defaultValue: 'Copy scores' })}
          </button>
        </div>
      </section>

      <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.sp('mt', 8))}>
        <Link
          to="/play"
          className={cm.button({ variant: 'solid', color: 'primary', size: 'md' })}
          data-mol-id="leaderboard-play-link"
        >
          {t('stats.playToday', {}, { defaultValue: 'Play today’s puzzle' })}
        </Link>
        <Link
          to="/stats"
          className={cm.button({ variant: 'outline', color: 'secondary', size: 'md' })}
          data-mol-id="leaderboard-stats-link"
        >
          {t('nav.stats', {}, { defaultValue: 'Stats' })}
        </Link>
      </div>
    </section>
  )
}

export default Leaderboard
