import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import type { RealtimeConnection } from '@molecule/app-realtime'
import { getClassMap } from '@molecule/app-ui'

import { getRealtimeConnection } from '../lib/realtime.js'

interface Participant {
  id: string
  user_name: string
  audio_enabled?: boolean
  video_enabled?: boolean
  hand_raised?: boolean
  is_speaking?: boolean
  is_pinned?: boolean
  role?: string
}

interface ChatMessage {
  id: string
  user_name: string
  content: string
  created_at_label?: string
  is_own?: boolean
}

const FALLBACK_PARTICIPANTS: Participant[] = [
  {
    id: 'me',
    user_name: 'You',
    audio_enabled: true,
    video_enabled: true,
    role: 'Host',
    is_speaking: true,
  },
  { id: 'p1', user_name: 'Sarah Kim', audio_enabled: true, video_enabled: true },
  { id: 'p2', user_name: 'David Park', audio_enabled: false, video_enabled: true },
  {
    id: 'p3',
    user_name: 'Maya Reyes',
    audio_enabled: true,
    video_enabled: false,
    hand_raised: true,
  },
  { id: 'p4', user_name: 'Jose Lopez', audio_enabled: true, video_enabled: true, is_pinned: true },
  { id: 'p5', user_name: 'Asha Bose', audio_enabled: true, video_enabled: true },
]

const FALLBACK_CHAT: ChatMessage[] = [
  {
    id: 'c1',
    user_name: 'Sarah Kim',
    content: 'Hey everyone — kicking us off.',
    created_at_label: '2:01 PM',
  },
  {
    id: 'c2',
    user_name: 'David Park',
    content: 'Quick agenda check: pricing, retention, then ML roadmap?',
    created_at_label: '2:01 PM',
  },
  {
    id: 'c3',
    user_name: 'You',
    content: 'Works for me — I have notes on retention.',
    created_at_label: '2:02 PM',
    is_own: true,
  },
]

