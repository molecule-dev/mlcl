import { randomUUID } from 'node:crypto'

import { getLogger } from '@molecule/api-bond'
import { create, findById, findMany, findOne, updateById } from '@molecule/api-database'
import { createMeetingToken, createRoom, deleteRoom, getRoom } from '@molecule/api-video-rooms'

/**
 * A `video_calls` row (see the README migration). The app's own record of a
 * call: who hosts it, whether it is locked or ended. The provider room
 * (`room_name`) is disposable: it is created when someone joins and LiveKit
 * closes it once it has been empty for a while.
 *
 * A `type` (not an `interface`) so it is assignable to the
 * `Record<string, unknown>` that `create()` takes.
 */
export type VideoCallRow = {
  id: string
  host_user_id: string
  title: string
  room_name: string
  locked: boolean
  ended_at: string | null
  created_at: string
}

/** A `video_call_participants` row: one per user who has received a join token. */
export type VideoCallParticipantRow = {
  id: string
  call_id: string
  user_id: string
  display_name: string
  first_joined_at: string
  last_joined_at: string
}

/** What the browser needs to connect: the provider's `wss://` URL and a join token. */
export interface JoinCredentials {
  url: string
  token: string
  /** The participant identity inside the token: the verified user id. */
  identity: string
  /** When the token stops admitting NEW connections (an open call keeps running). */
  expiresAt: string
}

/** Most people in one call. The provider refuses joins past it. */
export const MAX_PARTICIPANTS = 12

/**
 * Join-token lifetime. A token is only checked when a client connects, so a
 * short TTL does not cut anyone off mid-call. It does bound how long a token
 * fetched before the host locked or ended the call can still be used.
 */
export const TOKEN_TTL_MS = 10 * 60_000

const logger = getLogger()

/** The provider room for a call. One room per call, derived from the call id. */
export const roomNameFor = (callId: string): string => `call-${callId}`

/**
 * The ONE access rule for a call, used by every route.
 *
 * The call id is a random UUID, so the link itself is the invitation: any
 * signed-in user who has it may join while the call is unlocked. Locking keeps
 * everyone who has already joined (they can rejoin after a dropped connection)
 * and turns new people away. The host always gets in. An ended call admits no
 * one; callers check `ended_at` themselves to answer 410 instead of 403.
 *
 * @param call - The stored call.
 * @param userId - The verified caller.
 * @param alreadyJoined - Whether the caller has a `video_call_participants` row.
 * @returns True when the caller may read the call and receive a join token.
 */
export function canJoinCall(call: VideoCallRow, userId: string, alreadyJoined: boolean): boolean {
  if (call.host_user_id === userId) return true
  return alreadyJoined || !call.locked
}

/**
 * Whether `userId` has joined this call before (received a token).
 *
 * @param callId - The `video_calls.id`.
 * @param userId - The verified caller.
 * @returns True when a participant row exists.
 */
export async function hasJoined(callId: string, userId: string): Promise<boolean> {
  const row = await findOne<VideoCallParticipantRow>('video_call_participants', [
    { field: 'call_id', operator: '=', value: callId },
    { field: 'user_id', operator: '=', value: userId },
  ])
  return row !== null
}

/**
 * Everyone who has joined the call, as `{ userId, name }`.
 *
 * The browser maps each provider participant's identity (the user id) to a
 * display name with this list. Names are never put in the token: the LiveKit
 * bond uses the token's `userName` as the participant IDENTITY, which must be
 * unique per room.
 *
 * @param callId - The `video_calls.id`.
 * @returns The participants, most recent joiners first.
 */
export async function listParticipants(
  callId: string,
): Promise<Array<{ userId: string; name: string }>> {
  const rows = await findMany<VideoCallParticipantRow>('video_call_participants', {
    where: [{ field: 'call_id', operator: '=', value: callId }],
    orderBy: [{ field: 'last_joined_at', direction: 'desc' }],
    limit: 100,
  })
  return rows.map((row) => ({ userId: row.user_id, name: row.display_name }))
}

