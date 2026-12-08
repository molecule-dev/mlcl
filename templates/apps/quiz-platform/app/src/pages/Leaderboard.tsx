import { useCallback, useEffect, useState } from 'react'

import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { type LeaderboardEntry, LeaderboardRow } from '../components/LeaderboardRow.js'

interface AuthUser {
  id: string
  username?: string
  name?: string
  email?: string
}

interface GlobalRow {
  user_id: string
  nickname?: string
  username?: string
  total_score?: number
  best_score?: number
  score?: number
}

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in (res as object)) {
    return (res as { data: T }).data
  }
  return res as T
}

function rowToEntry(row: GlobalRow, rank: number, currentUserId?: string): LeaderboardEntry {
  const display = row.nickname ?? row.username ?? `Player ${rank}`
  return {
    rank,
    username: row.user_id,
    displayName: display,
    avatarSeed: row.user_id,
    score: Number(row.total_score ?? row.best_score ?? row.score ?? 0),
    streakDays: 0,
    isCurrentUser: row.user_id === currentUserId,
  }
}

export function Leaderboard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<AuthUser>()
  const [entries, setEntries] = useState<LeaderboardEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(false)
    try {
      const res = await http.get('/api/leaderboard/global')
      const list = unwrap<GlobalRow[]>(res) ?? []
      const mapped = (Array.isArray(list) ? list : []).map((row, i) =>
        rowToEntry(row, i + 1, user?.id),
      )
      setEntries(mapped)
    } catch (_error) {
      // Failed fetch must not render as an empty board — surface a banner.
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [http, user])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const podium = entries.slice(0, 3)
  const rest = entries.slice(3)

  return (
    <div className={cm.cn(cm.stack(8), cm.sp('py', 8))} data-testid="leaderboard">
      <header
        className={cm.cn(
          cm.flex({ align: 'end', justify: 'between' }),
          cm.flexWrap('wrap'),
          cm.gap(4),
        )}
      >
        <div>
          <span
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontWeight('black'),
              cm.textColor('primary'),
            )}
          >
            {t('leaderboard.eyebrow', {}, { defaultValue: 'Leaderboard' })}
          </span>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.sp('mt', 1),
            )}
          >
            {t('leaderboard.title', {}, { defaultValue: 'Top quizmasters' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.sp('mt', 2),
              cm.maxW('md'),
            )}
          >
            {t(
              'leaderboard.subhead',
              {},
              {
                defaultValue:
                  'Aggregate score across every quiz session you have played. Climb by playing more.',
              },
            )}
          </p>
        </div>
      </header>

      {loading ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : error ? (
        <LoadErrorBanner
          onRetry={refresh}
          message={t(
            'common.loadError',
            {},
            { defaultValue: 'Something went wrong loading this content.' },
          )}
        />
      ) : entries.length === 0 ? (
        <div
          className={cm.cn(
            cm.sp('p', 12),
            cm.textCenter,
            cm.cornerRadius('3xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('4xl'),
              cm.textColor('primary'),
              cm.sp('mb', 3),
              cm.display('inline-block'),
            )}
          >
            leaderboard
          </span>
          <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('base'), cm.sp('mb', 1))}>
            {t(
              'leaderboard.empty.title',
              {},
              { defaultValue: 'No plays on the board yet — be the first.' },
            )}
          </p>
          <p className={cm.cn(cm.textSize('sm'))}>
            {t(
              'leaderboard.empty.body',
              {},
              { defaultValue: 'Play a quiz to put your score on the global leaderboard.' },
            )}
          </p>
        </div>
      ) : (
        <>
          {podium.length > 0 ? (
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
                cm.shadowColor('primary', 30),
                cm.sp('p', 10),
              )}
            >
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('right', -24),
                  cm.offset('bottom', -24),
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
                  cm.offset('left', -20),
                  cm.offset('top', -20),
                  cm.w(72),
                  cm.h(72),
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
                  cm.flex({ align: 'end', justify: 'center', gap: 6 }),
                  cm.flexWrap('wrap'),
                )}
              >
                {podium.map((p, i) => {
                  const heightCls = i === 0 ? cm.h(44) : i === 1 ? cm.h(36) : cm.h(32)
                  const order = i === 0 ? cm.order(2) : i === 1 ? cm.order(1) : cm.order(3)
                  const medal =
                    i === 0
                      ? cm.cn(cm.bgColor('amber-400'), cm.textColor('amber-950'))
                      : i === 1
                        ? cm.cn(cm.bgColor('border'), cm.textColor('foreground'))
                        : cm.cn(cm.bgColor('amber-700'), cm.textColor('amber-50'))
                  return (
                    <div
                      key={p.username}
                      className={cm.cn(
                        order,
                        cm.display('flex'),
                        cm.flexDirection('col'),
                        cm.alignItems('center'),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.w(16),
                          cm.h(16),
                          cm.cornerRadius('full'),
                          cm.ring(4),
                          cm.ringColor('white', 30),
                          cm.bgColor('amber-400'),
                          cm.textColor('amber-950'),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          cm.textSize('2xl'),
                          cm.fontWeight('extrabold'),
                          cm.sp('mb', 3),
                        )}
                        aria-hidden="true"
                      >
                        {p.displayName.slice(0, 1).toUpperCase()}
                      </div>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('extrabold'),
                          cm.textAlign('center'),
                          cm.sp('mb', 1),
                        )}
                      >
                        {p.displayName}
                      </p>
                      <div
                        className={cm.cn(
                          cm.w(32),
                          cm.cornerRadius('2xl', 'top'),
                          cm.display('flex'),
                          cm.flexDirection('col'),
                          cm.alignItems('center'),
                          cm.justifyContent('end'),
                          cm.sp('p', 3),
                          cm.backdropBlur('md'),
                          cm.bgColor('surface', 10),
                          cm.borderWidth(),
                          cm.borderColor('surface', undefined, 20),
                          heightCls,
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
                            cm.sp('mb', 2),
                            medal,
                          )}
                        >
                          {p.rank}
                        </span>
                        <p
                          className={cm.cn(
                            cm.fontWeight('extrabold'),
                            cm.textSize('2xl'),
                            cm.tabularNumbers,
                          )}
                        >
                          {p.score.toLocaleString()}
                        </p>
                        <p
                          className={cm.cn(
                            cm.textSize({ px: 10 }),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.opacity(80),
                          )}
                        >
                          {t('leaderboard.points', {}, { defaultValue: 'Points' })}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            </section>
          ) : null}

          {rest.length > 0 ? (
            <section
              className={cm.cn(
                cm.cornerRadius('3xl'),
                cm.bgColor('surface-container-lowest'),
                cm.borderWidth(),
                cm.borderColor('outline-variant', undefined, 20),
                cm.shadow('sm'),
                cm.sp('p', 6),
              )}
            >
              <div
                className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}
              >
                <h2
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                  )}
                >
                  {t('leaderboard.fullRanking', {}, { defaultValue: 'Full ranking' })}
                </h2>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.fontWeight('semibold'),
                  )}
                >
                  {t(
                    'leaderboard.totalPlayers',
                    { count: entries.length },
                    { defaultValue: '{{count}} ranked players' },
                  )}
                </span>
              </div>
              <div className={cm.stack(2)}>
                {rest.map((entry) => (
                  <LeaderboardRow key={`${entry.username}-${entry.rank}`} {...entry} />
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}
    </div>
  )
}

export default Leaderboard
