import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from '../components/BrandWordmark.js'

const DEVICES = {
  microphones: ['Default — MacBook Pro Mic', 'AirPods Pro', 'External USB Mic'],
  cameras: ['FaceTime HD Camera', 'External Logitech BRIO', 'Continuity Camera (iPhone)'],
  speakers: ['Default — MacBook Pro Speakers', 'AirPods Pro', 'Studio Display Speakers'],
}

export function Lobby() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id = 'instant' } = useParams<{ id: string }>()
  const [audioEnabled, setAudioEnabled] = useState(true)
  const [videoEnabled, setVideoEnabled] = useState(true)
  const [mic, setMic] = useState(DEVICES.microphones[0])
  const [cam, setCam] = useState(DEVICES.cameras[0])
  const [speaker, setSpeaker] = useState(DEVICES.speakers[0])
  const [joining, setJoining] = useState(false)
  const [joinError, setJoinError] = useState<string | null>(null)

  // Register with the meeting before entering the room: the join endpoint
  // creates the participant row (so the roster, capacity check, and ended
  // status are all enforced server-side) and broadcasts participant:joined.
  // Only the fatal verdicts (ended / full) block entry; a transient failure
  // degrades to entering the room as today.
  const joinMeeting = useCallback(async () => {
    if (joining) return
    setJoining(true)
    setJoinError(null)
    try {
      await http.post(`/api/participants/${id}/join`, { role: 'attendee' })
      track({ name: 'meeting.joined', properties: { meeting_id: id } })
      navigate(`/meeting/${id}`)
      return
    } catch (err) {
      const status =
        (err as { status?: number; response?: { status?: number } })?.status ??
        (err as { response?: { status?: number } })?.response?.status
      if (status === 409) {
        setJoinError(
          t('lobby.meetingEnded', {}, { defaultValue: 'This meeting has already ended.' }),
        )
      } else if (status === 403) {
        setJoinError(t('lobby.meetingFull', {}, { defaultValue: 'This meeting is full.' }))
      } else {
        // Non-fatal (network blip, auth refresh) — enter the room anyway.
        track({ name: 'meeting.joined', properties: { meeting_id: id } })
        navigate(`/meeting/${id}`)
        return
      }
    } finally {
      setJoining(false)
    }
  }, [http, id, joining, navigate, t])

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.gradientDirection('br'),
        cm.gradientFrom({ var: '--color-video-grid' }),
        cm.gradientVia({ var: '--color-video-grid' }),
        cm.gradientTo('participant-tile'),
        cm.sp('p', 8),
        cm.textColor('white'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -24),
          cm.offset('top', -24),
          cm.w(96),
          cm.h(96),
          cm.cornerRadius('full'),
          cm.bgColor('primary', 30),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('left', -32),
          cm.offset('bottom', 0),
          cm.w(96),
          cm.h(96),
          cm.cornerRadius('full'),
          cm.bgColor('secondary', 25),
          cm.blur('3xl'),
          cm.pointerEvents('none'),
        )}
      />

      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 3 }),
          cm.sp('mb', 8),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        <BrandWordmark as="span" invert heading />
      </div>

      <div
        className={cm.cn(
          cm.maxW('lg'),
          cm.w('full'),
          cm.position('relative'),
          cm.zIndex(10),
          cm.bgColor('surface', 10),
          cm.backdropBlur('xl'),
          cm.cornerRadius('3xl'),
          cm.borderWidth(),
          cm.borderColor('surface', undefined, 15),
          cm.shadow('2xl'),
          cm.shadowColor('black', 30),
          cm.sp('p', 8),
        )}
      >
        <div className={cm.cn(cm.stack(3), cm.sp('mb', 6), cm.textCenter)}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('secondary'),
            )}
          >
            {t('lobby.yourPreview', {}, { defaultValue: 'Your preview' })}
          </span>
          <h2
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('lobby.title', {}, { defaultValue: "You're almost in" })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 70))}>
            {t('lobby.subtitle', {}, { defaultValue: 'Check your camera and mic before joining.' })}
          </p>
        </div>

        <div
          className={cm.cn(
            cm.position('relative'),
            cm.aspectRatio('video'),
            cm.w('full'),
            cm.bgColor({ var: '--color-video-grid' }),
            cm.cornerRadius('2xl'),
            cm.overflow('hidden'),
            cm.borderWidth(),
            cm.borderColor('surface', undefined, 15),
            cm.sp('mb', 6),
          )}
        >
          {videoEnabled ? (
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.position('absolute'),
                cm.inset(0),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary', 40),
                cm.gradientVia('primary-dark', 40),
                cm.gradientTo('secondary', 40),
              )}
            >
              <div
                className={cm.cn(
                  cm.w(24),
                  cm.h(24),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface', 15),
                  cm.backdropBlur('md'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.shadow('xl'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'))}>person</span>
              </div>
            </div>
          ) : (
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.position('absolute'),
                cm.inset(0),
                cm.bgColor('participant-tile'),
              )}
            >
              <div className={cm.stack(3) + ' ' + cm.textAlign('center')}>
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize('6xl'), cm.textColor('white', 40))}
                >
                  videocam_off
                </span>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 60))}>
                  {t('lobby.cameraOff', {}, { defaultValue: 'Camera off' })}
                </p>
              </div>
            </div>
          )}
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', 3),
              cm.offset('left', 3),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.bgColor('foreground', 60),
              cm.backdropBlur('md'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(2),
            )}
          >
            <span
              className={cm.cn(
                cm.w(1.5),
                cm.h(1.5),
                cm.cornerRadius('full'),
                cm.bgColor('success'),
                cm.animation('pulse'),
              )}
            />
            You
          </div>
        </div>

        <div className={cm.cn(cm.flex({ justify: 'center', gap: 4 }), cm.sp('mb', 6))}>
          <button
            type="button"
            onClick={() => setAudioEnabled((v) => !v)}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(14),
              cm.h(14),
              cm.cornerRadius('full'),
              cm.transition('all'),
              audioEnabled
                ? cm.cn(cm.bgColor('surface', 15), cm.when({ on: 'hover' }).bgColor('surface', 25))
                : cm.cn(cm.bgColor('error', 80), cm.when({ on: 'hover' }).bgColor('error')),
            )}
            aria-label={
              audioEnabled
                ? t('meeting.mute', {}, { defaultValue: 'Mute' })
                : t('meeting.unmute', {}, { defaultValue: 'Unmute' })
            }
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}>
              {audioEnabled ? 'mic' : 'mic_off'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setVideoEnabled((v) => !v)}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(14),
              cm.h(14),
              cm.cornerRadius('full'),
              cm.transition('all'),
              videoEnabled
                ? cm.cn(cm.bgColor('surface', 15), cm.when({ on: 'hover' }).bgColor('surface', 25))
                : cm.cn(cm.bgColor('error', 80), cm.when({ on: 'hover' }).bgColor('error')),
            )}
            aria-label={
              videoEnabled
                ? t('meeting.stopVideo', {}, { defaultValue: 'Stop video' })
                : t('meeting.startVideo', {}, { defaultValue: 'Start video' })
            }
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}>
              {videoEnabled ? 'videocam' : 'videocam_off'}
            </span>
          </button>
        </div>

        <div className={cm.cn(cm.stack(3), cm.sp('mb', 6))}>
          <DeviceSelect
            label={t('lobby.micLabel', {}, { defaultValue: 'Microphone' })}
            value={mic}
            options={DEVICES.microphones}
            onChange={setMic}
            icon="mic"
          />
          <DeviceSelect
            label={t('lobby.camLabel', {}, { defaultValue: 'Camera' })}
            value={cam}
            options={DEVICES.cameras}
            onChange={setCam}
            icon="videocam"
          />
          <DeviceSelect
            label={t('lobby.speakerLabel', {}, { defaultValue: 'Speaker' })}
            value={speaker}
            options={DEVICES.speakers}
            onChange={setSpeaker}
            icon="volume_up"
          />
        </div>

        {joinError && (
          <p
            role="alert"
            data-testid="lobby-join-error"
            className={cm.cn(
              cm.sp('mb', 4),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('error', 20),
              cm.borderWidth(),
              cm.borderColor('error', undefined, 40),
              cm.textColor('white'),
            )}
          >
            {joinError}
          </p>
        )}

        <div className={cm.flex({ gap: 3 })}>
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className={cm.cn(
              cm.flex1,
              cm.sp('py', 3),
              cm.fontWeight('semibold'),
              cm.roundedFull,
              cm.bgColor('surface', 10),
              cm.when({ on: 'hover' }).bgColor('surface', 20),
              cm.transition('colors'),
            )}
          >
            {t('common.cancel', {}, { defaultValue: 'Cancel' })}
          </button>
          <button
            type="button"
            onClick={joinMeeting}
            disabled={joining}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 2 }),
              cm.flex1,
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.roundedFull,
              cm.gradientDirection('r'),
              cm.gradientFrom('primary'),
              cm.gradientTo('secondary'),
              cm.textColor('on-primary'),
              cm.shadow('lg'),
              cm.shadowColor('primary', 40),
              cm.when({ on: 'hover' }).shadow('xl'),
              cm.when({ on: 'hover' }).shadowColor('primary', 60),
              cm.transition('all'),
              cm.when({ on: 'disabled' }).opacity(60),
              cm.when({ on: 'disabled' }).cursor('wait'),
            )}
          >
            <span className="material-symbols-outlined">
              {joining ? 'progress_activity' : 'videocam'}
            </span>
            {joining
              ? t('lobby.joining', {}, { defaultValue: 'Joining…' })
              : t('lobby.joinCta', {}, { defaultValue: 'Join meeting' })}
          </button>
        </div>
      </div>
    </div>
  )
}

