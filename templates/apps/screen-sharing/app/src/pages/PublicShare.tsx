import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from '../components/BrandWordmark.js'
import { RecordingIndicator } from '../components/RecordingIndicator.js'

interface PublicRecording {
  id: string
  title: string
  description?: string | null
  duration_ms?: number | null
  view_count?: number | null
  video_url?: string | null
  transcript?: string | null
  created_at?: string | null
}

/**
 * Builds a WebVTT captions resource from the recording's transcript — a
 * single cue spanning the full duration (per-cue timing arrives with the
 * transcript pipeline). Recordings without a transcript get a valid,
 * cue-less track so the player's caption slot is still wired.
 */
function captionsFromTranscript(transcript?: string | null, durationMs?: number | null): string {
  if (!transcript) return `data:text/vtt,${encodeURIComponent('WEBVTT')}`
  const totalSec = Math.max(1, Math.round((durationMs ?? 0) / 1000) || 3600)
  const hh = String(Math.floor(totalSec / 3600)).padStart(2, '0')
  const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0')
  const ss = String(totalSec % 60).padStart(2, '0')
  const vtt = `WEBVTT\n\n00:00:00.000 --> ${hh}:${mm}:${ss}.000\n${transcript}`
  return `data:text/vtt,${encodeURIComponent(vtt)}`
}

function unwrapRecording(payload: unknown): PublicRecording | null {
  if (!payload || typeof payload !== 'object') return null
  const direct = payload as PublicRecording & { data?: unknown }
  if (typeof direct.id === 'string') return direct
  if (direct.data && typeof direct.data === 'object') {
    const inner = direct.data as PublicRecording
    if (typeof inner.id === 'string') return inner
  }
  return null
}

function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000))
  const m = Math.floor(totalSec / 60)
  const sec = (totalSec % 60).toString().padStart(2, '0')
  return `${m}:${sec}`
}

