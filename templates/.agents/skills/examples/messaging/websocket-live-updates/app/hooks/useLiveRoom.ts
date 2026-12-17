import { useCallback, useEffect, useRef, useState } from 'react'

import { useAuthClient } from '@molecule/app-react'

import {
  createLiveSocket,
  type LiveEventHandler,
  type LiveSocket,
  type LiveSocketStatus,
} from '../lib/live-socket.js'

/** What {@link useLiveRoom} returns. */
export interface UseLiveRoomResult {
  status: LiveSocketStatus
  /** True once the server answered `molecule:joined` for this room. */
  joined: boolean
  /** True when the server's join guard refused this room (signed out, no such room). */
  denied: boolean
  /** Open connections in the room (from `molecule:presence`) — tabs, not unique users. */
  viewers: number
  /** Send an app event into the room. False while not joined. */
  send: (event: string, data: unknown) => boolean
  /** Reconnect with a freshly read token and join again. */
  retry: () => void
}

/** Whether a protocol frame is about `room`. */
const isFor = (data: unknown, room: string): boolean =>
  typeof data === 'object' && data !== null && (data as { room?: unknown }).room === room

/**
 * Join the live room `live:<roomId>` over one WebSocket for as long as the
 * component is mounted, and route the room's events to `handlers`.
 *
 * One socket per page: opened on mount, closed on unmount and on room change
 * (a leaked socket keeps receiving and keeps the viewer count wrong). The URL
 * is built per (re)connect — same origin, `/api/realtime`, plus `?token=` for
 * bearer-token apps (cookie-auth apps send the session cookie on the upgrade).
 *
 * @param roomId - The `live_rooms.id`, or null to stay disconnected.
 * @param handlers - Server event name → handler. Names are the subscription; handlers may change freely.
 * @returns Live status, viewer count and a `send` bound to the room.
 */
export function useLiveRoom(
  roomId: string | null,
  handlers: Record<string, LiveEventHandler>,
): UseLiveRoomResult {
  const authClient = useAuthClient()
  const [status, setStatus] = useState<LiveSocketStatus>('connecting')
  const [joined, setJoined] = useState(false)
  const [denied, setDenied] = useState(false)
  const [viewers, setViewers] = useState(0)
  const socketRef = useRef<LiveSocket | null>(null)
  const handlersRef = useRef(handlers)
  const authRef = useRef(authClient)
  useEffect(() => {
    handlersRef.current = handlers
    authRef.current = authClient
  })
  const eventNames = Object.keys(handlers).sort().join('\n')
  const room = roomId ? `live:${roomId}` : null

  useEffect(() => {
    if (!room) return
    const socket = createLiveSocket({
      buildUrl: () => {
        const params = new URLSearchParams()
        const token = authRef.current.getAccessToken()
        if (token) params.set('token', token)
        const scheme = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
        const query = params.toString()
        return `${scheme}//${window.location.host}/api/realtime${query ? `?${query}` : ''}`
      },
      onStatus: (next) => {
        setStatus(next)
        // A new socket is a new client: membership must be confirmed again.
        if (next !== 'open') setJoined(false)
      },
    })
    socket.on('molecule:joined', (data) => {
      if (!isFor(data, room)) return
      setJoined(true)
      setDenied(false)
    })
    socket.on('molecule:join-denied', (data) => {
      if (!isFor(data, room)) return
      setJoined(false)
      setDenied(true)
    })
    socket.on('molecule:presence', (data) => {
      if (!isFor(data, room)) return
      const presence = (data as { presence?: unknown }).presence
      if (Array.isArray(presence)) setViewers(presence.length)
    })
    for (const name of eventNames ? eventNames.split('\n') : []) {
      socket.on(name, (data) => handlersRef.current[name]?.(data))
    }
    socket.join(room)
    socketRef.current = socket
    return () => {
      socket.close()
      socketRef.current = null
      setJoined(false)
      setDenied(false)
      setViewers(0)
    }
  }, [room, eventNames])

  const send = useCallback(
    (event: string, data: unknown): boolean =>
      room !== null && joined ? (socketRef.current?.send(room, event, data) ?? false) : false,
    [room, joined],
  )

  const retry = useCallback(() => {
    const socket = socketRef.current
    if (!socket || !room) return
    setDenied(false)
    socket.join(room) // a denied room left the rejoin set; put it back
    socket.reconnect() // fresh socket → fresh token in the URL
  }, [room])

  return { status, joined, denied, viewers, send, retry }
}
