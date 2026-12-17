import { useCallback, useEffect, useRef, useState } from 'react'

import {
  ConnectionState,
  DisconnectReason,
  MediaDeviceFailure,
  type Participant,
  Room,
  RoomEvent,
  Track,
} from 'livekit-client'

/** What `POST /api/video-calls/:id/token` returns (the fields the browser uses). */
export interface JoinCredentials {
  url: string
  token: string
}

/** Where the browser is in the call. */
export type CallStatus = 'idle' | 'joining' | 'connected' | 'reconnecting' | 'ended'

/** Why the last connection ended, mapped from LiveKit's `DisconnectReason`. */
export type CallEndReason =
  'left' | 'host-ended' | 'removed' | 'other-tab' | 'connection-lost' | 'join-failed'

/** One participant, flattened for rendering. Rebuilt on every room event. */
export interface CallTile {
  /** The participant identity: the user id the API put in the token. */
  identity: string
  isLocal: boolean
  audioEnabled: boolean
  videoEnabled: boolean
  speaking: boolean
  /** The camera track to attach to a `<video>`, or null when the camera is off. */
  camera: Track | null
  /** The screen-share track, or null when not sharing. */
  screen: Track | null
  /** Remote audio to play (microphone + screen-share audio). Always empty for the local user. */
  audio: Track[]
}

/** What {@link useVideoCall} returns. */
export interface UseVideoCallResult {
  status: CallStatus
  /** The local participant first, then everyone else in join order. */
  tiles: CallTile[]
  /** Set when the last connection ended; null while idle or connected. */
  endReason: CallEndReason | null
  /** Set when the camera or microphone could not be opened (permission denied, no device, in use). */
  mediaError: MediaDeviceFailure | null
  /** True when the browser blocked audio autoplay: call {@link UseVideoCallResult.startAudio} from a click. */
  needsAudioStart: boolean
  /** False on browsers without screen capture (most phones): hide the share button. */
  canShareScreen: boolean
  join: (credentials: JoinCredentials) => Promise<void>
  leave: () => Promise<void>
  toggleAudio: () => Promise<void>
  toggleVideo: () => Promise<void>
  toggleScreenShare: () => Promise<void>
  /** Resume blocked audio playback. Must run inside a click handler. */
  startAudio: () => Promise<void>
}

/** Events after which the rendered participants may have changed. */
const REFRESH_EVENTS = [
  RoomEvent.ParticipantConnected,
  RoomEvent.ParticipantDisconnected,
  RoomEvent.TrackSubscribed,
  RoomEvent.TrackUnsubscribed,
  RoomEvent.TrackMuted,
  RoomEvent.TrackUnmuted,
  RoomEvent.LocalTrackPublished,
  RoomEvent.LocalTrackUnpublished,
  RoomEvent.ActiveSpeakersChanged,
] as const

/** A published, subscribed, unmuted track from `source`, or null. */
function liveTrack(participant: Participant, source: Track.Source): Track | null {
  const publication = participant.getTrackPublication(source)
  if (!publication || publication.isMuted || !publication.track) return null
  return publication.track
}

function toTile(participant: Participant): CallTile {
  const isLocal = participant.isLocal
  const audio: Track[] = []
  if (!isLocal) {
    // Never play the local microphone back: it would echo.
    for (const source of [Track.Source.Microphone, Track.Source.ScreenShareAudio]) {
      const track = liveTrack(participant, source)
      if (track) audio.push(track)
    }
  }
  return {
    identity: participant.identity,
    isLocal,
    audioEnabled: participant.isMicrophoneEnabled,
    videoEnabled: participant.isCameraEnabled,
    speaking: participant.isSpeaking,
    camera: liveTrack(participant, Track.Source.Camera),
    screen: liveTrack(participant, Track.Source.ScreenShare),
    audio,
  }
}

function snapshot(room: Room): CallTile[] {
  return [room.localParticipant, ...room.remoteParticipants.values()].map(toTile)
}

function endReasonFor(reason: DisconnectReason | undefined): CallEndReason {
  switch (reason) {
    case DisconnectReason.CLIENT_INITIATED:
      return 'left'
    case DisconnectReason.ROOM_DELETED:
      return 'host-ended'
    case DisconnectReason.PARTICIPANT_REMOVED:
      return 'removed'
    case DisconnectReason.DUPLICATE_IDENTITY:
      // Same user id joined again (another tab or device) and took the seat.
      return 'other-tab'
    case DisconnectReason.JOIN_FAILURE:
      return 'join-failed'
    default:
      return 'connection-lost'
  }
}

/**
 * One LiveKit call for as long as the component is mounted.
 *
 * The hook owns the `Room` from `livekit-client`: connect, publish the camera
 * and microphone, keep a render-ready list of participants, map disconnect
 * reasons to messages, and disconnect on unmount (a leaked room keeps the
 * camera light on and the user visible to everyone). Fetching the token is the
 * caller's job (`POST /api/video-calls/:id/token`), so HTTP errors stay in the
 * component that can show them.
 *
 * @returns The call state and the actions for the controls bar.
 */
