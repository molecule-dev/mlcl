import { getLogger } from '@molecule/api-bond'
import { findById } from '@molecule/api-database'
import { consume } from '@molecule/api-rate-limit'
import { broadcast, type JoinGuard, type MessageHandler, sendTo } from '@molecule/api-realtime'

import { verifiedUserId } from './handshake-session.js'

/**
 * The live room's realtime contract — ONE place for every room and event name.
 * `app/hooks/useLiveRoom.ts` and `app/components/LiveRoom.tsx` spell the same
 * strings; a mismatch is a silent no-op (no error, nothing arrives).
 *
 * Room: `live:<live_rooms.id>`. Client → server: `reaction` `{ reaction }`.
 * Server → room: `reaction` `{ reaction, userId, name, at }` and
 * `announcement` (the stored row). Server → one client: `live:slow-down`
 * `{ retryAfter }`.
 */
export const liveRoomName = (roomId: string): string => `live:${roomId}`
const LIVE_ROOM = /^live:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

/** Reaction KEYS the server accepts. The browser maps each key to its glyph. */
export const REACTIONS = ['like', 'love', 'laugh', 'celebrate', 'clap', 'wow'] as const
type Reaction = (typeof REACTIONS)[number]
const isReaction = (value: unknown): value is Reaction =>
  typeof value === 'string' && (REACTIONS as readonly string[]).includes(value)

/**
 * A `live_rooms` row (see the README migration). A `type` (not an `interface`)
 * so it is assignable to the `Record<string, unknown>` that `create()` takes.
 */
export type LiveRoomRow = {
  id: string
  host_user_id: string
  title: string
  created_at: string
}

const logger = getLogger()

/**
 * Who is behind each socket. A ws `onMessage` handler only receives the
 * transport's `clientId` — never a user — so the identity is recorded when the
 * join guard verifies the handshake, and dropped on disconnect. Never accept a
 * `userId` inside a message payload: the client can write anything there.
 */
const identities = new Map<string, { userId: string; name: string }>()

/**
 * Join guard: only `live:<uuid>` rooms that exist, only for a verified user.
 *
 * Checking that the room EXISTS matters on ws: a protocol room is created on
 * first join, so an unchecked guard lets any client create unlimited rooms by
 * name. For PRIVATE rooms add the membership check here too, mirroring
 * whatever the HTTP read of that room requires.
 */
export const authorizeLiveJoin: JoinGuard = async ({ clientId, room, auth, headers }) => {
  const match = LIVE_ROOM.exec(room)
  if (!match) return false
  const userId = await verifiedUserId(auth, headers)
  if (!userId) return false
  const liveRoom = await findById<LiveRoomRow>('live_rooms', match[1])
  if (!liveRoom) return false
  const user = await findById<{ name?: string | null; username?: string | null }>('users', userId)
  identities.set(clientId, { userId, name: user?.name || user?.username || '' })
  return true
}

/**
 * Broadcast to a live room, reporting whether anyone received it.
 *
 * The ws bond THROWS `Room "<name>" does not exist` when nobody has joined the
 * room right now (a protocol room disappears with its last member). That is
 * "no audience", not a server error — callers persist first, then push.
 *
 * @param roomId - The `live_rooms.id`.
 * @param event - The event name every client listens for.
 * @param data - The JSON payload.
 * @returns True when the room had members to deliver to.
 */
export async function broadcastToLiveRoom(
  roomId: string,
  event: string,
  data: unknown,
): Promise<boolean> {
  try {
    await broadcast(liveRoomName(roomId), event, data)
    return true
  } catch (error) {
    logger.debug('Live room broadcast had no audience', { roomId, event, error })
    return false
  }
}

/** Handle one client → server reaction: validate, rate-limit, fan out. */
async function onReaction(room: string, clientId: string, data: unknown): Promise<void> {
  const who = identities.get(clientId)
  if (!who) return // joined before this process restarted, or never verified
  const reaction =
    typeof data === 'object' && data !== null ? (data as { reaction?: unknown }).reaction : null
  if (!isReaction(reaction)) return
  // Per USER, not per socket: ten open tabs must not mean ten times the flood.
  const limit = await consume(`live-reaction:${who.userId}`, 1, { windowMs: 10_000, max: 20 })
  if (!limit.allowed) {
    await sendTo(clientId, 'live:slow-down', { retryAfter: limit.retryAfter ?? 10 }).catch(
      () => undefined, // the socket closed meanwhile
    )
    return
  }
  await broadcast(room, 'reaction', {
    reaction,
    userId: who.userId,
    name: who.name,
    at: new Date().toISOString(),
  })
}

/**
 * `onMessage` handler for every frame a client sends into a joined room.
 *
 * The ws bond only dispatches frames for rooms the client JOINED (the join
 * guard already ran), so `room` is authorized; the payload is not — validate
 * every field. Handlers are synchronous callbacks: run the async work and log
 * its failure, never let a rejection escape (an unhandled rejection can crash
 * the API process).
 */
export const handleLiveMessage: MessageHandler = (room, clientId, event, data) => {
  if (!LIVE_ROOM.test(room)) return
  if (event !== 'reaction') return // unknown events (and the client keepalive) are ignored
  onReaction(room, clientId, data).catch((error: unknown) => {
    logger.warn('Live reaction failed', { room, error })
  })
}

/** `onDisconnection` handler: forget the socket's identity. */
export function forgetLiveClient(clientId: string): void {
  identities.delete(clientId)
}