export function PublicShare() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { token } = useParams<{ token: string }>()
  const http = useHttpClient()
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [recording, setRecording] = useState<PublicRecording | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    http
      .get(`/api/recordings/shared/${token}`)
      .then((res) => {
        if (cancelled) return
        const data = unwrapRecording(res?.data)
        if (!data) {
          throw new Error('Recording not found')
        }
        setRecording(data)
        // Viewer-funnel event: a share link actually resolved for a visitor.
        track({
          name: 'share.opened',
          properties: { recording_id: data.id },
        })
      })
      .catch(() => {
        if (cancelled) return
        setError(t('publicShare.error', {}, { defaultValue: 'This share link is unavailable.' }))
        setRecording(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, token, t])

  const togglePlay = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      void video.play().catch(() => {
        /* playback failure (e.g. placeholder url) is non-fatal */
      })
    } else {
      video.pause()
    }
  }

  return (
    <div
      data-mol-id="public-share-page"
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor({ var: '--color-bg-player' }),
        cm.textColor('white'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.sp('py', 5),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('surface', undefined, 10),
          cm.backdropBlur('md'),
          cm.bgColor('foreground', 20),
        )}
      >
        <Link to="/" className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
          <BrandWordmark
            as="span"
            size="lg"
            invert
            tagline={t('publicShare.tagline', {}, { defaultValue: 'Public clip' })}
          />
        </Link>
        <Link
          to="/signup"
          data-mol-id="public-share-signup"
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('xs'),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.cornerRadius('full'),
            cm.bgColor('surface'),
            cm.textColor({ var: '--color-brand-gradient-from' }),
            cm.when({ on: 'hover' }).bgColor('surface-secondary'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
          )}
        >
          {t(
            'publicShare.joinFree',
            { appName: APP_NAME },
            { defaultValue: 'Try {{appName}} free' },
          )}
        </Link>
      </header>

      <main
        className={cm.cn(
          cm.flex1,
          cm.sp('px', 6),
          cm.sp('py', 10),
          cm.maxW('2xl'),
          cm.sp('mx', 'auto'),
          cm.w('full'),
        )}
      >
        {loading ? (
          <p
            data-mol-id="public-share-loading"
            className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('white', 60))}
          >
            {t('publicShare.loading', {}, { defaultValue: 'Loading recording…' })}
          </p>
        ) : error || !recording ? (
          <div
            data-mol-id="public-share-error"
            role="alert"
            className={cm.cn(
              cm.sp('p', 8),
              cm.textCenter,
              cm.cornerRadius('2xl'),
              cm.bgColor('surface', 5),
              cm.borderWidth(),
              cm.borderColor('surface', undefined, 10),
            )}
          >
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('white', 70))}>
              {error ?? t('publicShare.notFound', {}, { defaultValue: 'Recording not found.' })}
            </p>
            <Link
              to="/"
              data-mol-id="public-share-error-back"
              className={cm.cn(
                cm.sp('mt', 4),
                cm.fontWeight('semibold'),
                cm.display('inline-block'),
                cm.textColor('white'),
              )}
            >
              {t('auth.backToHome', {}, { defaultValue: 'Back to home' })}
            </Link>
          </div>
        ) : (
          <>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between', gap: 3 }),
                cm.sp('mb', 4),
                cm.flexWrap('wrap'),
              )}
            >
              <RecordingIndicator state="ready" size="sm" />
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('white', 60),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontWeight('semibold'),
                )}
              >
                {t(
                  'common.countViews',
                  { count: recording.view_count ?? 0 },
                  { defaultValue: '{{count}} views' },
                )}
              </span>
            </div>

            <section
              className={cm.cn(
                cm.position('relative'),
                cm.aspectRatio('video'),
                cm.cornerRadius({ rem: 2 }),
                cm.overflow('hidden'),
                cm.shadow('2xl'),
                cm.shadowColor('black', 60),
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
                  cm.inset(0),
                  cm.appStyle('share-stage-glow'),
                )}
              />
              {recording.video_url ? (
                <video
                  ref={videoRef}
                  data-mol-id="public-share-video"
                  src={recording.video_url}
                  controls
                  preload="metadata"
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0),
                    cm.w('full'),
                    cm.h('full'),
                    cm.objectFit('cover'),
                    cm.bgColor('foreground'),
                  )}
                >
                  <track
                    kind="captions"
                    srcLang="en"
                    label={t('publicShare.captionsLabel', undefined, { defaultValue: 'Captions' })}
                    src={captionsFromTranscript(recording.transcript, recording.duration_ms)}
                  />
                </video>
              ) : (
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.position('absolute'),
                    cm.inset(0),
                    cm.textColor('white', 70),
                    cm.textSize('sm'),
                  )}
                >
                  {t('publicShare.noVideo', {}, { defaultValue: 'Recording is still uploading.' })}
                </div>
              )}
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.pointerEvents('none'),
                )}
              >
                <button
                  type="button"
                  data-mol-id="public-share-play"
                  onClick={togglePlay}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(24),
                    cm.h(24),
                    cm.pointerEvents('auto'),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface', 95),
                    cm.textColor({ var: '--color-brand-gradient-from' }),
                    cm.shadow('2xl'),
                    cm.when({ on: 'hover' }).scale(105),
                    cm.transition('transform'),
                    cm.opacity(80),
                    cm.when({ on: 'hover' }).opacity(100),
                  )}
                  aria-label={t('publicShare.play', {}, { defaultValue: 'Play recording' })}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('6xl'))}>play_arrow</span>
                </button>
              </div>
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('bottom', 4),
                  cm.offset('right', 4),
                  cm.cornerRadius('md'),
                  cm.bgColor('foreground', 75),
                  cm.textColor('white'),
                  cm.textSize('xs'),
                  cm.fontFamily('mono'),
                  cm.fontWeight('semibold'),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                )}
              >
                {formatTime(recording.duration_ms ?? 0)}
              </span>
            </section>

            <section className={cm.cn(cm.stack(3), cm.sp('mt', 6))}>
              <h1
                data-mol-id="public-share-title"
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight({ ratio: 1.05 }),
                  cm.fontWeight('extrabold'),
                )}
              >
                {recording.title}
              </h1>
              {recording.description ? (
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('white', 80),
                    cm.lineHeight('relaxed'),
                    cm.maxW('2xl'),
                  )}
                >
                  {recording.description}
                </p>
              ) : null}
            </section>

            <section
              className={cm.cn(
                cm.sp('p', 8),
                cm.sp('mt', 10),
                cm.position('relative'),
                cm.overflow('hidden'),
                cm.cornerRadius({ rem: 2 }),
                cm.textAlign('center'),
                cm.shadow('2xl'),
                cm.shadowColor({ var: '--color-brand-gradient-from' }, 30),
                cm.gradientDirection('br'),
                cm.gradientFrom({ var: '--color-brand-gradient-from' }),
                cm.gradientTo({ var: '--color-brand-gradient-to' }),
              )}
            >
              <div
                className={cm.cn(
                  cm.pointerEvents('none'),
                  cm.position('absolute'),
                  cm.offset('top', -20),
                  cm.offset('right', -20),
                  cm.w(72),
                  cm.h(72),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface', 15),
                  cm.blur('3xl'),
                )}
              />
              <h2
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('3xl'),
                  cm.when({ from: 'md' }).textSize('4xl'),
                  cm.letterSpacing('tight'),
                  cm.position('relative'),
                  cm.fontWeight('extrabold'),
                )}
              >
                {t(
                  'publicShare.cta.title',
                  {},
                  { defaultValue: 'Record clips like this in 30 seconds' },
                )}
              </h2>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('mt', 3),
                  cm.opacity(90),
                  cm.position('relative'),
                  cm.maxW('md'),
                  cm.sp('mx', 'auto'),
                )}
              >
                {t(
                  'publicShare.cta.body',
                  { appName: APP_NAME },
                  {
                    defaultValue:
                      'Free for unlimited 5-minute clips on {{appName}}. No card required.',
                  },
                )}
              </p>
              <Link
                to="/signup"
                data-mol-id="public-share-cta"
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.sp('mt', 6),
                  cm.fontWeight('bold'),
                  cm.display('inline-block'),
                  cm.position('relative'),
                  cm.cornerRadius('full'),
                  cm.bgColor('surface'),
                  cm.textColor({ var: '--color-brand-gradient-from' }),
                  cm.when({ on: 'hover' }).bgColor('surface-secondary'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textSize('sm'),
                  cm.shadow('lg'),
                )}
              >
                {t('publicShare.cta.button', {}, { defaultValue: 'Start recording free' })}
              </Link>
            </section>
          </>
        )}
      </main>

      <footer
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between' }),
          cm.sp('px', 8),
          cm.sp('py', 5),
          cm.textSize('xs'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('surface', undefined, 10),
          cm.textColor('white', 60),
        )}
      >
        <span>
          {t(
            'publicShare.footer.copy',
            { year: new Date().getFullYear(), appName: APP_NAME },
            { defaultValue: '© {{year}} {{appName}}. Async, made luminous.' },
          )}
        </span>
        <Link
          to="/login"
          className={cm.cn(cm.when({ on: 'hover' }).textColor('white'), cm.transition('colors'))}
        >
          {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
        </Link>
      </footer>
    </div>
  )
}
