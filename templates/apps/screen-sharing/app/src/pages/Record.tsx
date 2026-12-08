import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { RecordingIndicator } from '../components/RecordingIndicator.js'

type CaptureSource = 'screen' | 'camera' | 'screen+camera' | 'window'

interface SourceOption {
  id: CaptureSource
  label: string
  description: string
  icon: string
}

interface CreatedRecording {
  id: string
  share_token?: string | null
}

type Visibility = 'private' | 'workspace' | 'public'

function unwrapEnvelope(payload: unknown): CreatedRecording | null {
  if (!payload || typeof payload !== 'object') return null
  const direct = payload as { id?: string; share_token?: string | null; data?: unknown }
  if (typeof direct.id === 'string') {
    return { id: direct.id, share_token: direct.share_token ?? null }
  }
  if (direct.data && typeof direct.data === 'object') {
    const inner = direct.data as { id?: string; share_token?: string | null }
    if (typeof inner.id === 'string') {
      return { id: inner.id, share_token: inner.share_token ?? null }
    }
  }
  return null
}

export function Record() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const http = useHttpClient()

  const [source, setSource] = useState<CaptureSource>('screen+camera')
  const [micEnabled, setMicEnabled] = useState(true)
  const [camEnabled, setCamEnabled] = useState(true)
  const [recordingState, setRecordingState] = useState<'idle' | 'live' | 'paused'>('idle')
  const [elapsed, setElapsed] = useState(0)
  const [title, setTitle] = useState('')
  const [visibility, setVisibility] = useState<Visibility>('private')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const intervalRef = useRef<number | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<BlobPart[]>([])

  useEffect(() => {
    if (recordingState === 'live') {
      intervalRef.current = window.setInterval(() => setElapsed((e) => e + 1), 1000)
    } else if (intervalRef.current) {
      window.clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current)
    }
  }, [recordingState])

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) track.stop()
        streamRef.current = null
      }
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        try {
          recorderRef.current.stop()
        } catch (_error) {
          // recorder already stopped — stop() on inactive recorder throws; safely ignorable
        }
      }
    }
  }, [])

  const sources: SourceOption[] = [
    {
      id: 'screen+camera',
      label: t('record.source.screenCamera', {}, { defaultValue: 'Screen + camera' }),
      description: t(
        'record.source.screenCameraBody',
        {},
        { defaultValue: 'Full screen with floating camera bubble' },
      ),
      icon: 'cast',
    },
    {
      id: 'screen',
      label: t('record.source.screen', {}, { defaultValue: 'Screen only' }),
      description: t(
        'record.source.screenBody',
        {},
        { defaultValue: 'Capture the entire display' },
      ),
      icon: 'desktop_windows',
    },
    {
      id: 'window',
      label: t('record.source.window', {}, { defaultValue: 'Specific window' }),
      description: t('record.source.windowBody', {}, { defaultValue: 'Pick a window to capture' }),
      icon: 'tab',
    },
    {
      id: 'camera',
      label: t('record.source.camera', {}, { defaultValue: 'Camera only' }),
      description: t(
        'record.source.cameraBody',
        {},
        { defaultValue: 'Talking-head video without screen' },
      ),
      icon: 'videocam',
    },
  ]

  const formatElapsed = (s: number) => {
    const m = Math.floor(s / 60)
    const sec = (s % 60).toString().padStart(2, '0')
    return `${m.toString().padStart(2, '0')}:${sec}`
  }

  const startCapture = async () => {
    setError(null)
    setElapsed(0)
    chunksRef.current = []
    const md = (typeof navigator !== 'undefined' ? navigator.mediaDevices : null) as
      | (MediaDevices & {
          getDisplayMedia?: (constraints?: DisplayMediaStreamOptions) => Promise<MediaStream>
        })
      | null
    if (md && typeof md.getDisplayMedia === 'function') {
      try {
        const stream = await md.getDisplayMedia({ video: true, audio: micEnabled })
        streamRef.current = stream
        const recorder = new MediaRecorder(stream)
        recorderRef.current = recorder
        recorder.addEventListener('dataavailable', (e) => {
          if (e.data && e.data.size > 0) chunksRef.current.push(e.data)
        })
        recorder.start(1000)
      } catch (err) {
        // permission denied or unsupported — fall back to manual save
        console.warn('[record] capture unavailable, falling back to manual save', err)
      }
    }
    setRecordingState('live')
  }

  const handlePause = () => {
    setRecordingState((s) => {
      const next = s === 'live' ? 'paused' : 'live'
      const recorder = recorderRef.current
      if (recorder) {
        try {
          if (next === 'paused' && recorder.state === 'recording') recorder.pause()
          if (next === 'live' && recorder.state === 'paused') recorder.resume()
        } catch (err) {
          console.warn('[record] pause/resume failed', err)
        }
      }
      return next
    })
  }

  const handleStop = async () => {
    if (saving) return
    setSaving(true)
    setError(null)

    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      await new Promise<void>((resolve) => {
        const recorder = recorderRef.current!
        const onStop = () => {
          recorder.removeEventListener('stop', onStop)
          resolve()
        }
        recorder.addEventListener('stop', onStop)
        try {
          recorder.stop()
        } catch (_error) {
          // recorder may already be inactive — resolve immediately so save proceeds
          resolve()
        }
      })
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop()
      streamRef.current = null
    }
    recorderRef.current = null

    const finalElapsed = elapsed
    setRecordingState('idle')

    let videoUrl = ''
    if (chunksRef.current.length > 0) {
      try {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' })
        videoUrl = URL.createObjectURL(blob)
      } catch (_error) {
        // Blob/URL creation failed (e.g. no chunks) — fall back to placeholder URL below
        videoUrl = ''
      }
    }
    if (!videoUrl) {
      videoUrl = `local://recording/${Date.now()}.webm`
    }

    const payload = {
      title: title.trim() || t('record.untitled', {}, { defaultValue: 'Untitled recording' }),
      visibility,
      video_url: videoUrl,
      duration_ms: finalElapsed * 1000,
    }
    try {
      const res = await http.post<CreatedRecording>('/api/recordings', payload)
      const created = unwrapEnvelope(res?.data)
      if (!created) {
        throw new Error('Server returned no recording id')
      }
      track({
        name: 'recording.created',
        properties: {
          recording_id: created.id,
          duration_ms: finalElapsed * 1000,
          visibility,
          source,
        },
      })
      navigate(`/recordings/${created.id}`)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('record.save.error', {}, { defaultValue: 'Failed to save recording.' }),
      )
      setSaving(false)
    }
  }

  return (
    <div
      data-mol-id="record-page"
      className={cm.cn(cm.stack(8), cm.maxW('2xl'), cm.sp('mx', 'auto'))}
    >
      <header className={cm.stack(2)}>
        <span
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.bgColor('surface-container-lowest'),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize({ px: 10 }),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.25 }),
            cm.textColor('on-surface-variant'),
            cm.w('fit'),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('base'),
              cm.textColor({ var: '--color-brand-gradient-from' }),
            )}
          >
            fiber_manual_record
          </span>
          {t('record.eyebrow', {}, { defaultValue: 'Capture studio' })}
        </span>
        <h1
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('4xl'),
            cm.when({ from: 'md' }).textSize('5xl'),
            cm.letterSpacing('tight'),
            cm.lineHeight({ ratio: 1.05 }),
            cm.fontWeight('extrabold'),
            cm.textColor('on-surface'),
          )}
        >
          {t('record.title', {}, { defaultValue: 'Set up your next clip' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('xl'))}>
          {t(
            'record.subtitle',
            { appName: APP_NAME },
            {
              defaultValue:
                'Pick a source, check your inputs, and start the broadcast — {{appName}} handles the rest.',
            },
          )}
        </p>
      </header>

      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.shadow('xl'),
          cm.shadowColor({ var: '--color-brand-gradient-from' }, 20),
          cm.gradientDirection('br'),
          cm.gradientFrom({ var: '--color-brand-deep-a' }),
          cm.gradientVia({ var: '--color-brand-deep-b' }),
          cm.gradientTo({ var: '--color-brand-gradient-from' }),
        )}
      >
        <div
          className={cm.cn(
            cm.pointerEvents('none'),
            cm.position('absolute'),
            cm.offset('top', -24),
            cm.offset('right', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('cyan-300', 20),
            cm.blur('3xl'),
          )}
        />
        <div
          className={cm.cn(
            cm.pointerEvents('none'),
            cm.position('absolute'),
            cm.offset('bottom', -24),
            cm.offset('left', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('fuchsia-400', 20),
            cm.blur('3xl'),
          )}
        />
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 4 }),
            cm.position('relative'),
          )}
        >
          <RecordingIndicator
            state={
              recordingState === 'live' ? 'live' : recordingState === 'paused' ? 'paused' : 'idle'
            }
            size="lg"
          />
          <span
            data-mol-id="record-elapsed"
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.tabularNumbers,
              cm.textSize('2xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
            )}
          >
            {formatElapsed(elapsed)}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.sp('mt', 6),
            cm.aspectRatio('video'),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('surface', undefined, 15),
            cm.bgColor('foreground', 40),
            cm.overflow('hidden'),
            cm.flex({ align: 'center', justify: 'center' }),
          )}
        >
          {recordingState === 'idle' ? (
            <div className={cm.cn(cm.stack(2), cm.textCenter)}>
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize('6xl'),
                  cm.textColor('white', 40),
                  cm.sp('mx', 'auto'),
                )}
              >
                {sources.find((s) => s.id === source)?.icon ?? 'cast'}
              </span>
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 70))}>
                {t(
                  'record.preview.placeholder',
                  {},
                  { defaultValue: 'Preview appears here once you press Start' },
                )}
              </p>
            </div>
          ) : (
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.appStyle('record-stage-glow'),
              )}
            />
          )}
          {camEnabled && recordingState !== 'idle' && (
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.position('absolute'),
                cm.offset('bottom', 4),
                cm.offset('right', 4),
                cm.w(24),
                cm.h(24),
                cm.cornerRadius('full'),
                cm.borderWidth(2),
                cm.borderColor('surface', undefined, 80),
                cm.gradientDirection('br'),
                cm.gradientFrom('fuchsia-500'),
                cm.gradientTo('cyan-500'),
                cm.textSize('3xl'),
                cm.fontWeight('bold'),
                cm.shadow('2xl'),
              )}
            >
              {t('record.camBubbleInitial', {}, { defaultValue: 'YO' })}
            </div>
          )}
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 3 }),
            cm.sp('mt', 6),
            cm.position('relative'),
            cm.flexWrap('wrap'),
          )}
        >
          {recordingState === 'idle' ? (
            <button
              type="button"
              data-mol-id="record-start"
              onClick={() => {
                void startCapture()
              }}
              disabled={saving}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.cornerRadius('full'),
                cm.bgColor('red-500'),
                cm.when({ on: 'hover' }).bgColor('red-600'),
                cm.textColor('white'),
                cm.shadow('lg'),
                cm.shadowColor('red-500', 40),
                cm.transition('all'),
                cm.when({ on: 'active' }).scale(95),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>
                fiber_manual_record
              </span>
              {t('record.action.start', {}, { defaultValue: 'Start recording' })}
            </button>
          ) : (
            <>
              <button
                type="button"
                data-mol-id="record-pause"
                onClick={handlePause}
                disabled={saving}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface', 15),
                  cm.backdropBlur('md'),
                  cm.when({ on: 'hover' }).bgColor('surface', 25),
                  cm.textColor('white'),
                  cm.borderWidth(),
                  cm.borderColor('surface', undefined, 20),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>
                  {recordingState === 'live' ? 'pause' : 'play_arrow'}
                </span>
                {recordingState === 'live'
                  ? t('common.pause', {}, { defaultValue: 'Pause' })
                  : t('common.resume', {}, { defaultValue: 'Resume' })}
              </button>
              <button
                type="button"
                data-mol-id="record-stop"
                onClick={() => {
                  void handleStop()
                }}
                disabled={saving}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface'),
                  cm.textColor({ var: '--color-brand-gradient-from' }),
                  cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                  cm.shadow('lg'),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>stop</span>
                {saving
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : t('record.action.stop', {}, { defaultValue: 'Stop & save' })}
              </button>
            </>
          )}
        </div>
      </section>

      <section
        data-mol-id="record-metadata"
        className={cm.cn(
          cm.sp('p', 6),
          cm.stack(4),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant'),
          cm.bgColor('surface-container-lowest'),
          cm.shadow('sm'),
        )}
      >
        <h2
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('record.metadata.title', {}, { defaultValue: 'Clip details' })}
        </h2>
        <label className={cm.cn(cm.stack(1))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('form.title', {}, { defaultValue: 'Title' })}
          </span>
          <input
            type="text"
            data-mol-id="record-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t(
              'record.field.titlePlaceholder',
              {},
              { defaultValue: 'Sprint demo: comments timeline' },
            )}
            disabled={saving}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface-container-lowest'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              cm.outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor({ var: '--color-brand-gradient-from' }, 40),
            )}
          />
        </label>
        <label className={cm.cn(cm.stack(1))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('record.field.visibility', {}, { defaultValue: 'Visibility' })}
          </span>
          <select
            data-mol-id="record-visibility"
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as Visibility)}
            disabled={saving}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.cornerRadius('lg'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface-container-lowest'),
              cm.textColor('on-surface'),
              cm.outline('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor({ var: '--color-brand-gradient-from' }, 40),
            )}
          >
            <option value="private">
              {t('record.visibility.private', {}, { defaultValue: 'Private (only me)' })}
            </option>
            <option value="workspace">
              {t('nav.workspace', {}, { defaultValue: 'Workspace' })}
            </option>
            <option value="public">
              {t('record.visibility.public', {}, { defaultValue: 'Public link' })}
            </option>
          </select>
        </label>
      </section>

      {error ? (
        <p
          data-mol-id="record-error"
          role="alert"
          className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
        >
          {error}
        </p>
      ) : null}

      <section className={cm.stack(3)}>
        <h2 className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.textColor('on-surface'))}>
          {t('record.sources.title', {}, { defaultValue: 'Source' })}
        </h2>
        <div
          className={cm.cn(cm.grid({ cols: 1, gap: 'md' }), cm.when({ from: 'sm' }).gridColumns(2))}
        >
          {sources.map((opt) => {
            const active = opt.id === source
            return (
              <button
                key={opt.id}
                type="button"
                data-mol-id={`record-source-${opt.id}`}
                onClick={() => setSource(opt.id)}
                className={cm.cn(
                  cm.flex({ align: 'start', gap: 3 }),
                  cm.sp('p', 4),
                  cm.textAlign('left'),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(4, 'left'),
                  cm.transition('all'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  active
                    ? cm.cn(
                        cm.borderColor({ var: '--color-brand-gradient-from' }),
                        cm.gradientDirection('br'),
                        cm.gradientFrom({ var: '--color-brand-gradient-from' }, 10),
                        cm.gradientTo({ var: '--color-brand-gradient-to' }, 5),
                        cm.shadow('md'),
                        cm.shadowColor({ var: '--color-brand-gradient-from' }, 10),
                      )
                    : cm.cn(
                        cm.borderColor('outline-variant'),
                        cm.bgColor('surface-container-lowest'),
                        cm
                          .when({ on: 'hover' })
                          .borderColor({ var: '--color-brand-gradient-to' }, undefined, 40),
                      ),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(11),
                    cm.h(11),
                    cm.cornerRadius('xl'),
                    cm.flexShrink(0),
                    active
                      ? cm.cn(
                          cm.gradientDirection('br'),
                          cm.gradientFrom({ var: '--color-brand-gradient-from' }),
                          cm.gradientTo({ var: '--color-brand-gradient-to' }),
                          cm.textColor('white'),
                        )
                      : cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant')),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>{opt.icon}</span>
                </div>
                <div className={cm.flex1}>
                  <div
                    className={cm.cn(
                      cm.fontWeight('bold'),
                      cm.textSize('sm'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {opt.label}
                  </div>
                  <div
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 0.5),
                    )}
                  >
                    {opt.description}
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </section>

      <section
        className={cm.cn(cm.grid({ cols: 1, gap: 'md' }), cm.when({ from: 'md' }).gridColumns(2))}
      >
        <InputToggleCard
          icon="mic"
          molId="record-mic-toggle"
          label={t('record.input.mic', {}, { defaultValue: 'Microphone' })}
          deviceLabel={t(
            'record.input.micDevice',
            {},
            { defaultValue: 'System default microphone' },
          )}
          enabled={micEnabled}
          onToggle={() => setMicEnabled((v) => !v)}
        />
        <InputToggleCard
          icon="videocam"
          molId="record-cam-toggle"
          label={t('record.input.cam', {}, { defaultValue: 'Camera' })}
          deviceLabel={t('record.input.camDevice', {}, { defaultValue: 'System default camera' })}
          enabled={camEnabled}
          onToggle={() => setCamEnabled((v) => !v)}
        />
      </section>
    </div>
  )
}

function InputToggleCard({
  icon,
  label,
  deviceLabel,
  enabled,
  onToggle,
  molId,
}: {
  icon: string
  label: string
  deviceLabel: string
  enabled: boolean
  onToggle: () => void
  molId?: string
}) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 5),
        cm.flex({ align: 'center', gap: 3 }),
        cm.cornerRadius('2xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant'),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('sm'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.w(11),
          cm.h(11),
          cm.cornerRadius('xl'),
          cm.flexShrink(0),
          enabled
            ? cm.cn(
                cm.gradientDirection('br'),
                cm.gradientFrom({ var: '--color-brand-gradient-from' }),
                cm.gradientTo({ var: '--color-brand-gradient-to' }),
                cm.textColor('white'),
              )
            : cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant')),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>
          {enabled ? icon : `${icon}_off`}
        </span>
      </div>
      <div className={cm.flex1}>
        <div
          className={cm.cn(cm.fontWeight('bold'), cm.textSize('sm'), cm.textColor('on-surface'))}
        >
          {label}
        </div>
        <div
          className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'), cm.textTruncate)}
        >
          {deviceLabel}
        </div>
      </div>
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={enabled}
        aria-label={label}
        data-mol-id={molId}
        className={cm.cn(
          cm.position('relative'),
          cm.display('inline-flex'),
          cm.h(10),
          cm.w(12),
          cm.flexShrink(0),
          cm.alignItems('center'),
          cm.cornerRadius('full'),
          cm.transition('colors'),
          enabled
            ? cm.cn(
                cm.gradientDirection('r'),
                cm.gradientFrom({ var: '--color-brand-gradient-from' }),
                cm.gradientTo({ var: '--color-brand-gradient-to' }),
              )
            : cm.bgColor('surface-container'),
        )}
      >
        <span
          className={cm.cn(
            cm.display('inline-block'),
            cm.h(6),
            cm.w(6),
            '',
            cm.cornerRadius('full'),
            cm.bgColor('surface'),
            cm.shadow(),
            cm.transition('transform'),
            enabled ? cm.translateX(5) : cm.translateX(1),
          )}
        />
      </button>
    </div>
  )
}
