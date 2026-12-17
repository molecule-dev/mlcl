import { type ReactElement, useEffect, useRef } from 'react'

import type { Track } from 'livekit-client'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Plays one LiveKit video track in a `<video>` element.
 *
 * `track.attach(element)` binds the track's media stream to the element and
 * `track.detach(element)` releases it. Detach on unmount and whenever the track
 * changes, or the old stream keeps decoding off screen.
 */
export function TrackVideo({
  track,
  name,
  kind,
}: {
  track: Track
  /** The participant's display name, for the accessible label. */
  name: string
  /** A screen share is shown whole (`contain`); a camera fills the tile (`cover`). */
  kind: 'camera' | 'screen'
}): ReactElement {
  const { t } = useTranslation()
  const cm = getClassMap()
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    track.attach(element)
    return () => {
      track.detach(element)
    }
  }, [track])

  return (
    <video
      ref={ref}
      autoPlay
      playsInline
      // Video elements stay muted: sound plays through TrackAudio, once per participant.
      muted
      aria-label={
        kind === 'screen'
          ? t('videoCall.screenOf', { name }, { defaultValue: '{{name}} is sharing their screen' })
          : t('videoCall.cameraOf', { name }, { defaultValue: 'Camera of {{name}}' })
      }
      className={cm.cn(
        cm.w('full'),
        cm.h('full'),
        cm.objectFit(kind === 'screen' ? 'contain' : 'cover'),
      )}
    />
  )
}

/**
 * Plays one remote audio track. Renders an `<audio>` element with no visible UI.
 *
 * Video tiles alone are SILENT in LiveKit: every remote microphone track must
 * be attached to an audio element to be heard. When the browser blocks
 * autoplay, playback starts after `room.startAudio()` runs from a click (see
 * `needsAudioStart` in `useVideoCall`).
 */
export function TrackAudio({ track }: { track: Track }): ReactElement {
  const ref = useRef<HTMLAudioElement>(null)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    track.attach(element)
    return () => {
      track.detach(element)
    }
  }, [track])

  return <audio ref={ref} autoPlay />
}
