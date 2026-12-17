import { randomUUID } from 'node:crypto'

import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'
import { z } from 'zod'

import { getLogger } from '@molecule/api-bond'
import { create, findById, updateById } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'
import { consume } from '@molecule/api-rate-limit'
import { hasProvider } from '@molecule/api-video-rooms'

import {
  canJoinCall,
  closeProviderRoom,
  hasJoined,
  issueJoinToken,
  listParticipants,
  roomNameFor,
  type VideoCallRow,
} from '../lib/video-calls.js'

const logger = getLogger()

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
const createSchema = z.object({ title: z.string().trim().min(1).max(120) })
const updateSchema = z.object({ locked: z.boolean() })

const notFound = (res: Response): void => {
  res.status(404).json({
    error: t('videoCall.notFound', undefined, {
      defaultValue: 'This call does not exist or you do not have access to it.',
    }),
  })
}

const lockedOut = (res: Response): void => {
  res.status(403).json({
    code: 'locked',
    error: t('videoCall.locked', undefined, { defaultValue: 'The host has locked this call.' }),
  })
}

const hostOnly = (res: Response): void => {
  res.status(403).json({
    error: t('videoCall.hostOnly', undefined, { defaultValue: 'Only the host can do that.' }),
  })
}

/** The call as the caller sees it. Never includes the provider room name. */
const toView = (call: VideoCallRow, userId: string) => ({
  id: call.id,
  title: call.title,
  locked: call.locked,
  ended: call.ended_at !== null,
  isHost: call.host_user_id === userId,
})

/**
 * Load the call named by `:callId` and apply the access rule.
 *
 * Answers 404 for a missing call AND for an ended call the caller never joined
 * (it reveals nothing to a stranger), and 403 `locked` when the host locked it
 * before the caller joined. Otherwise returns the call.
 */
async function loadAuthorizedCall(req: Request, res: Response): Promise<VideoCallRow | null> {
  const callId = uuid.safeParse(req.params.callId)
  if (!callId.success) {
    notFound(res)
    return null
  }
  const call = await findById<VideoCallRow>('video_calls', callId.data)
  if (!call) {
    notFound(res)
    return null
  }
  const userId: string = res.locals.session.userId
  const joined = await hasJoined(call.id, userId)
  if (call.ended_at !== null && call.host_user_id !== userId && !joined) {
    notFound(res)
    return null
  }
  if (!canJoinCall(call, userId, joined)) {
    lockedOut(res)
    return null
  }
  return call
}

/**
 * Video calls over HTTP. Mount at `/api/video-calls`:
 *
 * - `POST  /api/video-calls`                → create a call; the caller hosts it.
 * - `GET   /api/video-calls/:callId`        → the call, who has joined (names), whether video is configured.
 * - `POST  /api/video-calls/:callId/token`  → a short-lived join token for the caller.
 * - `PATCH /api/video-calls/:callId`        → host only: `{ locked }`.
 * - `POST  /api/video-calls/:callId/end`    → host only: end the call for everyone.
 *
 * The media never touches this API: browsers connect straight to the provider
 * with the `{ url, token }` the token route returns.
 */
const router = Router()

router.post('/', requireAuth, async (req, res) => {
  const parsed = createSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('validation.failed', undefined, { defaultValue: 'Validation failed' }),
      errors: parsed.error.issues,
    })
    return
  }
  const userId: string = res.locals.session.userId
  const id = randomUUID()
  const row: VideoCallRow = {
    id,
    host_user_id: userId,
    title: parsed.data.title,
    room_name: roomNameFor(id),
    locked: false,
    ended_at: null,
    created_at: new Date().toISOString(),
  }
  const result = await create<VideoCallRow>('video_calls', row)
  res.status(201).json(toView(result.data ?? row, userId))
})

router.get('/:callId', requireAuth, async (req, res) => {
  const call = await loadAuthorizedCall(req, res)
  if (!call) return
  res.json({
    call: toView(call, res.locals.session.userId),
    participants: await listParticipants(call.id),
    configured: hasProvider(),
  })
})

router.post('/:callId/token', requireAuth, async (req, res) => {
  const call = await loadAuthorizedCall(req, res)
  if (!call) return
  if (call.ended_at !== null) {
    res.status(410).json({
      error: t('videoCall.ended', undefined, { defaultValue: 'This call has ended.' }),
    })
    return
  }
  if (!hasProvider()) {
    res.status(503).json({
      error: t('videoCall.notConfigured', undefined, {
        defaultValue: 'Video calls are not set up on this server yet.',
      }),
    })
    return
  }
  const userId: string = res.locals.session.userId
  // Each token request calls the provider's API. Per user, not per call: a
  // reload loop in ten tabs must not hammer the provider ten times as hard.
  const limit = await consume(`video-call-token:${userId}`, 1, { windowMs: 60_000, max: 10 })
  if (!limit.allowed) {
    res.setHeader('Retry-After', String(limit.retryAfter ?? 60))
    res.status(429).json({
      error: t('videoCall.tooManyJoins', undefined, {
        defaultValue: 'Too many join attempts. Wait a minute and try again.',
      }),
    })
    return
  }
  try {
    res.json(await issueJoinToken(call, userId))
  } catch (error) {
    // Never forward the provider's error text: it is not written for users.
    logger.warn('Issuing a video call token failed', { callId: call.id, error })
    res.status(502).json({
      error: t('videoCall.providerFailed', undefined, {
        defaultValue: 'The video service did not respond. Try again in a moment.',
      }),
    })
  }
})

router.patch('/:callId', requireAuth, async (req, res) => {
  const call = await loadAuthorizedCall(req, res)
  if (!call) return
  const userId: string = res.locals.session.userId
  // Host only — decided by the stored row, never by a flag in the request.
  if (call.host_user_id !== userId) return hostOnly(res)
  const parsed = updateSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({
      error: t('validation.failed', undefined, { defaultValue: 'Validation failed' }),
      errors: parsed.error.issues,
    })
    return
  }
  const result = await updateById<VideoCallRow>('video_calls', call.id, {
    locked: parsed.data.locked,
  })
  res.json(toView(result.data ?? { ...call, locked: parsed.data.locked }, userId))
})

router.post('/:callId/end', requireAuth, async (req, res) => {
  const call = await loadAuthorizedCall(req, res)
  if (!call) return
  const userId: string = res.locals.session.userId
  if (call.host_user_id !== userId) return hostOnly(res)
  let ended = call
  if (call.ended_at === null) {
    // Mark it ended FIRST so no new token is issued while the room closes.
    const endedAt = new Date().toISOString()
    const result = await updateById<VideoCallRow>('video_calls', call.id, {
      ended_at: endedAt,
      locked: true,
    })
    ended = result.data ?? { ...call, ended_at: endedAt, locked: true }
  }
  // Disconnects everyone still in the room. Safe to retry: calling this route
  // again on an ended call only retries closing the room.
  const roomClosed = hasProvider() ? await closeProviderRoom(ended) : true
  res.status(roomClosed ? 200 : 202).json({ call: toView(ended, userId), roomClosed })
})

export default router
