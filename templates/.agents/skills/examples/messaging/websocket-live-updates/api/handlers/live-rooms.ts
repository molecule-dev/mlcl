import { randomUUID } from 'node:crypto'

import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'
import { z } from 'zod'

import { create, findById, findMany } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'

import { broadcastToLiveRoom, type LiveRoomRow } from '../lib/live-rooms.js'

/**
 * A `live_announcements` row. A `type` (not an `interface`) so it is assignable
 * to the `Record<string, unknown>` that `create()` takes.
 */
type AnnouncementRow = {
  id: string
  room_id: string
  body: string
  created_at: string
}

const requireAuth = (_req: Request, res: Response, next: NextFunction): void => {
  if (!res.locals.session?.userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  next()
}

const uuid = z.string().uuid()
const createRoomSchema = z.object({ title: z.string().trim().min(1).max(120) })
const announcementSchema = z.object({ body: z.string().trim().min(1).max(280) })

const notFound = (res: Response): void => {
  res.status(404).json({ error: t('liveRoom.notFound', undefined, { defaultValue: 'Not found' }) })
}

/**
 * Live rooms over HTTP. Mount at `/api/live-rooms`:
 *
 * - `POST /api/live-rooms`                       → create a room; the caller is its host.
 * - `GET  /api/live-rooms/:roomId`               → the room, `isHost`, recent announcements.
 * - `POST /api/live-rooms/:roomId/announcements` → host only: store, then push to the room.
 *
 * Writes that must be durable or authorized by role go over HTTP and are then
 * PUSHED over the socket; the socket carries ephemeral, high-rate traffic
 * (reactions). A late joiner reads the stored announcements from the GET.
 */
const router = Router()

router.post('/', requireAuth, async (req, res) => {
  const parsed = createRoomSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('validation.failed', undefined, { defaultValue: 'Validation failed' }),
      errors: parsed.error.issues,
    })
    return
  }
  const row: LiveRoomRow = {
    id: randomUUID(),
    host_user_id: res.locals.session.userId,
    title: parsed.data.title,
    created_at: new Date().toISOString(),
  }
  const result = await create<LiveRoomRow>('live_rooms', row)
  res.status(201).json(result.data ?? row)
})

router.get('/:roomId', requireAuth, async (req, res) => {
  const roomId = uuid.safeParse(req.params.roomId)
  if (!roomId.success) return notFound(res)
  const room = await findById<LiveRoomRow>('live_rooms', roomId.data)
  if (!room) return notFound(res)
  const announcements = await findMany<AnnouncementRow>('live_announcements', {
    where: [{ field: 'room_id', operator: '=', value: room.id }],
    orderBy: [{ field: 'created_at', direction: 'desc' }],
    limit: 20,
  })
  res.json({
    room: { id: room.id, title: room.title },
    isHost: room.host_user_id === res.locals.session.userId,
    announcements,
  })
})

router.post('/:roomId/announcements', requireAuth, async (req, res) => {
  const roomId = uuid.safeParse(req.params.roomId)
  if (!roomId.success) return notFound(res)
  const room = await findById<LiveRoomRow>('live_rooms', roomId.data)
  if (!room) return notFound(res)
  // Host only — decided by the stored row, never by a flag in the request.
  if (room.host_user_id !== res.locals.session.userId) {
    res.status(403).json({
      error: t('liveRoom.hostOnly', undefined, {
        defaultValue: 'Only the host can post announcements',
      }),
    })
    return
  }
  const parsed = announcementSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('validation.failed', undefined, { defaultValue: 'Validation failed' }),
      errors: parsed.error.issues,
    })
    return
  }
  const row: AnnouncementRow = {
    id: randomUUID(),
    room_id: room.id,
    body: parsed.data.body,
    created_at: new Date().toISOString(),
  }
  const result = await create<AnnouncementRow>('live_announcements', row)
  const announcement = result.data ?? row
  // Persist first, then push. No audience right now is not an error: the row
  // is stored and every later joiner reads it from GET /:roomId.
  const delivered = await broadcastToLiveRoom(room.id, 'announcement', announcement)
  res.status(201).json({ announcement, delivered })
})

export default router
