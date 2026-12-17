import { get } from '@molecule/api-bond'
import { verify } from '@molecule/api-jwt'
import type { DeviceService } from '@molecule/api-resource-device'
import { authorization } from '@molecule/api-resource-user'

/**
 * Resolve the signed-in user behind a realtime handshake, or null.
 *
 * The browser `WebSocket` constructor cannot set request headers, so the
 * session reaches the upgrade request one of two ways — and this helper
 * accepts both:
 *
 * - the httpOnly session cookie the browser attaches to the same-origin
 *   `GET /api/realtime` upgrade (cookie-auth apps), or
 * - a `?token=<access token>` query param (bearer-token apps, the flagship
 *   default — the ws bond exposes every upgrade-URL query param as `auth`).
 *
 * The token is VERIFIED (signature + expiry) and its device must still exist,
 * so a logged-out device's old token cannot keep joining rooms. Never trust a
 * `?userId=` query param — a client can type any id there.
 *
 * @param auth - The handshake auth payload (upgrade-URL query params).
 * @param headers - The upgrade request's HTTP headers, when available.
 * @returns The verified user id, or null when the handshake carries no valid session.
 */
export async function verifiedUserId(
  auth: Record<string, unknown>,
  headers: Record<string, string | string[] | undefined> | undefined,
): Promise<string | null> {
  const fromQuery = typeof auth.token === 'string' && auth.token ? auth.token : null
  const rawCookie = Array.isArray(headers?.cookie) ? headers.cookie.join('; ') : headers?.cookie
  let fromCookie: string | null = null
  if (rawCookie) {
    const name = authorization.getAuthCookieName('token')
    for (const part of rawCookie.split(';')) {
      const eq = part.indexOf('=')
      if (eq > -1 && part.slice(0, eq).trim() === name) {
        try {
          fromCookie = decodeURIComponent(part.slice(eq + 1).trim())
        } catch (_error) {
          // Malformed percent-encoding in a cookie we didn't set — treat as absent.
          fromCookie = null
        }
        break
      }
    }
  }
  const token = fromQuery ?? fromCookie
  if (!token) return null
  try {
    const payload = verify(token)
    if (
      !payload ||
      typeof payload !== 'object' ||
      typeof payload.userId !== 'string' ||
      !payload.userId ||
      typeof payload.deviceId !== 'string' ||
      !payload.deviceId
    )
      return null
    const devices = get<DeviceService>('device')
    if (devices && !(await devices.exists(payload.deviceId))) return null
    return payload.userId
  } catch (_error) {
    // A bad signature, an expired token or a failed device lookup denies access.
  }
  return null
}
