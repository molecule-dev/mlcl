import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { copyTextWithFallback } from '@molecule/app-clipboard'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import type { RealtimeConnection } from '@molecule/app-realtime'
import { getClassMap } from '@molecule/app-ui'

import { JoinCodeHero, type LobbyPlayer } from '../components/JoinCodeHero.js'
import { SparqLogo } from '../components/SparqLogo.js'
import { getRealtimeConnection } from '../lib/realtime.js'

interface SessionRow {
  id: string
  quiz_id: string
  host_id: string
  join_code: string
  status: string
}

interface ParticipantRow {
  id: string
  user_id: string
  nickname: string
}

const RULES = [
  {
    glyph: 'speed',
    title: 'Faster = more points',
    body: 'Answer in the first 5 seconds for a 2x time bonus.',
  },
  {
    glyph: 'local_fire_department',
    title: 'Streak multiplier',
    body: 'Three correct in a row triggers a +20% streak boost.',
  },
  {
    glyph: 'flag',
    title: 'No skips',
    body: 'Once a question starts, the timer ticks for everyone.',
  },
]

function unwrap<T>(res: unknown): T {
  if (res && typeof res === 'object' && 'data' in (res as object)) {
    return (res as { data: T }).data
  }
  return res as T
}

export function HostLobby() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { id: quizId } = useParams<{ id: string }>()
  const http = useHttpClient()
  const [session, setSession] = useState<SessionRow | null>(null)
  const [players, setPlayers] = useState<LobbyPlayer[]>([])
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(true)
  const [starting, setStarting] = useState(false)
  const [copied, setCopied] = useState(false)
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const fetchPlayers = useCallback(
    async (sessionId: string) => {
      try {
        const res = await http.get(`/api/leaderboard/session/${sessionId}`)
        const list = unwrap<ParticipantRow[]>(res) ?? []
        setPlayers(
          (Array.isArray(list) ? list : []).map((p) => ({
            id: p.id,
            name: p.nickname,
            avatarSeed: p.user_id,
          })),
        )
      } catch (_error) {
        // Polling failure is silent; next tick will retry
      }
    },
    [http],
  )

  const setup = useCallback(async () => {
    if (!quizId) return
    setCreating(true)
    setError(null)
    try {
      const res = await http.post('/api/sessions', { quiz_id: quizId })
      const created = unwrap<SessionRow>(res)
      if (!created?.id) {
        setError(t('hostLobby.error', {}, { defaultValue: 'Could not create the lobby.' }))
        return
      }
      try {
        await http.post(`/api/sessions/${created.id}/join`, { nickname: 'Host' })
      } catch (_error) {
        // Host may already be in another session — join failure is safe to ignore
      }
      setSession(created)
      await fetchPlayers(created.id)
    } catch (err) {
      setError(t('hostLobby.error', {}, { defaultValue: 'Could not create the lobby.' }))
      console.error(err)
    } finally {
      setCreating(false)
    }
  }, [http, quizId, fetchPlayers, t])

  useEffect(() => {
    void setup()
  }, [setup])

  // Live lobby: a joining player appears instantly via the session room's
  // `player-joined` event (was a 2.5 s poll). The refetch stays the handler so
  // the player list shape matches the initial load. A SLOW 20 s poll remains as a
  // reconnect safety net if the socket drops. Server: api/src/handlers/sessions.ts.
  useEffect(() => {
    if (!session) return
    const sessionId = session.id
    let active = true
    let connection: RealtimeConnection | null = null
    const onPlayerJoined = () => {
      void fetchPlayers(sessionId)
    }

    getRealtimeConnection()
      .then((conn) => {
        if (!active) return
        connection = conn
        conn.on('player-joined', onPlayerJoined)
        return conn.joinRoom(`session:${sessionId}`)
      })
      .catch(() => {
        // Realtime is best-effort; the slow poll below still refreshes the lobby.
      })

    pollingRef.current = setInterval(() => {
      void fetchPlayers(sessionId)
    }, 20000)

    return () => {
      active = false
      if (pollingRef.current) clearInterval(pollingRef.current)
      if (connection) {
        connection.off('player-joined', onPlayerJoined)
        connection.leaveRoom(`session:${sessionId}`).catch(() => {})
      }
    }
  }, [session, fetchPlayers])

  async function handleStart() {
    if (!session) return
    setStarting(true)
    try {
      await http.post(`/api/sessions/${session.id}/start`, {})
      navigate(`/quiz/${quizId}/play?sessionId=${session.id}`)
    } catch (_error) {
      // Start failed; error shown in UI via setError below
      setStarting(false)
      setError(t('hostLobby.startError', {}, { defaultValue: 'Could not start the game.' }))
    }
  }

  async function handleCopy() {
    if (!session) return
    if (await copyTextWithFallback(session.join_code)) {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  if (creating || !session) {
    return (
      <div
        className={cm.cn(
          cm.minH('screen'),
          cm.bgColor({ var: '--quiz-gradient-from' }),
          cm.textColor('white'),
          cm.antialiased,
          cm.flex({ align: 'center', justify: 'center' }),
        )}
      >
        <div className={cm.cn(cm.textCenter)}>
          {error ? (
            <div>
              <p className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'), cm.sp('mb', 4))}>
                {error}
              </p>
              <button
                type="button"
                onClick={() => navigate(`/quiz/${quizId}`)}
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 2),
                  cm.cornerRadius('xl'),
                  cm.bgColor('amber-400'),
                  cm.textColor('amber-950'),
                  cm.textSize('xs'),
                  cm.fontWeight('extrabold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('hostLobby.back', {}, { defaultValue: 'Back to quiz' })}
              </button>
            </div>
          ) : (
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.opacity(80),
              )}
            >
              {t('hostLobby.creating', {}, { defaultValue: 'Spinning up your lobby…' })}
            </p>
          )}
        </div>
      </div>
    )
  }

  const joinUrl = `${typeof window !== 'undefined' ? window.location.origin : 'sparq.live'}/play?code=${session.join_code}`

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor({ var: '--quiz-gradient-from' }),
        cm.textColor('white'),
        cm.antialiased,
      )}
      data-testid="host-lobby"
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.sp('py', 5),
        )}
      >
        <SparqLogo size="sm" variant="onPrimary" />
        <button
          type="button"
          onClick={() => navigate(`/quiz/${quizId}`)}
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('semibold'),
            cm.textColor('white', 80),
            cm.when({ on: 'hover' }).textColor('white'),
          )}
        >
          {t('hostLobby.exit', {}, { defaultValue: 'Cancel lobby' })}
        </button>
      </header>

      <main
        className={cm.cn(
          cm.maxW('2xl'),
          cm.sp('mx', 'auto'),
          cm.sp('px', 8),
          cm.sp('py', 6),
          cm.stack(8),
        )}
      >
        <JoinCodeHero
          joinCode={session.join_code}
          joinUrl={joinUrl}
          players={players}
          maxPlayers={20}
          onStart={() => void handleStart()}
          onCopy={() => void handleCopy()}
        />

        {copied ? (
          <p
            className={cm.cn(cm.textColor('amber-200'), cm.textSize('xs'), cm.fontWeight('bold'))}
            data-testid="copied"
          >
            {t('hostLobby.copied', {}, { defaultValue: 'Join code copied to clipboard.' })}
          </p>
        ) : null}
        {starting ? (
          <p className={cm.cn(cm.textColor('amber-200'), cm.textSize('xs'), cm.fontWeight('bold'))}>
            {t('hostLobby.starting', {}, { defaultValue: 'Starting the spark…' })}
          </p>
        ) : null}

        <section
          className={cm.cn(cm.grid({ cols: 1, gap: 'lg' }), cm.when({ from: 'lg' }).gridColumns(3))}
        >
          <div
            className={cm.cn(
              cm.when({ from: 'lg' }).columnSpan(2),
              cm.cornerRadius('3xl'),
              cm.bgColor('surface', 5),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 10),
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
                {t('hostLobby.players.title', {}, { defaultValue: 'Players in the lobby' })}
              </h2>
              <span
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.sp('px', 2.5),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.bgColor('emerald-500', 20),
                  cm.textColor('emerald-200'),
                  cm.borderWidth(),
                  cm.borderColor('emerald-300', undefined, 30),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
                data-testid="player-count"
              >
                <span
                  className={cm.cn(
                    cm.w(1.5),
                    cm.h(1.5),
                    cm.cornerRadius('full'),
                    cm.bgColor('emerald-300'),
                    cm.animation('pulse'),
                  )}
                />
                {t(
                  'hostLobby.players.count',
                  { count: players.length },
                  { defaultValue: '{{count}} live' },
                )}
              </span>
            </div>
            {players.length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 70))}>
                {t(
                  'hostLobby.players.waiting',
                  { code: session.join_code },
                  {
                    defaultValue: 'Waiting for players. Share code {{code}} so they can join.',
                  },
                )}
              </p>
            ) : (
              <ul
                className={cm.cn(
                  cm.grid({ cols: 2, gap: 'sm' }),
                  cm.when({ from: 'sm' }).gridColumns(3),
                )}
                data-testid="player-list"
              >
                {players.map((p) => (
                  <li
                    key={p.id}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 3 }),
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface', 10),
                      cm.borderWidth(),
                      cm.borderColor('surface', undefined, 10),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.w(9),
                        cm.h(9),
                        cm.cornerRadius('full'),
                        cm.bgColor('amber-400'),
                        cm.textColor('amber-950'),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.fontWeight('black'),
                        cm.textSize('sm'),
                      )}
                      aria-hidden="true"
                    >
                      {p.name.slice(0, 1).toUpperCase()}
                    </span>
                    <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>
                      {p.name}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <aside
            className={cm.cn(
              cm.cornerRadius('3xl'),
              cm.bgColor('surface', 5),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 10),
              cm.sp('p', 6),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mb', 4),
              )}
            >
              {t('hostLobby.rules.title', {}, { defaultValue: 'House rules' })}
            </h2>
            <ul className={cm.cn(cm.spaceBetween(4, 'vertical'))}>
              {RULES.map((rule) => (
                <li key={rule.glyph} className={cm.cn(cm.flex({ align: 'start', gap: 3 }))}>
                  <span
                    className={cm.cn(
                      cm.w(9),
                      cm.h(9),
                      cm.cornerRadius('xl'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.bgColor('amber-400', 20),
                      cm.textColor('amber-200'),
                      cm.flexShrink(0),
                    )}
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined">{rule.glyph}</span>
                  </span>
                  <div>
                    <p className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'))}>
                      {t(`hostLobby.rules.${rule.glyph}.title`, {}, { defaultValue: rule.title })}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('white', 70),
                        cm.sp('mt', 0.5),
                      )}
                    >
                      {t(`hostLobby.rules.${rule.glyph}.body`, {}, { defaultValue: rule.body })}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </aside>
        </section>
      </main>
    </div>
  )
}

export default HostLobby
