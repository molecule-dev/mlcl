import { modifyAwarenessUpdate } from 'y-protocols/awareness'
import * as Y from 'yjs'

import { getLogger } from '@molecule/api-bond'
import { findById, updateById } from '@molecule/api-database'
import { type JoinGuard, type MessageHandler, sendTo } from '@molecule/api-realtime'
import {
  createProvider,
  YJS_AWARENESS_EVENT,
  YJS_UPDATE_EVENT,
  type YjsOutboundMessage,
} from '@molecule/api-realtime-yjs'

import { verifiedUserId } from './handshake-session.js'

/**
 * Collaborative documents: the `@molecule/api-realtime-yjs` CRDT engine,
 * carried over the app's bonded `ws` realtime transport, persisted in the
 * `collab_documents` table.
 *
 * Why two realtime packages: the yjs bond owns the hard part — one `Y.Doc` +
 * `Awareness` per room, merging every client's updates conflict-free, sending a
 * joiner the full state, removing a leaver's presence — but it has NO network
 * transport (it calls `transport.send` and you deliver). The bonded `ws`
 * provider is the transport: the API server attaches it to its own port, it
 * runs the join guard, and it tells us who sent which frame. So the yjs
 * provider is created here as a private engine and is NOT `setProvider()`-ed —
 * bonding it would replace the transport the server attaches.
 *
 * Wire contract (JSON over the socket — binary CRDT bytes travel as base64):
 * - browser → server (`molecule:room-send` into `doc:<id>`):
 *   `collab:sync` (no data), `yjs:update` `{ update }`, `yjs:awareness` `{ update }`
 * - server → one browser: `yjs:update` / `yjs:awareness` `{ room, update }`,
 *   `collab:synced` `{ room }`, `collab:revoked` `{ room }`
 */

export const docRoomName = (docId: string): string => `doc:${docId}`
const DOC_ROOM = /^doc:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

/** Largest base64 frame accepted (the ws bond's `maxPayload` caps the raw frame too). */
const MAX_UPDATE_BASE64 = 1_400_000
/** Persist at most once per interval while a document is being edited. */
const SAVE_INTERVAL_MS = 2_000

/** A `collab_documents` row. A `type` so it is assignable to `create()`'s record. */
export type CollabDocumentRow = {
  id: string
  owner_id: string
  title: string
  /** `'edit'`: any signed-in user with the link may edit. `'none'`: owner only. */
  link_access: 'none' | 'edit'
  /** Base64 `Y.encodeStateAsUpdate(doc)`, or null before the first edit. */
  state: string | null
  created_at: string
  updated_at: string
}

/**
 * THE edit rule — used by the HTTP routes, the join guard and every sync, so
 * the socket can never allow what the API would refuse.
 *
 * @param row - The document.
 * @param userId - The verified user.
 * @returns Whether that user may open and edit the document.
 */
export function canEditDocument(row: CollabDocumentRow, userId: string): boolean {
  return row.owner_id === userId || row.link_access === 'edit'
}

const logger = getLogger()

/** Who is behind each socket (recorded by the join guard from the VERIFIED handshake). */
const identities = new Map<string, { userId: string; name: string; color: string }>()
/** docId ↔ engine room id (`room_N`), and which sockets are synced into each doc. */
const roomByDoc = new Map<string, string>()
const docByRoom = new Map<string, string>()
const opening = new Map<string, Promise<string>>()
/** Final saves in flight: a reopen waits for them, or it would load a stale state. */
const closing = new Map<string, Promise<void>>()
const membersByDoc = new Map<string, Set<string>>()
const docsByClient = new Map<string, Set<string>>()
const saveTimers = new Map<string, ReturnType<typeof setTimeout>>()

const toBase64 = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64')
const fromBase64 = (value: string): Uint8Array => new Uint8Array(Buffer.from(value, 'base64'))

/**
 * A stable per-user color for the collaborator list. Computed on the server
 * (and stamped into every presence update) so every tab shows one user in the
 * same color.
 *
 * @param userId - The verified user id.
 * @returns A CSS color.
 */
