import { getLogger } from '@molecule/api-bond'
import { findById, findMany } from '@molecule/api-database'
import { broadcast, type RealtimeEvent } from '@molecule/api-realtime'

/**
 * The live feed's realtime contract — ONE place for the room and event names.
 *
 * A `broadcast(room, event, …)` reaches only clients that subscribed to that
 * EXACT room and listen for that EXACT event name; a typo on either side is a
 * silent no-op, never an error. The browser side spells the same strings in
 * `app/components/LiveFeed.tsx` (`?room=feed:global`, `addEventListener('feed:item')`).
 */
export const FEED_ROOM = 'feed:global'
/** A new feed item. The frame's SSE `id:` is the item id (the reconnect cursor). */
export const FEED_ITEM_EVENT = 'feed:item'
/** "Your cursor is too old to replay — refetch the list." Sent on resume only. */
export const FEED_RESET_EVENT = 'feed:reset'

/** Most items one reconnect replays before telling the client to refetch instead. */
const REPLAY_LIMIT = 200

/** One row of the `feed_items` table (see the README migration). */
export interface FeedItem {
  id: string
  author_id: string
  author_name: string
  body: string
  created_at: string
}

const logger = getLogger()

/**
 * Push a freshly stored item to every subscribed browser.
 *
 * The item id rides as the SSE event `id:` — the browser keeps the last id it
 * saw and sends it back as `Last-Event-ID` when it reconnects, which is how
 * {@link replaySince} knows what the client missed.
 *
 * Never let a failed push fail the write: the SSE bond THROWS
 * `Room "feed:global" does not exist` when no browser is subscribed right now
 * (a protocol room disappears with its last subscriber), and the row is
 * already stored — a 500 here would make the client retry and post twice.
 *
 * @param item - The stored feed row.
 */
export async function publishFeedItem(item: FeedItem): Promise<void> {
  try {
    await broadcast(FEED_ROOM, FEED_ITEM_EVENT, item, { id: item.id })
  } catch (error) {
    // Nobody is listening (or the transport is down): the item is stored and
    // every client's next list load / reconnect replay picks it up.
    logger.debug('Live feed push skipped', { error })
  }
}

/**
 * The newest items, newest first — the list a client renders before (and
 * independently of) the live stream.
 *
 * @param limit - How many rows to return (1..100).
 * @returns The newest feed rows.
 */
export async function listFeedItems(limit: number): Promise<FeedItem[]> {
  return findMany<FeedItem>('feed_items', {
    orderBy: [{ field: 'created_at', direction: 'desc' }],
    limit: Math.min(Math.max(Math.trunc(limit) || 50, 1), 100),
  })
}

/**
 * The frames a reconnecting client missed after `lastEventId`, oldest first.
 *
 * Returns a single `feed:reset` frame instead when the cursor is unknown (the
 * row was deleted, or the id is garbage) or when more than REPLAY_LIMIT items
 * arrived since — replaying an unbounded backlog down one stream is worse than
 * one fresh list load. Items that share the cursor's timestamp are included;
 * the client dedupes by id, so a duplicate is harmless and a gap is not.
 *
 * @param lastEventId - The `Last-Event-ID` the browser sent back.
 * @returns The frames to send to that one client.
 */
export async function replaySince(lastEventId: string): Promise<RealtimeEvent[]> {
  const cursor = await findById<FeedItem>('feed_items', lastEventId)
  if (!cursor) return [{ event: FEED_RESET_EVENT, data: { reason: 'unknown-cursor' } }]
  const newer = await findMany<FeedItem>('feed_items', {
    where: [{ field: 'created_at', operator: '>=', value: cursor.created_at }],
    orderBy: [{ field: 'created_at', direction: 'asc' }],
    limit: REPLAY_LIMIT + 2,
  })
  const missed = newer.filter((item) => item.id !== cursor.id)
  if (missed.length > REPLAY_LIMIT) {
    return [{ event: FEED_RESET_EVENT, data: { reason: 'too-far-behind' } }]
  }
  return missed.map((item) => ({ id: item.id, event: FEED_ITEM_EVENT, data: item }))
}
