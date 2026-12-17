/**
 * Calls the molecule API with the signed-in Supabase user's ACCESS TOKEN.
 *
 * The app keeps its own Supabase login. Build the client once with a function that returns
 * the current access token:
 *
 *   import { supabase } from '@/integrations/supabase/client' // the app's existing client
 *   export const api = createApiClient(async () => {
 *     const { data } = await supabase.auth.getSession()
 *     return data.session?.access_token ?? null
 *   })
 *
 * Send `session.access_token`, never the anon key: the anon key is a JWT too, but it names
 * no user, so every protected route answers 401. Ask for the token on EVERY call:
 * supabase-js refreshes it in the background, so a token saved at login expires after an
 * hour.
 */

export type ApiNote = { id: string; body: string; createdAt: string }
export type ApiMe = { userId: string; email: string | null }

/** A non-2xx answer. `status === 401` means: sign the user in again. */
export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const isNote = (value: unknown): value is ApiNote =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as ApiNote).id === 'string' &&
  typeof (value as ApiNote).body === 'string' &&
  typeof (value as ApiNote).createdAt === 'string'

const isMe = (value: unknown): value is ApiMe =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as ApiMe).userId === 'string' &&
  ((value as ApiMe).email === null || typeof (value as ApiMe).email === 'string')

/** Turns a non-2xx response into an ApiError carrying the server's `{ error }` text. */
async function failure(res: Response): Promise<ApiError> {
  const body = (await res.json().catch(() => null)) as { error?: unknown } | null
  const message = typeof body?.error === 'string' ? body.error : `Request failed (${res.status})`
  return new ApiError(res.status, message)
}

export function createApiClient(getAccessToken: () => Promise<string | null>) {
  /** Headers for one call. No token means the user is signed out: fail before the request. */
  async function authHeaders(): Promise<Record<string, string>> {
    const token = await getAccessToken()
    if (!token) throw new ApiError(401, 'Not signed in')
    return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }
  }

  return {
    async me(): Promise<ApiMe> {
      const res = await fetch('/api/me', { method: 'GET', headers: await authHeaders() })
      if (!res.ok) throw await failure(res)
      const body: unknown = await res.json()
      if (!isMe(body)) throw new ApiError(res.status, 'Unexpected response from /api/me')
      return body
    },

    async listNotes(): Promise<ApiNote[]> {
      const res = await fetch('/api/notes', { method: 'GET', headers: await authHeaders() })
      if (!res.ok) throw await failure(res)
      const body: unknown = await res.json()
      // A 2xx that is not a list of notes is a failed load, not an empty one.
      if (!Array.isArray(body) || !body.every(isNote)) {
        throw new ApiError(res.status, 'Unexpected response from /api/notes')
      }
      return body
    },

    async createNote(text: string): Promise<ApiNote> {
      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({ body: text }),
      })
      if (!res.ok) throw await failure(res)
      const body: unknown = await res.json()
      if (!isNote(body)) throw new ApiError(res.status, 'Unexpected response from /api/notes')
      return body
    },

    async deleteNote(id: string): Promise<void> {
      const res = await fetch(`/api/notes/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: await authHeaders(),
      })
      if (!res.ok) throw await failure(res)
    },
  }
}
