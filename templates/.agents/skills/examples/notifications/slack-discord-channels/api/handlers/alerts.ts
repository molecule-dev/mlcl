import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'
import { z } from 'zod'

import { findById } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'

import { bondedChannels, destinationFor, sendAlert } from '../lib/alerts.js'

/** Roles allowed to manage alert channels (a `role` column on `users` — see README). */
const ADMIN_ROLES = new Set(['admin'])

/** Admin-only: these routes post into the team's chat, so a signed-in check is not enough. */
const requireAdmin = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
  const userId = res.locals.session?.userId as string | undefined
  if (!userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  const user = await findById<{ id: string; role?: string | null }>('users', userId)
  if (!user?.role || !ADMIN_ROLES.has(user.role)) {
    res.status(403).json({ error: t('auth.forbidden', undefined, { defaultValue: 'Forbidden' }) })
    return
  }
  next()
}

const router = Router()
router.use(requireAdmin)

/**
 * `GET /channels` — every bonded channel, whether it has a destination, and what
 * it supports. Never returns the destination id or any token.
 */
router.get('/channels', (_req, res) => {
  const channels = [...bondedChannels()].map(([name, provider]) => ({
    name,
    configured: destinationFor(name) !== undefined,
    features: provider.listSupportedFeatures(),
  }))
  res.json(channels)
})

const testSchema = z.object({ channel: z.string().min(1).max(40) })

/**
 * `POST /test { channel }` — posts a test alert to ONE bonded channel. The body
 * picks a channel NAME only; the destination always comes from server config, so
 * this endpoint cannot be used to post into an arbitrary Slack channel or DM.
 */
router.post('/test', async (req, res) => {
  const parsed = testSchema.safeParse(req.body)
  if (!parsed.success || !bondedChannels().has(parsed.data.channel)) {
    res.status(400).json({
      error: t('alerts.unknownChannel', undefined, { defaultValue: 'Unknown channel.' }),
    })
    return
  }
  const [delivery] = await sendAlert(
    {
      title: t('alerts.test.title', undefined, { defaultValue: 'Test alert' }),
      body: t('alerts.test.body', undefined, {
        defaultValue: 'Alerts from your app are reaching this channel.',
      }),
      severity: 'info',
    },
    [parsed.data.channel],
  )
  if (!delivery?.ok) {
    res.status(502).json({
      error:
        delivery?.error ??
        t('alerts.test.failed', undefined, { defaultValue: 'The test alert was not delivered.' }),
    })
    return
  }
  res.json(delivery)
})

export default router
