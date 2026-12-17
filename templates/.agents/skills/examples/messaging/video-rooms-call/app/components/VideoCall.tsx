import { type ReactElement, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { MediaDeviceFailure } from 'livekit-client'

import { isHttpError, serverErrorMessage } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ParticipantTile, VideoCallControls } from '@molecule/app-video-call-controls-react'

import { type CallEndReason, type JoinCredentials, useVideoCall } from '../hooks/useVideoCall.js'
import { TrackAudio, TrackVideo } from './TrackMedia.js'

interface CallView {
  id: string
  title: string
  locked: boolean
  ended: boolean
  isHost: boolean
}

interface CallInfo {
  call: CallView
  /** Everyone who has joined: maps a participant identity (user id) to a name. */
  participants: Array<{ userId: string; name: string }>
  /** False until the API has its LiveKit keys. */
  configured: boolean
}

type LoadState =
  | { kind: 'loading' }
  | { kind: 'ready'; info: CallInfo }
  | { kind: 'missing' }
  | { kind: 'locked' }
  | { kind: 'failed' }

/** English fallbacks for `videoCall.endReason.<key>`. */
const END_REASONS: Record<CallEndReason, { key: string; text: string }> = {
  left: { key: 'left', text: 'You left the call.' },
  'host-ended': { key: 'hostEnded', text: 'The host ended the call.' },
  removed: { key: 'removed', text: 'You were removed from the call.' },
  'other-tab': { key: 'otherTab', text: 'You joined this call from another tab or device.' },
  'connection-lost': { key: 'connectionLost', text: 'The connection was lost.' },
  'join-failed': { key: 'joinFailed', text: 'Could not connect to the call.' },
}

function isCallInfo(value: unknown): value is CallInfo {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Partial<CallInfo>
  return typeof v.call?.id === 'string' && Array.isArray(v.participants)
}

/** First letter of a name for the camera-off avatar. */
const initialOf = (name: string): string => Array.from(name.trim())[0]?.toUpperCase() ?? ''

const cm = getClassMap()

/**
 * A video call page: join, see and hear everyone, mute, camera, screen share,
 * leave. The host can lock the call and end it for everyone.
 *
 * HTTP (`/api/video-calls/...`) carries the call record and the join token; the
 * media goes straight from the browser to LiveKit with that token. Names come
 * from the API's participant list, keyed by the participant identity (the
 * user id in the token).
 */