export function Meeting() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id = 'instant' } = useParams<{ id: string }>()
  const [participants, setParticipants] = useState<Participant[]>(FALLBACK_PARTICIPANTS)
  const [chat, setChat] = useState<ChatMessage[]>(FALLBACK_CHAT)
  const [newChat, setNewChat] = useState('')
  const [audioEnabled, setAudioEnabled] = useState(true)
  const [videoEnabled, setVideoEnabled] = useState(true)
  const [screenSharing, setScreenSharing] = useState(false)
  const [recording, setRecording] = useState(false)
  const [handRaised, setHandRaised] = useState(false)
  // The chat rail is a full-screen overlay on phones — start closed there so
  // the video grid is the first thing a mobile joiner sees.
  const [showChat, setShowChat] = useState(
    () => typeof window === 'undefined' || window.innerWidth >= 640,
  )
  const [showParticipants, setShowParticipants] = useState(false)
  const [elapsed, setElapsed] = useState(0)

  const reload = useCallback(async () => {
    const [pRes, cRes] = await Promise.allSettled([
      http.get<{ data: Participant[] }>(`/api/participants/${id}`),
      http.get<{ data: ChatMessage[] }>(`/api/chat/${id}`),
    ])
    if (pRes.status === 'fulfilled') {
      const data = pRes.value?.data
      if (Array.isArray(data) && data.length > 0) setParticipants(data)
    }
    if (cRes.status === 'fulfilled') {
      const data = cRes.value?.data
      if (Array.isArray(data) && data.length > 0) setChat(data)
    }
  }, [http, id])

  useEffect(() => {
    void reload()
  }, [reload])

  // Live meeting — the API broadcasts participant:joined/left/updated + meeting:chat
  // (and meeting:started/ended) to the `meeting:<id>` room (api/src/handlers). Join it
  // and re-fetch on each event so the roster and chat update without a reload — the
  // whole point of a conference. Room + event names MUST match the server exactly, a
  // mismatch is a silent no-op. The room is participant-guarded, so the socket carries
  // the auth token (see lib/realtime.ts). Realtime is an enhancement: if the socket
  // can't connect, the page still shows the initial fetch.
  useEffect(() => {
    if (!id) return
    const room = `meeting:${id}`
    const events = [
      'participant:joined',
      'participant:left',
      'participant:updated',
      'meeting:chat',
      'meeting:started',
      'meeting:ended',
    ]
    let active = true
    let connection: RealtimeConnection | null = null
    const onEvent = () => {
      void reload()
    }
    getRealtimeConnection()
      .then((conn) => {
        if (!active) return
        connection = conn
        for (const e of events) conn.on(e, onEvent)
        return conn.joinRoom(room)
      })
      .catch(() => {
        // Socket unavailable — the page still works from the initial fetch.
      })
    return () => {
      active = false
      if (connection) {
        for (const e of events) connection.off(e, onEvent)
        connection.leaveRoom(room).catch(() => {})
      }
    }
  }, [id, reload])

  useEffect(() => {
    const interval = window.setInterval(() => setElapsed((v) => v + 1), 1000)
    return () => window.clearInterval(interval)
  }, [])

  const sendChat = useCallback(async () => {
    if (!newChat.trim()) return
    const message: ChatMessage = {
      id: `local-${Date.now()}`,
      user_name: 'You',
      content: newChat.trim(),
      created_at_label: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      is_own: true,
    }
    setChat((prev) => [...prev, message])
    setNewChat('')
    track({ name: 'meeting.chat_sent', properties: { meeting_id: id } })
    try {
      await http.post(`/api/chat/${id}`, { content: message.content })
    } catch (_error) {
      // optimistic — message already added locally, server failure is non-fatal
    }
  }, [newChat, http, id])

  const leaveMeeting = useCallback(async () => {
    track({ name: 'meeting.left', properties: { meeting_id: id } })
    try {
      await http.post(`/api/participants/${id}/leave`, {})
    } catch (_error) {
      // leave signal is best-effort — navigate away regardless
    }
    navigate('/dashboard')
  }, [http, id, navigate])

  const elapsedLabel = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor({ var: '--color-video-grid' }),
        cm.textColor('white'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 6),
          cm.h(12),
          cm.bgColor('foreground', 40),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('surface', undefined, 10),
          cm.zIndex(30),
        )}
      >
        <div className={cm.flex({ align: 'center', gap: 3 })}>
          {recording && (
            <span
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.cornerRadius('full'),
                cm.bgColor('error', 90),
              )}
            >
              <span
                className={cm.cn(
                  cm.w(1.5),
                  cm.h(1.5),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface'),
                  cm.animation('pulse'),
                )}
              />
              REC {elapsedLabel}
            </span>
          )}
          <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
            {t('meeting.inMeeting', {}, { defaultValue: 'In meeting' })} · {id}
          </span>
        </div>
        <div className={cm.cn(cm.textSize('xs'), cm.tabularNumbers, cm.textColor('white', 70))}>
          {elapsedLabel}
        </div>
      </header>

      <div className={cm.cn(cm.flex({ gap: 0 }), cm.flex1, cm.minH(0))}>
        <main
          className={cm.cn(
            cm.flex1,
            cm.sp('p', 2),
            cm.when({ from: 'sm' }).sp('p', 4),
            cm.overflow('auto', 'y'),
          )}
        >
          {/* 2-up on phones (Meet-style, no pinched 3rd column), 3-up from lg.
              The gallery scrolls instead of clipping when rows overflow. */}
          <div
            className={cm.cn(
              cm.grid({ cols: 2, gap: 'sm' }),
              cm.when({ from: 'lg' }).gridColumns(3),
              cm.gridAutoTracks({ min: 0, max: { fr: 1 } }),
            )}
          >
            {participants.map((p) => (
              <ParticipantTile key={p.id} participant={p} />
            ))}
          </div>
        </main>

        {(showChat || showParticipants) && (
          <aside
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.position('fixed'),
              cm.offset('top', 12),
              cm.offset('bottom', { px: 72 }),
              cm.offset('right', 0),
              cm.zIndex(40),
              cm.w('full'),
              cm.shadow('2xl'),
              cm.when({ from: 'sm' }).position('static'),
              cm.when({ from: 'sm' }).offset('top', 'auto'),
              cm.when({ from: 'sm' }).offset('bottom', 'auto'),
              cm.when({ from: 'sm' }).w({ px: 320 }),
              cm.when({ from: 'sm' }).shadow('none'),
              cm.bgColor('participant-tile'),
              cm.borderWidth(undefined, 'left'),
              cm.borderColor('surface', undefined, 10),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('p', 4),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('surface', undefined, 10),
              )}
            >
              <div className={cm.flex({ gap: 2 })}>
                <button
                  type="button"
                  onClick={() => {
                    setShowChat(true)
                    setShowParticipants(false)
                  }}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('full'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.transition('colors'),
                    showChat
                      ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                      : cm.cn(
                          cm.bgColor('surface', 5),
                          cm.textColor('white', 60),
                          cm.when({ on: 'hover' }).textColor('white'),
                        ),
                  )}
                >
                  {t('meeting.chat', {}, { defaultValue: 'Chat' })}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowChat(false)
                    setShowParticipants(true)
                  }}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.cornerRadius('full'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.transition('colors'),
                    showParticipants
                      ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                      : cm.cn(
                          cm.bgColor('surface', 5),
                          cm.textColor('white', 60),
                          cm.when({ on: 'hover' }).textColor('white'),
                        ),
                  )}
                >
                  {t(
                    'meeting.participants',
                    { count: participants.length },
                    { defaultValue: 'Participants ({{count}})' },
                  )}
                </button>
              </div>
            </div>

            {showChat && (
              <>
                <div
                  className={cm.cn(cm.flex1, cm.sp('p', 4), cm.stack(3), cm.overflow('auto', 'y'))}
                >
                  {chat.map((msg) => (
                    <div
                      key={msg.id}
                      className={cm.cn(
                        cm.flex({ direction: 'col', gap: 1 }),
                        msg.is_own ? cm.alignItems('end') : cm.alignItems('start'),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.textColor('white', 60),
                        )}
                      >
                        {msg.user_name} · {msg.created_at_label}
                      </span>
                      <div
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.sp('py', 2),
                          cm.textSize('sm'),
                          cm.cornerRadius('2xl'),
                          cm.maxW({ percent: 85 }),
                          msg.is_own
                            ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                            : cm.bgColor('surface', 10),
                        )}
                      >
                        {msg.content}
                      </div>
                    </div>
                  ))}
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ gap: 2 }),
                    cm.sp('p', 4),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('surface', undefined, 10),
                  )}
                >
                  <input
                    type="text"
                    value={newChat}
                    onChange={(e) => setNewChat(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && sendChat()}
                    aria-label={t(
                      'meeting.chatPlaceholder',
                      {},
                      { defaultValue: 'Type a message…' },
                    )}
                    placeholder={t(
                      'meeting.chatPlaceholder',
                      {},
                      { defaultValue: 'Type a message…' },
                    )}
                    className={cm.cn(
                      cm.flex1,
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.textSize('sm'),
                      cm.cornerRadius('lg'),
                      cm.bgColor('surface', 10),
                      cm.when({ part: 'placeholder' }).textColor('white', 40),
                      cm.when({ on: 'focus' }).bgColor('surface', 15),
                      cm.when({ on: 'focus' }).outline('none'),
                    )}
                  />
                  <button
                    disabled={!newChat.trim()}
                    type="button"
                    onClick={sendChat}
                    aria-label={t('common.send', {}, { defaultValue: 'Send' })}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(10),
                      cm.h(10),
                      cm.cornerRadius('lg'),
                      cm.bgColor('primary'),
                      cm.when({ on: 'hover' }).bgColor('primary-dark'),
                      cm.transition('colors'),
                    )}
                  >
                    <span className="material-symbols-outlined">send</span>
                  </button>
                </div>
              </>
            )}

            {showParticipants && (
              <ul className={cm.cn(cm.flex1, cm.sp('p', 2), cm.stack(1), cm.overflow('auto', 'y'))}>
                {participants.map((p) => (
                  <li
                    key={p.id}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between' }),
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.cornerRadius('lg'),
                      cm.when({ on: 'hover' }).bgColor('surface', 5),
                    )}
                  >
                    <div className={cm.flex({ align: 'center', gap: 3 })}>
                      <div
                        className={cm.cn(
                          cm.w(8),
                          cm.h(8),
                          cm.cornerRadius('full'),
                          cm.bgColor('primary', 30),
                          cm.display('flex'),
                          cm.alignItems('center'),
                          cm.justifyContent('center'),
                          cm.textSize('xs'),
                          cm.fontWeight('bold'),
                        )}
                      >
                        {p.user_name.charAt(0)}
                      </div>
                      <div>
                        <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                          {p.user_name}
                        </p>
                        {p.role && (
                          <p className={cm.cn(cm.textSize('xs'), cm.textColor('primary'))}>
                            {p.role}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className={cm.flex({ align: 'center', gap: 2 })}>
                      {p.hand_raised && (
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textColor('warning'),
                            cm.textSize('base'),
                          )}
                        >
                          pan_tool
                        </span>
                      )}
                      {!p.audio_enabled && (
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textColor('error'),
                            cm.textSize('base'),
                          )}
                        >
                          mic_off
                        </span>
                      )}
                      {!p.video_enabled && (
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textColor('white', 40),
                            cm.textSize('base'),
                          )}
                        >
                          videocam_off
                        </span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        )}
      </div>

      <footer
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 2 }),
          cm.sp('px', 3),
          cm.when({ from: 'sm' }).sp('px', 6),
          cm.h({ px: 72 }),
          cm.flexShrink(0),
          cm.bgColor('foreground', 60),
          cm.backdropBlur('xl'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('surface', undefined, 10),
          cm.zIndex(30),
        )}
      >
        <div
          className={cm.cn(
            cm.textSize('xs'),
            cm.display('hidden'),
            cm.when({ from: 'sm' }).display('block'),
            cm.tabularNumbers,
            cm.textColor('white', 60),
          )}
        >
          {elapsedLabel}
        </div>
        {/* The seven in-call controls need ~430px — on phones they live in a
            horizontally scrollable strip instead of overflowing the bar. */}
        <div className={cm.cn(cm.flex1, cm.flex({ align: 'center' }), cm.minW(0))}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 2 }),
              cm.overflow('auto', 'x'),
              cm.sp('py', 2),
            )}
          >
            <ControlButton
              icon={audioEnabled ? 'mic' : 'mic_off'}
              label={
                audioEnabled
                  ? t('meeting.mute', {}, { defaultValue: 'Mute' })
                  : t('meeting.unmute', {}, { defaultValue: 'Unmute' })
              }
              active={!audioEnabled}
              onClick={() => {
                const next = !audioEnabled
                setAudioEnabled(next)
                track({
                  name: next ? 'participant.unmuted' : 'participant.muted',
                  properties: { meeting_id: id },
                })
              }}
            />
            <ControlButton
              icon={videoEnabled ? 'videocam' : 'videocam_off'}
              label={
                videoEnabled
                  ? t('meeting.stopVideo', {}, { defaultValue: 'Stop video' })
                  : t('meeting.startVideo', {}, { defaultValue: 'Start video' })
              }
              active={!videoEnabled}
              onClick={() => {
                const next = !videoEnabled
                setVideoEnabled(next)
                track({
                  name: next ? 'participant.video_on' : 'participant.video_off',
                  properties: { meeting_id: id },
                })
              }}
            />
            <ControlButton
              icon="screen_share"
              label={
                screenSharing
                  ? t('meeting.stopShare', {}, { defaultValue: 'Stop sharing' })
                  : t('meeting.shareScreen', {}, { defaultValue: 'Share screen' })
              }
              active={screenSharing}
              onClick={() => {
                const next = !screenSharing
                setScreenSharing(next)
                track({
                  name: next ? 'meeting.screen_share_started' : 'meeting.screen_share_stopped',
                  properties: { meeting_id: id },
                })
              }}
            />
            <ControlButton
              icon="pan_tool"
              label={
                handRaised
                  ? t('meeting.lowerHand', {}, { defaultValue: 'Lower hand' })
                  : t('meeting.raiseHand', {}, { defaultValue: 'Raise hand' })
              }
              active={handRaised}
              onClick={() => {
                const next = !handRaised
                setHandRaised(next)
                if (next) {
                  track({
                    name: 'meeting.hand_raised',
                    properties: { meeting_id: id },
                  })
                }
              }}
            />
            <ControlButton
              icon="fiber_manual_record"
              label={
                recording
                  ? t('meeting.stopRecording', {}, { defaultValue: 'Stop recording' })
                  : t('meeting.record', {}, { defaultValue: 'Record' })
              }
              active={recording}
              tone={recording ? 'recording' : undefined}
              onClick={() => {
                const next = !recording
                setRecording(next)
                track({
                  name: next ? 'meeting.recording_started' : 'meeting.recording_stopped',
                  properties: { meeting_id: id },
                })
              }}
            />
            <ControlButton
              icon="chat"
              label={t('meeting.chat', {}, { defaultValue: 'Chat' })}
              active={showChat}
              onClick={() => {
                setShowChat((v) => !v)
                setShowParticipants(false)
              }}
            />
            <ControlButton
              icon="people"
              label={t('meeting.participantsList', {}, { defaultValue: 'Participants' })}
              active={showParticipants}
              onClick={() => {
                setShowParticipants((v) => !v)
                setShowChat(false)
              }}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={leaveMeeting}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 2 }),
            cm.sp('px', 4),
            cm.when({ from: 'sm' }).sp('px', 6),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.roundedFull,
            cm.h(10),
            cm.flexShrink(0),
            cm.bgColor('error'),
            cm.textColor('on-error'),
            cm.when({ on: 'hover' }).bgColor('error-active'),
            cm.transition('colors'),
            cm.shadow('lg'),
            cm.shadowColor('error', 40),
          )}
        >
          <span className="material-symbols-outlined">call_end</span>
          <span className={cm.cn(cm.display('hidden'), cm.when({ from: 'sm' }).display('inline'))}>
            {t('meeting.leave', {}, { defaultValue: 'Leave' })}
          </span>
        </button>
      </footer>
    </div>
  )
}

