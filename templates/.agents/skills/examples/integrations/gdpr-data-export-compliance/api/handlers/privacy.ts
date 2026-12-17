import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'
import { z } from 'zod'

import { deleteUserData, exportUserData } from '@molecule/api-compliance'
import { findById } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'
import { consume } from '@molecule/api-rate-limit'

import { ERASURE_ORDER, RETAINED_CATEGORIES } from '../lib/data-collectors.js'

const requireAuth = (_req: Request, res: Response, next: NextFunction): void => {
  if (!res.locals.session?.userId) {
    res
      .status(401)
      .json({ error: t('auth.required', undefined, { defaultValue: 'Authentication required' }) })
    return
  }
  next()
}

/** Every route acts on the SESSION's user. No route reads a user id from the request. */
const sessionUserId = (res: Response): string => res.locals.session.userId as string

/**
 * Both actions are expensive (export reads every table) or destructive (erase),
 * so each user gets a few per hour. Returns false after answering 429.
 */
async function withinLimit(res: Response, action: 'export' | 'erase'): Promise<boolean> {
  const limit = await consume(`privacy:${action}:${sessionUserId(res)}`, 1, {
    windowMs: 60 * 60 * 1000,
    max: 5,
  })
  if (limit.allowed) return true
  if (limit.retryAfter !== undefined) res.setHeader('Retry-After', String(limit.retryAfter))
  res.status(429).json({
    error: t('privacy.rateLimited', undefined, {
      defaultValue: 'Too many requests — try again later.',
    }),
  })
  return false
}

const router = Router()
router.use(requireAuth)

/**
 * `GET /summary` — what the erasure will remove and keep, plus the email the user
 * types to confirm. Shown BEFORE the destructive button so the UI can be honest
 * about legally retained data.
 */
router.get('/summary', async (_req, res) => {
  const user = await findById<{ id: string; email?: string | null }>('users', sessionUserId(res))
  if (!user) {
    res
      .status(404)
      .json({ error: t('privacy.notFound', undefined, { defaultValue: 'User not found' }) })
    return
  }
  res.json({
    email: user.email ?? null,
    erased: ERASURE_ORDER.filter((category) => !RETAINED_CATEGORIES.includes(category)),
    retained: RETAINED_CATEGORIES,
  })
})

/**
 * `GET /export` — Art. 15/20 data portability: every collector's data for the
 * signed-in user as a downloadable JSON file. `no-store`, because the body is the
 * user's complete personal data and must not sit in a shared cache.
 */
router.get('/export', async (_req, res) => {
  if (!(await withinLimit(res, 'export'))) return
  const userId = sessionUserId(res)
  const data = await exportUserData(userId, 'json')
  const day = data.exportedAt.toISOString().slice(0, 10)
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Disposition', `attachment; filename="my-data-${day}.json"`)
  res.type('application/json').send(JSON.stringify(data, null, 2))
})

const eraseSchema = z.object({ confirm_email: z.string().trim().min(1).max(1023) })

/**
 * `POST /erase { confirm_email }` — Art. 17 right to erasure, immediately and
 * category by category. The user re-types their email as the confirmation gate
 * (there is no undo). The answer reports the TRUTH from `DeletionResult`:
 * `completed`, `partial` (something kept or skipped) or `failed` — never a
 * blanket "everything deleted" while billing records are legally retained.
 */
router.post('/erase', async (req, res) => {
  const userId = sessionUserId(res)
  const user = await findById<{ id: string; email?: string | null }>('users', userId)
  const parsed = eraseSchema.safeParse(req.body)
  const expected = user?.email?.trim().toLowerCase()
  if (
    !user ||
    !parsed.success ||
    !expected ||
    parsed.data.confirm_email.toLowerCase() !== expected
  ) {
    res.status(400).json({
      error: t('privacy.confirmEmail', undefined, {
        defaultValue: 'Type your account email exactly to confirm.',
      }),
    })
    return
  }
  if (!(await withinLimit(res, 'erase'))) return

  const result = await deleteUserData(userId, {
    categories: ERASURE_ORDER,
    retainLegalObligations: true,
    reason: 'data-subject-request',
  })

  const body = {
    status: result.status,
    deletedCategories: result.deletedCategories,
    retainedCategories: result.retainedCategories,
  }
  if (result.status === 'failed') {
    res.status(500).json({
      ...body,
      error: t('privacy.eraseFailed', undefined, {
        defaultValue: 'Your data could not be erased. Nothing was removed — contact support.',
      }),
    })
    return
  }
  // The authentication collector deleted every device row, so this session is
  // already revoked; the client signs out locally after reading this answer.
  res.json(body)
})

export default router
