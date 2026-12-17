import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'

import { t } from '@molecule/api-i18n'

import { notifyUser } from '../lib/notify-user.js'

const requireAuth = (_req: Request, res: Response, next: NextFunction): void => {
  if (!res.locals.session?.userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  next()
}

const router = Router()

/**
 * `POST /test` — sends a test push to the SIGNED-IN user's own devices. There is
 * no `userId` or token in the body: the recipient is the session's user, so this
 * cannot be used to push to anyone else.
 *
 * Token registration needs no route here: the app saves its token on its own
 * device row with `PATCH /api/devices/:id` (served by
 * @molecule/api-resource-device, which checks the caller owns the row).
 */
router.post('/test', requireAuth, async (_req, res) => {
  const userId = res.locals.session.userId as string
  const result = await notifyUser(
    userId,
    {
      title: t('push.test.title', undefined, { defaultValue: 'Test notification' }),
      options: {
        body: t('push.test.body', undefined, {
          defaultValue: 'Push notifications are working on this device.',
        }),
        data: { href: '/' },
      },
    },
    // A test is worthless an hour later: drop it if the device stays offline 5 min.
    { ttl: 300, urgency: 'high' },
  )

  if (result.devices === 0) {
    res.status(404).json({
      error: t('push.test.noDevices', undefined, {
        defaultValue: 'No device has push notifications turned on for this account.',
      }),
    })
    return
  }
  if (result.sent === 0) {
    res.status(502).json({
      error: t('push.test.failed', undefined, {
        defaultValue: 'The push service did not accept the notification.',
      }),
      ...result,
    })
    return
  }
  res.json(result)
})

export default router
