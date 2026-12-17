/**
 * `requireExternalUser` — Express middleware that admits a request only when it carries a
 * valid Supabase access token, verified server-side by the bonded external-auth provider.
 *
 * The browser keeps its existing Supabase login. It sends the session's ACCESS TOKEN as
 * `Authorization: Bearer <token>` (see app/lib/api-client.ts), and this middleware turns
 * it into a verified `{ userId, email }` with `verifyUserToken()`.
 *
 * Never decode the JWT yourself to read `sub` or `role`: a decoded token is unverified, and
 * anyone can forge one. Never trust a user id sent in the body or query either. The ONLY
 * user id a handler may use is the one this middleware puts on `res.locals.externalUser`
 * (read it with `externalUserOf(res)`).
 */
import type { NextFunction, Request, Response } from 'express'

import { type ExternalAuthUser, verifyUserToken } from '@molecule/api-external-auth'
import { t } from '@molecule/api-i18n'

/** Pulls the token out of `Authorization: Bearer <token>`. Returns '' when absent. */
function bearerToken(req: Request): string {
  const header = req.headers.authorization
  if (typeof header !== 'string') return ''
  const match = /^Bearer\s+(.+)$/i.exec(header.trim())
  return match ? match[1].trim() : ''
}

function unauthorized(res: Response): void {
  res.setHeader('WWW-Authenticate', 'Bearer')
  res.status(401).json({
    error: t('externalAuth.unauthorized', undefined, {
      defaultValue: 'Your session has expired. Sign in again.',
    }),
  })
}

export async function requireExternalUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const token = bearerToken(req)
  if (!token) {
    unauthorized(res)
    return
  }
  // A bad, expired or empty token resolves null: a normal 401, never a 500. The call
  // throws only when no provider is bonded (a startup wiring bug) — let that reach the
  // error handler so it shows up as a 500 in the logs instead of a misleading 401.
  const user = await verifyUserToken(token)
  if (!user) {
    unauthorized(res)
    return
  }
  res.locals.externalUser = user
  next()
}

/**
 * The verified user for a request that passed `requireExternalUser`. Throws if the
 * middleware was not mounted in front of the handler, so a missing guard fails loudly
 * instead of serving data to nobody-in-particular.
 */
export function externalUserOf(res: Response): ExternalAuthUser {
  const user = res.locals.externalUser as ExternalAuthUser | undefined
  if (!user || typeof user.userId !== 'string' || user.userId === '') {
    throw new Error('externalUserOf(): mount requireExternalUser in front of this handler.')
  }
  return user
}
