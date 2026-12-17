/**
 * The "Connect Google Calendar" OAuth grant, built on `@molecule/api-oauth-client`.
 *
 * `@molecule/api-calendar-google` needs each user's OWN Google access + refresh
 * token with calendar scopes. "Log in with Google" (`@molecule/api-oauth-google`)
 * asks only for `openid email profile` and keeps no refresh token, so it cannot
 * supply them — this separate, explicit consent does. The same Google OAuth client
 * (`OAUTH_GOOGLE_CLIENT_ID` / `_SECRET`) works for both; add the callback below as
 * an authorized redirect URI in Google Cloud Console.
 *
 * Everything here is server-side: the client secret never reaches the browser,
 * which only ever receives the authorization URL.
 */
import { createHash, randomBytes } from 'node:crypto'

import type { OAuthConfig } from '@molecule/api-oauth-client'

/**
 * Least privilege for this feature: read the calendar list + free/busy, and
 * create events. (`.../auth/calendar` would also allow deleting calendars.)
 */
export const GOOGLE_CALENDAR_SCOPES = [
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/calendar.events',
]

/** Where Google sends the browser back to — must match Google Cloud Console exactly. */
export const CALLBACK_PATH = '/api/calendar/connect/callback'

/** The app page the callback returns the user to (with `?calendar=<outcome>`). */
export const CALENDAR_PAGE_PATH = '/calendar'

export function siteOrigin(): string {
  const origin = process.env.SITE_ORIGIN
  if (!origin) throw new Error('SITE_ORIGIN is not set; the Google Calendar callback URL needs it.')
  return origin.replace(/\/+$/, '')
}

/** The full OAuth config, read from env at call time. Never send it to the client. */
export function googleCalendarOAuthConfig(): OAuthConfig {
  const clientId = process.env.OAUTH_GOOGLE_CLIENT_ID
  const clientSecret = process.env.OAUTH_GOOGLE_CLIENT_SECRET
  if (!clientId || !clientSecret) {
    throw new Error(
      'Google Calendar is not configured: set OAUTH_GOOGLE_CLIENT_ID and OAUTH_GOOGLE_CLIENT_SECRET.',
    )
  }
  return {
    id: 'google-calendar',
    clientId,
    clientSecret,
    authorizationUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    revocationUrl: 'https://oauth2.googleapis.com/revoke',
    redirectUri: `${siteOrigin()}${CALLBACK_PATH}`,
    scopes: GOOGLE_CALENDAR_SCOPES,
  }
}

/**
 * Google returns a refresh token only for `access_type=offline`, and only on
 * first consent unless `prompt=consent` forces it again — without one, the
 * connection dies when the first access token expires (about an hour).
 */
export const GOOGLE_AUTH_PARAMS: Record<string, string> = {
  access_type: 'offline',
  prompt: 'consent',
  include_granted_scopes: 'true',
}

/** A fresh CSRF `state` and PKCE verifier/challenge (S256) for one connect attempt. */
export function newAuthorizationSecrets(): {
  state: string
  codeVerifier: string
  codeChallenge: string
} {
  const codeVerifier = randomBytes(32).toString('base64url')
  return {
    state: randomBytes(32).toString('base64url'),
    codeVerifier,
    codeChallenge: createHash('sha256').update(codeVerifier).digest('base64url'),
  }
}

/** Stored instead of the raw state, so a database read cannot replay a callback. */
export function hashState(state: string): string {
  return createHash('sha256').update(state).digest('hex')
}

/**
 * Google lets users untick individual scopes on the consent screen. A grant that
 * is missing one would fail later on the first calendar call, so check it now.
 */
export function grantedAllScopes(grantedScope: string | undefined): boolean {
  if (!grantedScope) return true // omitted ⇒ the requested scopes were granted (RFC 6749 §5.1)
  const granted = new Set(grantedScope.split(/\s+/))
  return GOOGLE_CALENDAR_SCOPES.every((scope) => granted.has(scope))
}
