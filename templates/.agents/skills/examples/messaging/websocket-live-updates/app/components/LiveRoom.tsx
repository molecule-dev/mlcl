import { type FormEvent, type ReactElement, useCallback, useEffect, useRef, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { useLiveRoom } from '../hooks/useLiveRoom.js'

/**
 * Reaction keys — MUST equal `REACTIONS` in `api/lib/live-rooms.ts`. The wire
 * carries the KEY; the glyph is chosen here, so the server validates a short
 * allowlist instead of arbitrary text.
 */
const REACTIONS = ['like', 'love', 'laugh', 'celebrate', 'clap', 'wow'] as const
type Reaction = (typeof REACTIONS)[number]
const GLYPHS: Record<Reaction, string> = {
  like: String.fromCodePoint(0x1f44d), // thumbs up
  love: String.fromCodePoint(0x2764, 0xfe0f), // red heart
  laugh: String.fromCodePoint(0x1f602), // tears of joy
  celebrate: String.fromCodePoint(0x1f389), // party popper
  clap: String.fromCodePoint(0x1f44f), // clapping hands
  wow: String.fromCodePoint(0x1f62e), // open mouth
}
/** English fallbacks for each button's accessible name (`liveRoom.reaction.<key>`). */
const LABELS: Record<Reaction, string> = {
  like: 'Like',
  love: 'Love',
  laugh: 'Haha',
  celebrate: 'Celebrate',
  clap: 'Applause',
  wow: 'Wow',
}
const isReaction = (value: unknown): value is Reaction =>
  typeof value === 'string' && (REACTIONS as readonly string[]).includes(value)

interface Announcement {
  id: string
  body: string
  created_at: string
}

interface RoomInfo {
  room: { id: string; title: string }
  isHost: boolean
  announcements: Announcement[]
}

/** One reaction on screen: `key` is local, so two identical reactions both render. */
interface ShownReaction {
  key: number
  reaction: Reaction
  name: string
}

/** Reactions kept on screen — a busy room sends hundreds a minute. */
const MAX_SHOWN = 24

/** Parse an announcement from untrusted JSON (a frame or a response), or null. */
function toAnnouncement(value: unknown): Announcement | null {
  if (typeof value !== 'object' || value === null) return null
  const v = value as Partial<Record<keyof Announcement, unknown>>
  if (typeof v.id !== 'string' || typeof v.body !== 'string' || typeof v.created_at !== 'string') {
    return null
  }
  return { id: v.id, body: v.body, created_at: v.created_at }
}

/** Newest first, deduped by id (the poster gets its own announcement back over the socket). */
function mergeAnnouncements(current: Announcement[], incoming: Announcement[]): Announcement[] {
  const byId = new Map(current.map((a) => [a.id, a]))
  for (const a of incoming) byId.set(a.id, a)
  return [...byId.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 50)
}

const cm = getClassMap()

/**
 * A live room: everyone sees the viewer count and every reaction as it
 * happens; the host posts announcements that reach every open tab at once.
 *
 * Reactions travel over the WebSocket in BOTH directions (client →
 * `molecule:room-send` → server validates + rate-limits → `broadcast` to the
 * room). Announcements are written over HTTP (stored, host-only) and pushed
 * over the socket.
 */
export function LiveRoom({ roomId }: { roomId: string }): ReactElement {
  const { t } = useTranslation()
  const http = useHttpClient()
  const [info, setInfo] = useState<RoomInfo | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [shown, setShown] = useState<ShownReaction[]>([])
  const [slowDown, setSlowDown] = useState(false)
  const [draft, setDraft] = useState('')
  const [posting, setPosting] = useState(false)
  const [postFailed, setPostFailed] = useState(false)
  const nextKey = useRef(0)
  const slowDownTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const load = useCallback(async (): Promise<void> => {
    try {
      const res = await http.get<RoomInfo>(`/api/live-rooms/${encodeURIComponent(roomId)}`)
      const body = res.data
      if (!body || typeof body !== 'object' || !body.room) throw new Error('not a live room')
      setInfo(body)
      setLoadFailed(false)
      const stored = Array.isArray(body.announcements) ? body.announcements : []
      // Merge: an announcement pushed while this request was in flight must stay.
      setAnnouncements((prev) =>
        mergeAnnouncements(
          prev,
          stored.map(toAnnouncement).filter((a): a is Announcement => a !== null),
        ),
      )
    } catch (_error) {
      setLoadFailed(true)
    }
  }, [http, roomId])

  useEffect(() => {
    setInfo(null)
    setAnnouncements([])
    setShown([])
    void load()
  }, [load])

  useEffect(
    () => () => {
      if (slowDownTimer.current) clearTimeout(slowDownTimer.current)
    },
    [],
  )

  const live = useLiveRoom(roomId, {
    reaction: (data) => {
      if (typeof data !== 'object' || data === null) return
      const { reaction, name } = data as { reaction?: unknown; name?: unknown }
      if (!isReaction(reaction)) return
      const entry: ShownReaction = {
        key: nextKey.current++,
        reaction,
        name: typeof name === 'string' ? name : '',
      }
      setShown((prev) => [...prev, entry].slice(-MAX_SHOWN))
    },
    announcement: (data) => {
      const a = toAnnouncement(data)
      if (a) setAnnouncements((prev) => mergeAnnouncements(prev, [a]))
    },
    // The server's rate limit said no: pause the buttons for `retryAfter` seconds.
    'live:slow-down': (data) => {
      const retryAfter = Number((data as { retryAfter?: unknown } | null)?.retryAfter)
      const seconds = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter, 60) : 10
      setSlowDown(true)
      if (slowDownTimer.current) clearTimeout(slowDownTimer.current)
      slowDownTimer.current = setTimeout(() => setSlowDown(false), seconds * 1000)
    },
  })

  async function postAnnouncement(e: FormEvent): Promise<void> {
    e.preventDefault()
    const body = draft.trim()
    if (!body || posting) return
    setPosting(true)
    setPostFailed(false)
    try {
      const res = await http.post<{ announcement?: unknown }>(
        `/api/live-rooms/${encodeURIComponent(roomId)}/announcements`,
        { body },
      )
      const a = toAnnouncement(res.data?.announcement)
      if (a) setAnnouncements((prev) => mergeAnnouncements(prev, [a]))
      setDraft((current) => (current.trim() === body ? '' : current))
    } catch (_error) {
      setPostFailed(true)
    } finally {
      setPosting(false)
    }
  }

  if (!info) {
    return (
      <div className={cm.flex({ direction: 'col', align: 'center', gap: 'sm' })}>
        {loadFailed ? (
          <>
            <p role="alert" className={cm.textSize('sm')}>
              {t('liveRoom.loadFailed', undefined, { defaultValue: 'Could not load this room.' })}
            </p>
            <button
              type="button"
              onClick={() => void load()}
              className={cm.button({ variant: 'ghost', size: 'sm' })}
            >
              {t('liveRoom.retry', undefined, { defaultValue: 'Try again' })}
            </button>
          </>
        ) : (
          <p className={cm.textSize('sm')}>
            {t('liveRoom.loading', undefined, { defaultValue: 'Loading…' })}
          </p>
        )}
      </div>
    )
  }

  return (
    <section className={cm.flex({ direction: 'col', gap: 'md' })} data-mol-id="live-room">
      <header className={cm.flex({ direction: 'row', align: 'center', justify: 'between' })}>
        <h1 className={cm.cn(cm.textSize('xl'), cm.fontWeight('semibold'))}>{info.room.title}</h1>
        <div className={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
          {live.joined ? (
            <span className={cm.badge({ variant: 'success' })}>
              {t(
                'liveRoom.viewers',
                { count: live.viewers },
                { defaultValue: '{{count}} watching' },
              )}
            </span>
          ) : live.denied ? (
            <>
              <span className={cm.badge({ variant: 'error' })}>
                {t('liveRoom.denied', undefined, { defaultValue: 'Not connected' })}
              </span>
              <button
                type="button"
                onClick={live.retry}
                className={cm.button({ variant: 'ghost', size: 'sm' })}
              >
                {t('liveRoom.reconnect', undefined, { defaultValue: 'Reconnect' })}
              </button>
            </>
          ) : (
            <span className={cm.badge({ variant: 'warning' })} role="status">
              {live.status === 'reconnecting'
                ? t('liveRoom.reconnecting', undefined, { defaultValue: 'Reconnecting…' })
                : t('liveRoom.connecting', undefined, { defaultValue: 'Connecting…' })}
            </span>
          )}
        </div>
      </header>

      <div className={cm.flex({ direction: 'row', gap: 'sm', wrap: 'wrap' })} role="group">
        {REACTIONS.map((reaction) => (
          <button
            key={reaction}
            type="button"
            disabled={!live.joined || slowDown}
            onClick={() => live.send('reaction', { reaction })}
            aria-label={t(`liveRoom.reaction.${reaction}`, undefined, {
              defaultValue: LABELS[reaction],
            })}
            className={cm.button({ variant: 'outline', size: 'sm' })}
          >
            {GLYPHS[reaction]}
          </button>
        ))}
      </div>
      {slowDown ? (
        <p role="status" className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
          {t('liveRoom.slowDown', undefined, {
            defaultValue: 'Slow down — try again in a moment.',
          })}
        </p>
      ) : null}

      <ul className={cm.flex({ direction: 'row', gap: 'xs', wrap: 'wrap' })} aria-live="polite">
        {shown.map((r) => (
          <li key={r.key} title={r.name} className={cm.textSize('lg')}>
            {GLYPHS[r.reaction]}
          </li>
        ))}
      </ul>

      {info.isHost ? (
        <form onSubmit={postAnnouncement} className={cm.flex({ direction: 'row', gap: 'sm' })}>
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={280}
            aria-label={t('liveRoom.announceLabel', undefined, { defaultValue: 'Announcement' })}
            placeholder={t('liveRoom.announcePlaceholder', undefined, {
              defaultValue: 'Tell everyone in the room…',
            })}
            className={cm.cn(cm.flex1, cm.input())}
          />
          <button type="submit" disabled={posting} className={cm.button()}>
            {t('liveRoom.announce', undefined, { defaultValue: 'Announce' })}
          </button>
        </form>
      ) : null}
      {postFailed ? (
        <p role="alert" className={cm.textError}>
          {t('liveRoom.announceFailed', undefined, {
            defaultValue: 'The announcement was not posted — try again.',
          })}
        </p>
      ) : null}

      <ul className={cm.flex({ direction: 'col', gap: 'sm' })}>
        {announcements.map((a) => (
          <li key={a.id} className={cm.cn(cm.card(), cm.sp('p', 3))}>
            <p className={cm.textSize('sm')}>{a.body}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
