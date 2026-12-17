/**
 * Connect / disconnect a user's Google Calendar.
 *
 * Mount at `/api/calendar/connect` — BEFORE the `/api/calendar` router:
 *
 *   POST   /            → { url }  the Google consent URL (signed-in users only)
 *   GET    /callback    Google redirects the browser here with ?code&state
 *   DELETE /            revoke the grant at Google and delete the stored tokens
 *
 * The callback finds the user by the single-use `state` saved when the flow
 * started (it never trusts a user id from the query), exchanges the code with
 * the PKCE verifier, and sends the browser back to the calendar page with
 * `?calendar=connected|denied|error`.
 */
import type { NextFunction, Request, Response } from 'express'
import { Router } from 'express'

import { getLogger } from '@molecule/api-bond'
import { t } from '@molecule/api-i18n'
import {
  getAuthorizationUrl,
  getToken,
  type OAuthTokens,
  revokeToken,
} from '@molecule/api-oauth-client'

import {
  consumePendingConnect,
  hasRefreshToken,
  removeConnection,
  savePendingConnect,
  saveTokens,
} from '../lib/calendar-connections.js'
import {
  CALENDAR_PAGE_PATH,
  GOOGLE_AUTH_PARAMS,
  googleCalendarOAuthConfig,
  grantedAllScopes,
  newAuthorizationSecrets,
  siteOrigin,
} from '../lib/google-calendar-oauth.js'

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

type Outcome = 'connected' | 'denied' | 'error'

const backToApp = (res: Response, outcome: Outcome): void => {
  res.redirect(303, `${siteOrigin()}${CALENDAR_PAGE_PATH}?calendar=${outcome}`)
}

const router = Router()

router.post('/', requireAuth, async (_req, res) => {
  const userId = res.locals.session.userId as string
  try {
    const config = googleCalendarOAuthConfig()
    const { state, codeVerifier, codeChallenge } = newAuthorizationSecrets()
    await savePendingConnect(userId, { state, codeVerifier })
    const url = getAuthorizationUrl(config, {
      state,
      codeChallenge,
      codeChallengeMethod: 'S256',
      additionalParams: GOOGLE_AUTH_PARAMS,
    })
    res.json({ url })
  } catch (error) {
    logger.error('calendar connect: could not start the Google consent flow', error)
    res.status(500).json({
      error: t('calendar.connectUnavailable', undefined, {
        defaultValue: 'Calendar connection is not available right now.',
      }),
    })
  }
})

router.get('/callback', async (req, res) => {
  const { state, code, error } = req.query
  // Unknown / reused / expired state ⇒ refuse BEFORE any token exchange (CSRF).
  const pending = typeof state === 'string' ? await consumePendingConnect(state) : null
  if (!pending) return backToApp(res, 'error')

  // A signed-in browser must be the user who started the flow.
  const sessionUserId = res.locals.session?.userId as string | undefined
  if (sessionUserId && sessionUserId !== pending.userId) return backToApp(res, 'error')

  // The user clicked "Cancel" on Google's consent screen.
  if (typeof error === 'string' || typeof code !== 'string') return backToApp(res, 'denied')

  let tokens: OAuthTokens
  try {
    tokens = await getToken(googleCalendarOAuthConfig(), code, {
      codeVerifier: pending.codeVerifier,
    })
  } catch (exchangeError) {
    logger.error('calendar connect: code exchange failed', exchangeError)
    return backToApp(res, 'error')
  }

  if (!grantedAllScopes(tokens.scope)) return backToApp(res, 'denied')
  if (!tokens.refreshToken && !(await hasRefreshToken(pending.userId))) {
    // Without a refresh token the connection would die within the hour.
    logger.warn('calendar connect: Google returned no refresh token')
    return backToApp(res, 'error')
  }

  await saveTokens(pending.userId, tokens)
  backToApp(res, 'connected')
})

router.delete('/', requireAuth, async (_req, res) => {
  const userId = res.locals.session.userId as string
  const refreshToken = await removeConnection(userId)
  if (refreshToken) {
    // Revoking at Google removes the app from the user's Google account too. The
    // local tokens are already gone, so a failed revoke does not block disconnect.
    await revokeToken(googleCalendarOAuthConfig(), refreshToken).catch((revokeError: unknown) => {
      logger.warn('calendar disconnect: revoking at Google failed', revokeError)
    })
  }
  res.status(204).end()
})

export default router
