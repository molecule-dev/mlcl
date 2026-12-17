import { useEffect, useRef, useState } from 'react'

import { useAuthClient } from '@molecule/app-react'

import {
  type CollabSession,
  type CollabStatus,
  type CollabUser,
  connectCollabDocument,
} from '../lib/collab-client.js'

/** Another editor currently in the document (one entry per user, not per tab). */
export interface CollabPeer {
  id: string
  name: string
  color: string
}

/** What {@link useCollabDocument} returns. */
export interface UseCollabDocumentResult {
  status: CollabStatus
  /** The live session (its `doc` and `awareness`), or null before it opens. */
  session: CollabSession | null
  /** True once the first full sync arrived — editing before it would interleave with the stored text. */
  hasSynced: boolean
  peers: CollabPeer[]
}

/** Read the other editors from the awareness states (identity is server-stamped). */
function readPeers(session: CollabSession): CollabPeer[] {
  const byUser = new Map<string, CollabPeer>()
  for (const [clientId, state] of session.awareness.getStates()) {
    if (clientId === session.doc.clientID) continue
    const user = (state as { user?: unknown }).user
    if (typeof user !== 'object' || user === null) continue
    const { id, name, color } = user as { id?: unknown; name?: unknown; color?: unknown }
    if (typeof id !== 'string') continue
    byUser.set(id, {
      id,
      name: typeof name === 'string' ? name : '',
      color: typeof color === 'string' ? color : 'currentColor',
    })
  }
  return [...byUser.values()]
}

/**
 * Open the collaborative document `docId` for as long as the component is
 * mounted: one socket, one `Y.Doc`, presence for `user`. Closing (unmount or
 * a new `docId`) removes this tab's presence for the others and frees the doc.
 *
 * @param docId - The `collab_documents.id`, or null to stay closed.
 * @param user - This tab's identity (from `GET /api/documents/:id` → `you`), or null until known.
 * @returns Status, the session and the other editors.
 */
export function useCollabDocument(
  docId: string | null,
  user: CollabUser | null,
): UseCollabDocumentResult {
  const authClient = useAuthClient()
  const authRef = useRef(authClient)
  useEffect(() => {
    authRef.current = authClient
  })
  const [status, setStatus] = useState<CollabStatus>('connecting')
  const [session, setSession] = useState<CollabSession | null>(null)
  const [hasSynced, setHasSynced] = useState(false)
  const [peers, setPeers] = useState<CollabPeer[]>([])
  const userId = user?.id
  const userName = user?.name
  const userColor = user?.color

  useEffect(() => {
    if (!docId || userId === undefined || userName === undefined || userColor === undefined) return
    const next = connectCollabDocument({
      docId,
      user: { id: userId, name: userName, color: userColor },
      // Same origin, `/api/realtime`; `?token=` for bearer-token apps (cookie
      // apps send the session cookie on the upgrade). Rebuilt per reconnect.
      buildUrl: () => {
        const params = new URLSearchParams()
        const token = authRef.current.getAccessToken()
        if (token) params.set('token', token)
        const scheme = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
        const query = params.toString()
        return `${scheme}//${window.location.host}/api/realtime${query ? `?${query}` : ''}`
      },
      onStatus: (value) => {
        setStatus(value)
        if (value === 'synced') setHasSynced(true)
      },
    })
    const onChange = (): void => setPeers(readPeers(next))
    next.awareness.on('change', onChange)
    setSession(next)
    return () => {
      next.awareness.off('change', onChange)
      next.destroy()
      setSession(null)
      setHasSynced(false)
      setPeers([])
    }
  }, [docId, userId, userName, userColor])

  return { status, session, hasSynced, peers }
}