function ParticipantTile({ participant }: { participant: Participant }) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.position('relative'),
        cm.aspectRatio('video'),
        cm.cornerRadius('xl'),
        cm.overflow('hidden'),
        cm.bgColor('participant-tile'),
        participant.is_speaking
          ? cm.cn(cm.ring({ px: 3 }), cm.ringColor('success'))
          : participant.is_pinned
            ? cm.cn(cm.ring({ px: 3 }), cm.ringColor('primary'))
            : '',
      )}
    >
      {participant.video_enabled ? (
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.position('absolute'),
            cm.inset(0),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary', 30),
            cm.gradientVia('primary-dark', 40),
            cm.gradientTo('secondary', 30),
          )}
        >
          <div
            className={cm.cn(
              cm.w(12),
              cm.h(12),
              cm.when({ from: 'sm' }).w(20),
              cm.when({ from: 'sm' }).h(20),
              cm.cornerRadius('full'),
              cm.bgColor('surface', 15),
              cm.backdropBlur('md'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.textSize('2xl'),
              cm.when({ from: 'sm' }).textSize('3xl'),
              cm.fontWeight('bold'),
            )}
          >
            {participant.user_name.charAt(0)}
          </div>
        </div>
      ) : (
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.position('absolute'),
            cm.inset(0),
          )}
        >
          <div
            className={cm.cn(
              cm.w(12),
              cm.h(12),
              cm.when({ from: 'sm' }).w(20),
              cm.when({ from: 'sm' }).h(20),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.textSize('2xl'),
              cm.when({ from: 'sm' }).textSize('3xl'),
              cm.fontWeight('bold'),
              cm.textColor('on-primary'),
            )}
          >
            {participant.user_name.charAt(0)}
          </div>
        </div>
      )}
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('bottom', 2),
          cm.offset('left', 2),
          cm.sp('px', 2),
          cm.sp('py', 1),
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.cornerRadius('default'),
          cm.bgColor('foreground', 60),
          cm.backdropBlur('md'),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(2),
        )}
      >
        {!participant.audio_enabled && (
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'), cm.textColor('error'))}>
            mic_off
          </span>
        )}
        {participant.user_name}
      </div>
      {participant.hand_raised && (
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('top', 2),
            cm.offset('right', 2),
            cm.w(7),
            cm.h(7),
            cm.cornerRadius('full'),
            cm.bgColor('warning'),
            cm.textColor('foreground'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.shadow('lg'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>pan_tool</span>
        </div>
      )}
    </div>
  )
}

function ControlButton({
  icon,
  label,
  active,
  tone,
  onClick,
}: {
  icon: string
  label: string
  active: boolean
  tone?: 'recording'
  onClick: () => void
}) {
  const cm = getClassMap()
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.w(12),
        cm.h(12),
        cm.flexShrink(0),
        cm.cornerRadius('full'),
        cm.transition('all'),
        tone === 'recording' && active
          ? cm.cn(
              cm.bgColor('error'),
              cm.textColor('on-error'),
              cm.shadow('lg'),
              cm.shadowColor('error', 40),
            )
          : active
            ? cm.cn(cm.bgColor('surface', 25), cm.textColor('white'))
            : cm.cn(
                cm.bgColor('surface', 10),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).bgColor('surface', 20),
              ),
      )}
    >
      <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>{icon}</span>
    </button>
  )
}
