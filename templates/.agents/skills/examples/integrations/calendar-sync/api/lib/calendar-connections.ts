/**
 * Per-user Google Calendar connections: the pending connect attempt and the
 * user's OAuth tokens, ENCRYPTED at rest with `@molecule/api-encryption`.
 *
 * One row per user (`calendar_connections.user_id` is unique). Tokens are
 * encrypted with the user id as the AAD context, so a ciphertext copied onto
 * another user's row fails to decrypt instead of granting access.
 *
 * Every calendar call goes through `withCalendarCredentials()`: it loads THIS
 * user's tokens, runs the operation, and saves the rotated tokens the provider
 * returns (`CalendarOperationResult.credentials`). Skipping that save is how a
 * calendar integration silently dies an hour after connecting.
 */
import type { CalendarOperationResult, CalendarUserCredentials } from '@molecule/api-calendar'
import { create, deleteById, findOne, updateById } from '@molecule/api-database'
import { decrypt, encrypt } from '@molecule/api-encryption'
import type { OAuthTokens } from '@molecule/api-oauth-client'

import { hashState } from './google-calendar-oauth.js'

const TABLE = 'calendar_connections'

/** A connect attempt must finish within this window. */
const PENDING_TTL_MS = 10 * 60 * 1000

interface ConnectionRow {
  id: string
  user_id: string
  access_token: string | null
  refresh_token: string | null
  token_expires_at: string | null
  pending_state_hash: string | null
  pending_verifier: string | null
  pending_expires_at: string | null
  connected_at: string | null
  updated_at: string
}

const context = (userId: string): string => `calendar-connection:${userId}`

async function findByUser(userId: string): Promise<ConnectionRow | null> {
  return findOne<ConnectionRow>(TABLE, [{ field: 'user_id', operator: '=', value: userId }])
}

/** Inserts or updates the caller's single connection row. */
async function upsert(userId: string, patch: Record<string, unknown>): Promise<void> {
  const now = new Date().toISOString()
  const existing = await findByUser(userId)
  if (existing) {
    await updateById(TABLE, existing.id, { ...patch, updated_at: now })
  } else {
    await create(TABLE, { user_id: userId, ...patch, updated_at: now })
  }
}

/**
 * Records a new connect attempt (replacing any unfinished one). Only the HASH of
 * the state is stored; the verifier is encrypted.
 */
export async function savePendingConnect(
  userId: string,
  secrets: { state: string; codeVerifier: string },
): Promise<void> {
  await upsert(userId, {
    pending_state_hash: hashState(secrets.state),
    pending_verifier: await encrypt(secrets.codeVerifier, context(userId)),
    pending_expires_at: new Date(Date.now() + PENDING_TTL_MS).toISOString(),
  })
}

/**
 * Looks up the attempt a callback `state` belongs to and CLEARS it (single use),
 * before any token exchange. Returns `null` for an unknown, reused or expired state.
 */
export async function consumePendingConnect(
  state: string,
): Promise<{ userId: string; codeVerifier: string } | null> {
  const row = await findOne<ConnectionRow>(TABLE, [
    { field: 'pending_state_hash', operator: '=', value: hashState(state) },
  ])
  if (!row || !row.pending_verifier || !row.pending_expires_at) return null
  await updateById(TABLE, row.id, {
    pending_state_hash: null,
    pending_verifier: null,
    pending_expires_at: null,
    updated_at: new Date().toISOString(),
  })
  if (Date.parse(row.pending_expires_at) < Date.now()) return null
  return {
    userId: row.user_id,
    codeVerifier: await decrypt(row.pending_verifier, context(row.user_id)),
  }
}

/** Whether this user already holds a refresh token (a re-consent may omit a new one). */
export async function hasRefreshToken(userId: string): Promise<boolean> {
  const row = await findByUser(userId)
  return Boolean(row?.refresh_token)
}

/** Stores the tokens from the code exchange. Keeps the old refresh token if none came back. */
export async function saveTokens(userId: string, tokens: OAuthTokens): Promise<void> {
  const patch: Record<string, unknown> = {
    access_token: await encrypt(tokens.accessToken, context(userId)),
    token_expires_at: tokens.expiresAt ?? null,
    connected_at: new Date().toISOString(),
  }
  if (tokens.refreshToken) {
    patch.refresh_token = await encrypt(tokens.refreshToken, context(userId))
  }
  await upsert(userId, patch)
}

async function loadCredentials(userId: string): Promise<CalendarUserCredentials | null> {
  const row = await findByUser(userId)
  if (!row?.access_token || !row.refresh_token) return null
  const expiresAt = row.token_expires_at ? Date.parse(row.token_expires_at) : Number.NaN
  return {
    accessToken: await decrypt(row.access_token, context(userId)),
    refreshToken: await decrypt(row.refresh_token, context(userId)),
    expiresAt: Number.isFinite(expiresAt) ? expiresAt : undefined,
  }
}

async function saveRotatedCredentials(
  userId: string,
  credentials: CalendarUserCredentials,
): Promise<void> {
  await upsert(userId, {
    access_token: await encrypt(credentials.accessToken, context(userId)),
    refresh_token: await encrypt(credentials.refreshToken, context(userId)),
    token_expires_at:
      credentials.expiresAt !== undefined ? new Date(credentials.expiresAt).toISOString() : null,
  })
}

export async function isConnected(userId: string): Promise<boolean> {
  const row = await findByUser(userId)
  return Boolean(row?.access_token && row.refresh_token)
}

/**
 * Runs one `@molecule/api-calendar` operation with the CALLING user's tokens and
 * persists any rotated tokens before returning. Returns `null` when the user has
 * not connected a calendar. Tokens are re-read for every call, so a second call in
 * the same request already uses the tokens the first one rotated.
 */
export async function withCalendarCredentials<T>(
  userId: string,
  operation: (credentials: CalendarUserCredentials) => Promise<CalendarOperationResult<T>>,
): Promise<{ data: T } | null> {
  const credentials = await loadCredentials(userId)
  if (!credentials) return null
  const result = await operation(credentials)
  if (result.credentials) await saveRotatedCredentials(userId, result.credentials)
  return { data: result.data }
}

/**
 * Deletes the connection and returns its refresh token (decrypted) so the caller
 * can revoke the grant at Google. Returns `null` when nothing was connected.
 */
export async function removeConnection(userId: string): Promise<string | null> {
  const row = await findByUser(userId)
  if (!row) return null
  const refreshToken = row.refresh_token
    ? await decrypt(row.refresh_token, context(userId)).catch(() => null)
    : null
  await deleteById(TABLE, row.id)
  return refreshToken
}