export function useVideoCall(): UseVideoCallResult {
  const roomRef = useRef<Room | null>(null)
  const [status, setStatus] = useState<CallStatus>('idle')
  const [tiles, setTiles] = useState<CallTile[]>([])
  const [endReason, setEndReason] = useState<CallEndReason | null>(null)
  const [mediaError, setMediaError] = useState<MediaDeviceFailure | null>(null)
  const [needsAudioStart, setNeedsAudioStart] = useState(false)
  const canShareScreen =
    typeof navigator !== 'undefined' &&
    typeof navigator.mediaDevices?.getDisplayMedia === 'function'

  const refresh = useCallback(() => {
    const room = roomRef.current
    setTiles(room ? snapshot(room) : [])
  }, [])

  /** Open the camera and microphone. A refusal keeps the user in the call, watching and listening. */
  const publishMedia = useCallback(
    async (room: Room) => {
      for (const enable of [
        () => room.localParticipant.setMicrophoneEnabled(true),
        () => room.localParticipant.setCameraEnabled(true),
      ]) {
        try {
          await enable()
        } catch (error: unknown) {
          setMediaError(MediaDeviceFailure.getFailure(error) ?? MediaDeviceFailure.Other)
        }
      }
      refresh()
    },
    [refresh],
  )

  const join = useCallback(
    async ({ url, token }: JoinCredentials) => {
      if (roomRef.current) return
      // adaptiveStream: download each video at the size it is shown.
      // dynacast: stop sending layers nobody is watching.
      const room = new Room({ adaptiveStream: true, dynacast: true })
      roomRef.current = room
      setStatus('joining')
      setEndReason(null)
      setMediaError(null)

      for (const event of REFRESH_EVENTS) room.on(event, refresh)
      room.on(RoomEvent.ConnectionStateChanged, (state: ConnectionState) => {
        if (roomRef.current !== room) return
        if (
          state === ConnectionState.Reconnecting ||
          state === ConnectionState.SignalReconnecting
        ) {
          setStatus('reconnecting')
        } else if (state === ConnectionState.Connected) {
          setStatus('connected')
        }
      })
      room.on(RoomEvent.AudioPlaybackStatusChanged, (playing: boolean) => {
        if (roomRef.current === room) setNeedsAudioStart(!playing)
      })
      room.on(RoomEvent.MediaDevicesError, (error: Error) => {
        if (roomRef.current === room) {
          setMediaError(MediaDeviceFailure.getFailure(error) ?? MediaDeviceFailure.Other)
        }
      })
      room.on(RoomEvent.Disconnected, (reason?: DisconnectReason) => {
        if (roomRef.current !== room) return
        roomRef.current = null
        room.removeAllListeners()
        setTiles([])
        setNeedsAudioStart(false)
        setStatus('ended')
        setEndReason(endReasonFor(reason))
      })

      try {
        await room.connect(url, token)
      } catch (_error: unknown) {
        // Bad or expired token, unreachable server, room full.
        if (roomRef.current === room) {
          roomRef.current = null
          room.removeAllListeners()
          setStatus('ended')
          setEndReason('join-failed')
        }
        return
      }
      if (roomRef.current !== room) return // left (or unmounted) while connecting
      setStatus('connected')
      setNeedsAudioStart(!room.canPlaybackAudio)
      refresh()
      await publishMedia(room)
    },
    [publishMedia, refresh],
  )

  const leave = useCallback(async () => {
    // Fires Disconnected with CLIENT_INITIATED, which resets the state.
    await roomRef.current?.disconnect()
  }, [])

  const toggleAudio = useCallback(async () => {
    const local = roomRef.current?.localParticipant
    if (!local) return
    try {
      await local.setMicrophoneEnabled(!local.isMicrophoneEnabled)
      setMediaError(null)
    } catch (error: unknown) {
      setMediaError(MediaDeviceFailure.getFailure(error) ?? MediaDeviceFailure.Other)
    }
    refresh()
  }, [refresh])

  const toggleVideo = useCallback(async () => {
    const local = roomRef.current?.localParticipant
    if (!local) return
    try {
      await local.setCameraEnabled(!local.isCameraEnabled)
      setMediaError(null)
    } catch (error: unknown) {
      setMediaError(MediaDeviceFailure.getFailure(error) ?? MediaDeviceFailure.Other)
    }
    refresh()
  }, [refresh])

  const toggleScreenShare = useCallback(async () => {
    const local = roomRef.current?.localParticipant
    if (!local) return
    try {
      await local.setScreenShareEnabled(!local.isScreenShareEnabled, { audio: true })
    } catch (_error: unknown) {
      // The user closed the browser's screen picker. Nothing to report.
    }
    refresh()
  }, [refresh])

  const startAudio = useCallback(async () => {
    const room = roomRef.current
    if (!room) return
    await room.startAudio()
    setNeedsAudioStart(!room.canPlaybackAudio)
  }, [])

  useEffect(
    () => () => {
      const room = roomRef.current
      roomRef.current = null
      if (room) {
        room.removeAllListeners()
        void room.disconnect()
      }
    },
    [],
  )

  return {
    status,
    tiles,
    endReason,
    mediaError,
    needsAudioStart,
    canShareScreen,
    join,
    leave,
    toggleAudio,
    toggleVideo,
    toggleScreenShare,
    startAudio,
  }
}
