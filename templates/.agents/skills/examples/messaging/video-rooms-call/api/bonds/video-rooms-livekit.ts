import { getLogger } from '@molecule/api-bond'
import { setProvider } from '@molecule/api-video-rooms'
import { createProvider } from '@molecule/api-video-rooms-livekit'

/** The three values `createProvider()` reads. All stay on the server. */
const LIVEKIT_KEYS = ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET'] as const

/**
 * Wires LiveKit as the app's video-rooms provider.
 *
 * Replaces the stub `npx mlcl add @molecule/api-video-rooms-livekit --inject`
 * generates at `api/src/bonds/video-rooms-livekit.ts` — keep the
 * `setupVideoRoomsLivekit` name, that is what `api/src/bonds/index.ts` calls.
 *
 * `createProvider()` THROWS when `LIVEKIT_URL`, `LIVEKIT_API_KEY` or
 * `LIVEKIT_API_SECRET` is unset. In production that is the right outcome: the
 * API refuses to boot without its video credentials. In development the API
 * still boots without them, video calls stay off, and the call endpoints answer
 * 503 (`hasProvider()` is false) until the keys are set.
 *
 * `LIVEKIT_API_SECRET` signs every join token. It never leaves the API: the
 * browser only receives the `{ url, token }` that `POST /api/video-calls/:id/token`
 * returns.
 */
export function setupVideoRoomsLivekit(): void {
  const missing = LIVEKIT_KEYS.filter((key) => !process.env[key])
  if (missing.length > 0 && process.env.NODE_ENV !== 'production') {
    getLogger().warn(
      `Video calls are off until ${missing.join(', ')} ${missing.length === 1 ? 'is' : 'are'} set (LiveKit Cloud → project → Settings → Keys).`,
    )
    return
  }
  setProvider(createProvider())
}