function DeviceSelect({
  label,
  value,
  options,
  onChange,
  icon,
}: {
  label: string
  value: string
  options: ReadonlyArray<string>
  onChange: (value: string) => void
  icon: string
}) {
  const cm = getClassMap()
  return (
    <label
      className={cm.cn(
        cm.flex({ align: 'center', gap: 3 }),
        cm.bgColor('surface', 5),
        cm.cornerRadius('xl'),
        cm.sp('px', 4),
        cm.sp('py', 3),
        cm.borderWidth(),
        cm.borderColor('surface', undefined, 10),
        cm.when({ on: 'hover' }).borderColor('surface', undefined, 25),
        cm.transition('colors'),
      )}
    >
      <span
        className={cm.cn(
          cm.textSize('lg'),
          cm.iconGlyphFont,
          cm.textColor('secondary'),
          cm.flexShrink(0),
        )}
      >
        {icon}
      </span>
      <div className={cm.cn(cm.flex1, cm.stack(1))}>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('white', 60),
          )}
        >
          {label}
        </span>
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cm.cn(
            cm.textSize('sm'),
            cm.bgColor('transparent'),
            cm.textColor('white'),
            cm.outline('none'),
            cm.w('full'),
          )}
        >
          {options.map((option) => (
            <option
              key={option}
              value={option}
              className={cm.cn(cm.bgColor('participant-tile'), cm.textColor('white'))}
            >
              {option}
            </option>
          ))}
        </select>
      </div>
    </label>
  )
}