/**
 * Make sure the provider room exists and return its joinable URL.
 *
 * Rooms are created HERE, at join time, not when the call is created: LiveKit
 * closes a room that stays empty past its empty timeout, so a room made at
 * creation time can be gone by the time the first person joins. `createRoom()`
 * also returns an OWNER token for whoever created the room. It is dropped here
 * on purpose: every caller gets its own token from {@link issueJoinToken}.
 *
 * @param call - The stored call.
 * @returns The provider's `wss://` URL for the room.
 */
async function ensureProviderRoom(call: VideoCallRow): Promise<string> {
  const existing = await getRoom(call.room_name)
  if (existing) return existing.url
  try {
    const created = await createRoom({
      name: call.room_name,
      // Always pass it. The core's default is 'public' (URL-joinable on Daily);
      // LiveKit rooms are token-gated and its bond THROWS on 'public'.
      privacy: 'private',
      maxParticipants: MAX_PARTICIPANTS,
    })
    return created.url
  } catch (error) {
    // Two people joining at once can both see "no room" and both create it.
    const raced = await getRoom(call.room_name)
    if (raced) return raced.url
    throw error
  }
}

/**
 * Record that `userId` joined: insert their participant row, or refresh its
 * name and last-joined time.
 *
 * @param callId - The `video_calls.id`.
 * @param userId - The verified caller.
 */
async function recordParticipant(callId: string, userId: string): Promise<void> {
  // The display name comes from the users table, never from the request body.
  const user = await findById<{ name?: string | null; username?: string | null }>('users', userId)
  const displayName = user?.name || user?.username || ''
  const now = new Date().toISOString()
  const where = [
    { field: 'call_id', operator: '=' as const, value: callId },
    { field: 'user_id', operator: '=' as const, value: userId },
  ]
  const existing = await findOne<VideoCallParticipantRow>('video_call_participants', where)
  if (existing) {
    await updateById('video_call_participants', existing.id, {
      display_name: displayName,
      last_joined_at: now,
    })
    return
  }
  const row: VideoCallParticipantRow = {
    id: randomUUID(),
    call_id: callId,
    user_id: userId,
    display_name: displayName,
    first_joined_at: now,
    last_joined_at: now,
  }
  try {
    await create<VideoCallParticipantRow>('video_call_participants', row)
  } catch (error) {
    // UNIQUE (call_id, user_id): the same user's second tab inserted first.
    if (!(await findOne<VideoCallParticipantRow>('video_call_participants', where))) throw error
  }
}

/**
 * Issue `userId` a short-lived join token for the call, scoped to its one room.
 *
 * - `userName` is the VERIFIED USER ID, not a display name. The LiveKit bond
 *   uses `userName` as the participant identity, and two participants with the
 *   same identity kick each other out (`DUPLICATE_IDENTITY`). Two users named
 *   "Alex" would otherwise keep disconnecting each other.
 * - `isOwner` (LiveKit `roomAdmin`) only for the host, decided by the stored
 *   row. Never from a flag in the request.
 *
 * Call {@link canJoinCall} first; this function does not authorize.
 *
 * @param call - The stored, authorized, not-ended call.
 * @param userId - The verified caller.
 * @returns The URL, token, identity and token expiry for the browser.
 */
export async function issueJoinToken(call: VideoCallRow, userId: string): Promise<JoinCredentials> {
  const url = await ensureProviderRoom(call)
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS)
  const token = await createMeetingToken(call.room_name, {
    userName: userId,
    isOwner: call.host_user_id === userId,
    expiresAt,
  })
  await recordParticipant(call.id, userId)
  return { url, token, identity: userId, expiresAt: expiresAt.toISOString() }
}

/**
 * Close the provider room. Everyone still connected is disconnected with
 * `ROOM_DELETED`, which the browser shows as "The host ended the call".
 *
 * `deleteRoom()` is idempotent, so retrying after a failure is safe.
 *
 * @param call - The stored call.
 * @returns True when the provider confirmed; false when it failed (logged).
 */
export async function closeProviderRoom(call: VideoCallRow): Promise<boolean> {
  try {
    await deleteRoom(call.room_name)
    return true
  } catch (error) {
    logger.warn('Closing the video room failed', { callId: call.id, error })
    return false
  }
}