export function VideoCall({ callId }: { callId: string }): ReactElement {
  const { t } = useTranslation()
  const http = useHttpClient()
  const call = useVideoCall()
  const [state, setState] = useState<LoadState>({ kind: 'loading' })
  const [joinError, setJoinError] = useState<string | null>(null)
  const [requesting, setRequesting] = useState(false)
  const [hostError, setHostError] = useState<string | null>(null)
  const askedAbout = useRef(new Set<string>())

  const load = useCallback(async (): Promise<void> => {
    try {
      const res = await http.get<unknown>(`/api/video-calls/${encodeURIComponent(callId)}`)
      if (!isCallInfo(res.data)) throw new Error('not a call')
      setState({ kind: 'ready', info: res.data })
    } catch (error: unknown) {
      if (isHttpError(error) && error.status === 404) setState({ kind: 'missing' })
      else if (isHttpError(error) && error.status === 403) setState({ kind: 'locked' })
      else setState((prev) => (prev.kind === 'ready' ? prev : { kind: 'failed' }))
    }
  }, [http, callId])

  useEffect(() => {
    askedAbout.current.clear()
    setState({ kind: 'loading' })
    void load()
  }, [load])

  const info = state.kind === 'ready' ? state.info : null
  const names = useMemo(
    () => new Map((info?.participants ?? []).map((p) => [p.userId, p.name] as const)),
    [info],
  )
  const nameFor = (identity: string): string =>
    names.get(identity) || t('videoCall.participant', undefined, { defaultValue: 'Participant' })

  // Someone joined after the list was fetched: fetch it again, once per person.
  useEffect(() => {
    const unknown = call.tiles.filter(
      (tile) => !names.has(tile.identity) && !askedAbout.current.has(tile.identity),
    )
    if (unknown.length === 0) return
    for (const tile of unknown) askedAbout.current.add(tile.identity)
    void load()
  }, [call.tiles, names, load])

  // The host ended it: show the call as ended instead of offering to rejoin.
  useEffect(() => {
    if (call.endReason === 'host-ended') void load()
  }, [call.endReason, load])

  async function joinCall(): Promise<void> {
    if (requesting) return
    setRequesting(true)
    setJoinError(null)
    try {
      const res = await http.post<JoinCredentials>(
        `/api/video-calls/${encodeURIComponent(callId)}/token`,
      )
      await call.join(res.data)
    } catch (error: unknown) {
      if (isHttpError(error) && error.status === 410) void load() // ended meanwhile
      setJoinError(
        serverErrorMessage(error) ??
          t('videoCall.joinFailed', undefined, { defaultValue: 'Could not join the call.' }),
      )
    } finally {
      setRequesting(false)
    }
  }

  async function setLocked(locked: boolean): Promise<void> {
    setHostError(null)
    try {
      const res = await http.patch<CallView>(`/api/video-calls/${encodeURIComponent(callId)}`, {
        locked,
      })
      const updated = res.data
      setState((prev) =>
        prev.kind === 'ready' ? { kind: 'ready', info: { ...prev.info, call: updated } } : prev,
      )
    } catch (error: unknown) {
      setHostError(
        serverErrorMessage(error) ??
          t('videoCall.hostActionFailed', undefined, {
            defaultValue: 'That did not work. Try again.',
          }),
      )
    }
  }

  async function endForEveryone(): Promise<void> {
    const sure = window.confirm(
      t('videoCall.endConfirm', undefined, {
        defaultValue: 'End the call for everyone? No one can rejoin it.',
      }),
    )
    if (!sure) return
    setHostError(null)
    try {
      await http.post(`/api/video-calls/${encodeURIComponent(callId)}/end`)
      await load()
    } catch (error: unknown) {
      setHostError(
        serverErrorMessage(error) ??
          t('videoCall.hostActionFailed', undefined, {
            defaultValue: 'That did not work. Try again.',
          }),
      )
    }
  }

  function mediaErrorText(failure: MediaDeviceFailure): string {
    switch (failure) {
      case MediaDeviceFailure.PermissionDenied:
        return t('videoCall.media.denied', undefined, {
          defaultValue:
            'Camera or microphone access is blocked. Allow it in your browser’s site settings, then turn it on again.',
        })
      case MediaDeviceFailure.NotFound:
        return t('videoCall.media.notFound', undefined, {
          defaultValue: 'No camera or microphone was found.',
        })
      case MediaDeviceFailure.DeviceInUse:
        return t('videoCall.media.inUse', undefined, {
          defaultValue: 'Your camera or microphone is being used by another app.',
        })
      default:
        return t('videoCall.media.other', undefined, {
          defaultValue: 'Could not start your camera or microphone.',
        })
    }
  }

  if (state.kind !== 'ready' || !info) {
    const message =
      state.kind === 'missing'
        ? t('videoCall.notFound', undefined, {
            defaultValue: 'This call does not exist or you do not have access to it.',
          })
        : state.kind === 'locked'
          ? t('videoCall.locked', undefined, { defaultValue: 'The host has locked this call.' })
          : state.kind === 'failed'
            ? t('videoCall.loadFailed', undefined, { defaultValue: 'Could not load this call.' })
            : t('videoCall.loading', undefined, { defaultValue: 'Loading…' })
    return (
      <div className={cm.flex({ direction: 'col', align: 'center', gap: 'sm' })}>
        <p role={state.kind === 'loading' ? 'status' : 'alert'} className={cm.textSize('sm')}>
          {message}
        </p>
        {state.kind === 'failed' ? (
          <button
            type="button"
            onClick={() => void load()}
            className={cm.button({ variant: 'ghost', size: 'sm' })}
          >
            {t('videoCall.retry', undefined, { defaultValue: 'Try again' })}
          </button>
        ) : null}
      </div>
    )
  }

  const inCall = call.status === 'connected' || call.status === 'reconnecting'
  const local = call.tiles.find((tile) => tile.isLocal)
  const shares = call.tiles.filter((tile) => tile.screen !== null)
  const tileCount = call.tiles.length + shares.length
  const cols = tileCount <= 1 ? 1 : tileCount <= 4 ? 2 : 3

  if (!inCall) {
    const ended = info.call.ended
    const reason = call.endReason ? END_REASONS[call.endReason] : null
    return (
      <section
        className={cm.flex({ direction: 'col', align: 'center', gap: 'md' })}
        data-mol-id="video-call-lobby"
      >
        <h1 className={cm.cn(cm.textSize('xl'), cm.fontWeight('semibold'))}>{info.call.title}</h1>
        {reason && !ended ? (
          <p role="status" className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
            {t(`videoCall.endReason.${reason.key}`, undefined, { defaultValue: reason.text })}
          </p>
        ) : null}
        {ended ? (
          <p role="status" className={cm.textSize('sm')}>
            {t('videoCall.ended', undefined, { defaultValue: 'This call has ended.' })}
          </p>
        ) : !info.configured ? (
          <p role="alert" className={cm.alert({ variant: 'warning' })}>
            {t('videoCall.notConfigured', undefined, {
              defaultValue: 'Video calls are not set up on this server yet.',
            })}
          </p>
        ) : (
          <>
            <button
              type="button"
              onClick={() => void joinCall()}
              disabled={requesting || call.status === 'joining'}
              className={cm.button({ size: 'lg' })}
            >
              {call.status === 'joining' || requesting
                ? t('videoCall.joining', undefined, { defaultValue: 'Joining…' })
                : call.endReason
                  ? t('videoCall.rejoin', undefined, { defaultValue: 'Rejoin' })
                  : t('videoCall.join', undefined, { defaultValue: 'Join call' })}
            </button>
            <p className={cm.cn(cm.textSize('xs'), cm.textMuted)}>
              {t('videoCall.joinHint', undefined, {
                defaultValue: 'Your camera and microphone turn on when you join.',
              })}
            </p>
          </>
        )}
        {joinError ? (
          <p role="alert" className={cm.textError}>
            {joinError}
          </p>
        ) : null}
      </section>
    )
  }

  return (
    <section className={cm.flex({ direction: 'col', gap: 'md' })} data-mol-id="video-call">
      <header className={cm.flex({ direction: 'row', align: 'center', justify: 'between' })}>
        <h1 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>{info.call.title}</h1>
        <div className={cm.flex({ direction: 'row', align: 'center', gap: 'sm' })}>
          {info.call.locked ? (
            <span className={cm.badge({ variant: 'warning' })}>
              {t('videoCall.lockedBadge', undefined, { defaultValue: 'Locked' })}
            </span>
          ) : null}
          {call.status === 'reconnecting' ? (
            <span role="status" className={cm.badge({ variant: 'warning' })}>
              {t('videoCall.reconnecting', undefined, { defaultValue: 'Reconnecting…' })}
            </span>
          ) : (
            <span className={cm.badge({ variant: 'success' })}>
              {t(
                'videoCall.inCall',
                { count: call.tiles.length },
                { defaultValue: '{{count}} in call' },
              )}
            </span>
          )}
        </div>
      </header>

      {call.needsAudioStart ? (
        <button
          type="button"
          onClick={() => void call.startAudio()}
          className={cm.button({ variant: 'outline' })}
        >
          {t('videoCall.startAudio', undefined, { defaultValue: 'Click to hear the call' })}
        </button>
      ) : null}
      {call.mediaError ? (
        <p role="alert" className={cm.alert({ variant: 'warning' })}>
          {mediaErrorText(call.mediaError)}
        </p>
      ) : null}

      <div className={cm.grid({ cols, gap: 'sm' })}>
        {shares.map((tile) =>
          tile.screen ? (
            <ParticipantTile
              key={`${tile.identity}:screen`}
              name={t(
                'videoCall.screenLabel',
                { name: nameFor(tile.identity) },
                {
                  defaultValue: '{{name}} (screen)',
                },
              )}
              videoSlot={
                <TrackVideo track={tile.screen} name={nameFor(tile.identity)} kind="screen" />
              }
            />
          ) : null,
        )}
        {call.tiles.map((tile) => (
          <ParticipantTile
            key={tile.identity}
            name={nameFor(tile.identity)}
            isLocal={tile.isLocal}
            audioEnabled={tile.audioEnabled}
            speaking={tile.speaking}
            videoSlot={
              tile.camera ? (
                <TrackVideo track={tile.camera} name={nameFor(tile.identity)} kind="camera" />
              ) : undefined
            }
            avatarSlot={
              <span className={cm.avatar({ size: 'lg' })} aria-hidden="true">
                {initialOf(nameFor(tile.identity))}
              </span>
            }
          />
        ))}
      </div>

      {/* Remote audio. Without these elements nobody hears anybody. */}
      {call.tiles.flatMap((tile) =>
        tile.audio.map((track) => (
          <TrackAudio key={`${tile.identity}:${track.source}`} track={track} />
        )),
      )}

      <VideoCallControls
        audioEnabled={local?.audioEnabled ?? false}
        onToggleAudio={() => void call.toggleAudio()}
        videoEnabled={local?.videoEnabled ?? false}
        onToggleVideo={() => void call.toggleVideo()}
        screenSharing={local?.screen != null}
        onToggleScreenShare={call.canShareScreen ? () => void call.toggleScreenShare() : undefined}
        onLeave={() => void call.leave()}
      >
        {info.call.isHost ? (
          <>
            <button
              type="button"
              onClick={() => void setLocked(!info.call.locked)}
              aria-pressed={info.call.locked}
              className={cm.button({ variant: 'outline' })}
            >
              {info.call.locked
                ? t('videoCall.unlock', undefined, { defaultValue: 'Unlock' })
                : t('videoCall.lock', undefined, { defaultValue: 'Lock' })}
            </button>
            <button
              type="button"
              onClick={() => void endForEveryone()}
              className={cm.button({ variant: 'outline', color: 'error' })}
            >
              {t('videoCall.endForEveryone', undefined, { defaultValue: 'End for everyone' })}
            </button>
          </>
        ) : null}
      </VideoCallControls>
      {hostError ? (
        <p role="alert" className={cm.textError}>
          {hostError}
        </p>
      ) : null}
    </section>
  )
}
