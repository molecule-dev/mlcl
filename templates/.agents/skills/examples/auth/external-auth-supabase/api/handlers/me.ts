/**
 * `GET /api/me` — who the Supabase access token belongs to. Mount at `/api/me`.
 *
 * The cheapest end-to-end check of the whole chain: sign in through the app's existing
 * Supabase UI, call this with the session's access token, and the verified Supabase user
 * id comes back. A garbage or expired token gets 401, and a missing header gets 401.
 */
import { Router } from 'express'

import { externalUserOf, requireExternalUser } from '../middleware/require-external-user.js'

const router = Router()

router.get('/', requireExternalUser, (_req, res) => {
  const user = externalUserOf(res)
  res.json({ userId: user.userId, email: user.email ?? null })
})

export default router