export function colorFor(userId: string): string {
  let hash = 0
  for (const ch of userId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return `hsl(${hash % 360} 65% 45%)`
}

/**
 * The yjs engine's outbound hook: every message targets one client (`clientId`)
 * in one engine room. Deliver it over the bonded ws transport.
 */
function deliver(message: YjsOutboundMessage): void {
  const docId = docByRoom.get(message.roomId)
  if (!docId || !message.clientId || !(message.data instanceof Uint8Array)) return
  sendTo(message.clientId, message.event, {
    room: docRoomName(docId),
    update: toBase64(message.data),
  }).catch(() => {
    // The socket closed meanwhile; its disconnect handler cleans up.
  })
}

const engine = createProvider({ transport: { send: deliver } })

async function persist(docId: string, state: Uint8Array): Promise<void> {
  try {
    await updateById('collab_documents', docId, {
      state: toBase64(state),
      updated_at: new Date().toISOString(),
    })
  } catch (error) {
    logger.error('Collaborative document save failed', { docId, error })
  }
}

/** Throttled save: at most one write per SAVE_INTERVAL_MS while edits keep arriving. */
function scheduleSave(docId: string): void {
  if (saveTimers.has(docId)) return
  saveTimers.set(
    docId,
    setTimeout(() => {
      saveTimers.delete(docId)
      const roomId = roomByDoc.get(docId)
      const doc = roomId ? engine.getDoc(roomId) : undefined
      if (doc) void persist(docId, Y.encodeStateAsUpdate(doc))
    }, SAVE_INTERVAL_MS),
  )
}

/**
 * The engine room for a document, created on first use and seeded from the
 * stored state BEFORE anyone joins (so the joiner's snapshot includes it).
 * Concurrent first opens share one promise — two rooms for one document would
 * split its editors into two diverging copies. A reopen right after the last
 * editor left waits for that editor's final save, then reads the row fresh.
 */
function openDocument(docId: string): Promise<string> {
  const existing = roomByDoc.get(docId)
  if (existing) return Promise.resolve(existing)
  const pending = opening.get(docId)
  if (pending) return pending
  const created = (async () => {
    await closing.get(docId)
    const row = await findById<CollabDocumentRow>('collab_documents', docId)
    if (!row) throw new Error(`collab document ${docId} no longer exists`)
    const room = await engine.createRoom(docRoomName(docId))
    const doc = engine.getDoc(room.id)
    if (!doc) throw new Error(`yjs room ${room.id} has no document`)
    if (row.state) Y.applyUpdate(doc, fromBase64(row.state), 'storage')
    doc.on('update', () => scheduleSave(docId)) // after the load: loading is not an edit
    roomByDoc.set(docId, room.id)
    docByRoom.set(room.id, docId)
    return room.id
  })().finally(() => opening.delete(docId))
  opening.set(docId, created)
  return created
}

/** Remove one socket from one document; the last one out saves and frees it. */
async function leaveDocument(docId: string, clientId: string): Promise<void> {
  const roomId = roomByDoc.get(docId)
  const members = membersByDoc.get(docId)
  const wasMember = members?.delete(clientId) ?? false
  docsByClient.get(clientId)?.delete(docId)
  if (!roomId || !wasMember) return
  if (members && members.size > 0) {
    // Tells the remaining editors this client's cursor/presence is gone.
    await engine.leaveRoom(roomId, clientId)
    return
  }
  // Last editor out. Unmap SYNCHRONOUSLY, so a sync arriving meanwhile opens a
  // fresh room (after this save) instead of joining the one being destroyed,
  // and snapshot BEFORE leaving: the engine destroys the Y.Doc on the last leave.
  const doc = engine.getDoc(roomId)
  const snapshot = doc ? Y.encodeStateAsUpdate(doc) : null
  const timer = saveTimers.get(docId)
  if (timer) clearTimeout(timer)
  saveTimers.delete(docId)
  roomByDoc.delete(docId)
  docByRoom.delete(roomId)
  membersByDoc.delete(docId)
  const saved = (snapshot ? persist(docId, snapshot) : Promise.resolve()).finally(() => {
    if (closing.get(docId) === saved) closing.delete(docId)
  })
  closing.set(docId, saved)
  await engine.leaveRoom(roomId, clientId)
  await saved
}

/**
 * Join guard for `doc:<uuid>` rooms: verified user, existing document,
 * {@link canEditDocument}. Records who is behind the socket — a ws message
 * handler only ever sees the transport's `clientId`.
 */
export const authorizeDocumentJoin: JoinGuard = async ({ clientId, room, auth, headers }) => {
  const match = DOC_ROOM.exec(room)
  if (!match) return false
  const userId = await verifiedUserId(auth, headers)
  if (!userId) return false
  const row = await findById<CollabDocumentRow>('collab_documents', match[1])
  if (!row || !canEditDocument(row, userId)) return false
  const user = await findById<{ name?: string | null; username?: string | null }>('users', userId)
  identities.set(clientId, {
    userId,
    name: user?.name || user?.username || '',
    color: colorFor(userId),
  })
  return true
}

/** `collab:sync`: re-check access, open the doc, join the engine room (it sends the snapshot). */
async function syncClient(docId: string, clientId: string): Promise<void> {
  const who = identities.get(clientId)
  if (!who) return
  // Re-checked on every sync, not only at join: access may have been revoked
  // since this socket joined the protocol room.
  const row = await findById<CollabDocumentRow>('collab_documents', docId)
  if (!row || !canEditDocument(row, who.userId)) {
    await sendTo(clientId, 'collab:revoked', { room: docRoomName(docId) }).catch(() => undefined)
    return
  }
  if (membersByDoc.get(docId)?.has(clientId)) return // already synced on this socket
  const roomId = await openDocument(docId)
  if (!identities.has(clientId)) return // the socket closed while the document opened
  // Synchronous inside: the engine sends this client the full state (`yjs:update`)
  // and the other editors' presence (`yjs:awareness`) before it returns.
  await engine.joinRoom(roomId, clientId)
  const members = membersByDoc.get(docId) ?? new Set<string>()
  members.add(clientId)
  membersByDoc.set(docId, members)
  const docs = docsByClient.get(clientId) ?? new Set<string>()
  docs.add(docId)
  docsByClient.set(clientId, docs)
  await sendTo(clientId, 'collab:synced', { room: docRoomName(docId) })
}

/** `yjs:update` / `yjs:awareness` from a synced client: decode, (stamp,) merge, relay. */
function applyClientFrame(docId: string, clientId: string, event: string, data: unknown): void {
  const roomId = roomByDoc.get(docId)
  const who = identities.get(clientId)
  if (!roomId || !who || !membersByDoc.get(docId)?.has(clientId)) return // not synced
  const encoded =
    typeof data === 'object' && data !== null ? (data as { update?: unknown }).update : null
  if (typeof encoded !== 'string' || !encoded || encoded.length > MAX_UPDATE_BASE64) return
  let bytes = fromBase64(encoded)
  if (event === YJS_AWARENESS_EVENT) {
    // Presence is client-asserted. Overwrite the identity fields with the
    // VERIFIED user so nobody can appear under someone else's name.
    bytes = modifyAwarenessUpdate(bytes, (state: unknown) =>
      state && typeof state === 'object'
        ? { ...state, user: { id: who.userId, name: who.name, color: who.color } }
        : state,
    )
  }
  // The engine merges into the room's Y.Doc and relays to every OTHER member.
  engine.applyInbound({ roomId, clientId, event, data: bytes })
}

/**
 * `onMessage` handler for frames clients send into joined `doc:<id>` rooms.
 * The ws bond only dispatches rooms the client joined (the guard ran); the
 * payload is untrusted. Synchronous callback: never let a rejection escape.
 */
export const handleCollabMessage: MessageHandler = (room, clientId, event, data) => {
  const docId = DOC_ROOM.exec(room)?.[1]
  if (!docId) return
  if (event === 'collab:sync') {
    syncClient(docId, clientId).catch((error: unknown) => {
      logger.warn('Collaborative document sync failed', { docId, error })
    })
    return
  }
  if (event === YJS_UPDATE_EVENT || event === YJS_AWARENESS_EVENT) {
    try {
      applyClientFrame(docId, clientId, event, data)
    } catch (error) {
      // A malformed update is dropped; it never reaches the other editors.
      logger.warn('Rejected a malformed collaborative update', { docId, event, error })
    }
  }
  // Anything else (the client keepalive) is ignored.
}

/** `onDisconnection` handler: leave every document, the last editor out saves it. */
export function handleCollabDisconnect(clientId: string): void {
  identities.delete(clientId)
  const docs = [...(docsByClient.get(clientId) ?? [])]
  docsByClient.delete(clientId)
  for (const docId of docs) {
    leaveDocument(docId, clientId).catch((error: unknown) => {
      logger.warn('Collaborative document leave failed', { docId, error })
    })
  }
}

/**
 * After sharing is narrowed: drop every synced editor who may no longer edit.
 * The ws bond cannot force-close a socket, so access is cut where it matters —
 * the engine stops relaying to and accepting from them, and their next
 * `collab:sync` is refused.
 *
 * @param row - The document with its NEW sharing settings.
 */
export async function revokeLostAccess(row: CollabDocumentRow): Promise<void> {
  for (const clientId of [...(membersByDoc.get(row.id) ?? [])]) {
    const who = identities.get(clientId)
    if (who && canEditDocument(row, who.userId)) continue
    await leaveDocument(row.id, clientId)
    await sendTo(clientId, 'collab:revoked', { room: docRoomName(row.id) }).catch(() => undefined)
  }
}
