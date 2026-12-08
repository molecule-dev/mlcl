import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { RecordingIndicator } from '../components/RecordingIndicator.js'
import { ShareLinkCard } from '../components/ShareLinkCard.js'

interface RecordingRow {
  id: string
  title: string
  description?: string | null
  duration_ms?: number | null
  view_count?: number | null
  comment_count?: number | null
  visibility?: 'private' | 'workspace' | 'public' | 'password'
  status?: string | null
  share_token?: string | null
  video_url?: string | null
  transcript?: string | null
  comments_allowed?: boolean
  expires_at?: string | null
  share_password_hash?: string | null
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

interface CommentRow {
  id: string
  content: string
  timestamp_ms?: number | null
  user_id?: string | null
  name?: string | null
  parent_comment_id?: string | null
  created_at?: string | null
}

function unwrapRecording(payload: unknown): RecordingRow | null {
  if (!payload || typeof payload !== 'object') return null
  const direct = payload as RecordingRow & { data?: unknown }
  if (typeof direct.id === 'string') return direct
  if (direct.data && typeof direct.data === 'object') {
    const inner = direct.data as RecordingRow
    if (typeof inner.id === 'string') return inner
  }
  return null
}

function unwrapList<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[]
  if (payload && typeof payload === 'object') {
    const data = (payload as { data?: unknown }).data
    if (Array.isArray(data)) return data as T[]
  }
  return []
}

function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.round(ms / 1000))
  const m = Math.floor(totalSec / 60)
  const sec = (totalSec % 60).toString().padStart(2, '0')
  return `${m}:${sec}`
}

function visibilityToCard(v?: string | null): 'public' | 'team' | 'private' {
  if (v === 'public') return 'public'
  if (v === 'workspace') return 'team'
  return 'private'
}

function deriveInitials(name?: string | null, fallback?: string | null): string {
  const candidate = (name || fallback || '?').trim()
  const parts = candidate.split(/[\s_-]+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[1][0]).toUpperCase()
}

export function RecordingDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const [recording, setRecording] = useState<RecordingRow | null>(null)
  const [comments, setComments] = useState<CommentRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [progressMs, setProgressMs] = useState(0)
  const [draft, setDraft] = useState('')
  const [posting, setPosting] = useState(false)
  const [postError, setPostError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    try {
      const [recRes, commentsRes] = await Promise.all([
        http.get(`/api/recordings/${id}`),
        http.get(`/api/comments/${id}`),
      ])
      const rec = unwrapRecording(recRes?.data)
      if (!rec) {
        throw new Error('Recording not found')
      }
      setRecording(rec)
      setComments(unwrapList<CommentRow>(commentsRes?.data))
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('recordingDetail.error', {}, { defaultValue: 'Failed to load recording.' }),
      )
      setRecording(null)
      setComments([])
    } finally {
      setLoading(false)
    }
  }, [http, id, t])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const durationMs = recording?.duration_ms ?? 0
  const progressPercent =
    durationMs > 0 ? Math.min(100, Math.round((progressMs / durationMs) * 100)) : 0

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!id || !draft.trim() || posting) return
    setPosting(true)
    setPostError(null)
    try {
      await http.post(`/api/comments/${id}`, {
        content: draft.trim(),
        timestamp_ms: progressMs,
      })
      track({
        name: 'comment.created',
        properties: { recording_id: id, timestamp_ms: progressMs },
      })
      setDraft('')
      await refresh()
    } catch (err) {
      setPostError(
        err instanceof Error
          ? err.message
          : t('recordingDetail.comment.error', {}, { defaultValue: 'Failed to post comment.' }),
      )
    } finally {
      setPosting(false)
    }
  }

  const togglePlay = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      void video.play().catch(() => {
        /* playback may fail for placeholder URLs in tests */
      })
    } else {
      video.pause()
    }
  }

  const seekTo = (ms: number) => {
    setProgressMs(ms)
    const video = videoRef.current
    if (video && Number.isFinite(video.duration)) {
      try {
        video.currentTime = Math.min(video.duration, ms / 1000)
      } catch (_error) {
        // video not yet loaded or seek not supported — seek silently ignored
      }
    }
  }

  if (loading) {
    return (
      <div
        data-mol-id="recording-detail-loading"
        className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textMuted)}
      >
        {t('recordingDetail.loading', {}, { defaultValue: 'Loading recording…' })}
      </div>
    )
  }

  if (error || !recording) {
    return (
      <div
        data-mol-id="recording-detail-error"
        className={cm.cn(
          cm.sp('p', 8),
          cm.textCenter,
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('error', undefined, 30),
          cm.bgColor('error', 5),
        )}
      >
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>
          {error ?? t('recordingDetail.notFound', {}, { defaultValue: 'Recording not found.' })}
        </p>
        <Link
          to="/library"
          data-mol-id="recording-detail-back-on-error"
          className={cm.cn(
            cm.sp('mt', 4),
            cm.fontWeight('semibold'),
            cm.display('inline-block'),
            cm.textColor({ var: '--color-brand-gradient-from' }),
          )}
        >
          {t('recordingDetail.backToLibrary', {}, { defaultValue: 'Back to library' })}
        </Link>
      </div>
    )
  }

  const cardVisibility = visibilityToCard(recording.visibility)
  const shareToken = recording.share_token ?? null
  const shareUrl = shareToken
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/share/${shareToken}`
    : ''

  return (
    <div
      data-mol-id="recording-detail-page"
      className={cm.cn(cm.stack(8), cm.maxW('2xl'), cm.sp('mx', 'auto'))}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 3 }),
          cm.flexWrap('wrap'),
        )}
      >
        <Link
          to="/library"
          data-mol-id="recording-detail-back"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 1 }),
            cm.fontWeight('semibold'),
            cm.textSize('xs'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>arrow_back</span>
          {t('recordingDetail.backToLibrary', {}, { defaultValue: 'Back to library' })}
        </Link>
        <RecordingIndicator
          state={recording.status === 'processing' ? 'processing' : 'ready'}
          size="sm"
        />
      </div>

      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.aspectRatio('video'),
          cm.shadow('2xl'),
          cm.shadowColor('black', 40),
          cm.gradientDirection('br'),
          cm.gradientFrom({ var: '--color-bg-player' }),
          cm.gradientVia({ var: '--color-brand-deep-a' }),
          cm.gradientTo({ var: '--color-brand-deep-b' }),
        )}
      >
        <div
          className={cm.cn(
            cm.pointerEvents('none'),
            cm.position('absolute'),
            cm.inset(0),
            cm.appStyle('detail-stage-glow'),
          )}
        />
        {recording.video_url ? (
          <video
            ref={videoRef}
            data-mol-id="recording-detail-video"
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
            onTimeUpdate={(e) =>
              setProgressMs(Math.round((e.currentTarget.currentTime || 0) * 1000))
            }
          >
            <track
              kind="captions"
              srcLang="en"
              label={t('recordingDetail.captionsLabel', undefined, { defaultValue: 'Captions' })}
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
            {t('recordingDetail.noVideo', {}, { defaultValue: 'Recording is still uploading.' })}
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
            data-mol-id="recording-detail-play"
            onClick={togglePlay}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(20),
              cm.h(20),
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
            aria-label={t('recordingDetail.play', {}, { defaultValue: 'Play recording' })}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'))}>play_arrow</span>
          </button>
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', 0),
            cm.offset('right', 0),
            cm.offset('bottom', 0),
            cm.sp('p', 6),
            cm.gradientDirection('t'),
            cm.gradientFrom('black', 80),
            cm.gradientTo('transparent'),
            cm.textColor('white'),
            cm.pointerEvents('none'),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.sp('mb', 3))}>
            <span
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.tabularNumbers,
                cm.opacity(90),
              )}
            >
              {formatTime(progressMs)}
            </span>
            <div
              className={cm.cn(
                cm.position('relative'),
                cm.flexFactor(1),
                cm.h(1.5),
                cm.cornerRadius('full'),
                cm.bgColor('surface', 20),
                cm.overflow('hidden'),
              )}
            >
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('left', 0),
                  cm.offset('top', 0),
                  cm.h('full'),
                  cm.cornerRadius('full'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom({ var: '--color-brand-gradient-to' }),
                  cm.gradientTo({ var: '--color-brand-gradient-lavender' }),
                )}
                style={{ width: `${progressPercent}%` }}
              />
              {comments.map(
                (c) =>
                  durationMs > 0 && (
                    <span
                      key={c.id}
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.offset('top', '1/2'),
                        cm.w(2),
                        cm.h(2),
                        cm.translateX('-1/2'),
                        cm.translateY('-1/2'),
                        cm.cornerRadius('full'),
                        cm.bgColor('amber-300'),
                        cm.ring(2),
                        cm.ringColor('black', 40),
                      )}
                      style={{
                        left: `${Math.min(100, ((c.timestamp_ms ?? 0) / durationMs) * 100)}%`,
                      }}
                    />
                  ),
              )}
            </div>
            <span
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize('xs'),
                cm.tabularNumbers,
                cm.opacity(90),
              )}
            >
              {formatTime(durationMs)}
            </span>
          </div>
        </div>
      </section>

      <section
        className={cm.cn(cm.grid({ cols: 1, gap: 'lg' }), cm.when({ from: 'lg' }).gridColumns(3))}
      >
        <div className={cm.cn(cm.stack(4), cm.when({ from: 'lg' }).columnSpan(2))}>
          <header className={cm.stack(1)}>
            <h1
              data-mol-id="recording-detail-title"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('3xl'),
                cm.when({ from: 'md' }).textSize('4xl'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.1 }),
                cm.fontWeight('extrabold'),
                cm.textColor('on-surface'),
              )}
            >
              {recording.title}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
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
            </p>
          </header>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.lineHeight('relaxed'),
            )}
          >
            {recording.description ??
              t('recordingDetail.noDescription', {}, { defaultValue: 'No description provided.' })}
          </p>

          <div className={cm.stack(3)}>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'recordingDetail.comments',
                { count: comments.length },
                { defaultValue: 'Comments ({{count}})' },
              )}
            </h2>
            {comments.length === 0 ? (
              <p
                data-mol-id="recording-detail-comments-empty"
                className={cm.cn(cm.textSize('sm'), cm.textMuted)}
              >
                {t(
                  'recordingDetail.noComments',
                  {},
                  { defaultValue: 'No comments yet — start the conversation below.' },
                )}
              </p>
            ) : (
              <ul data-mol-id="recording-detail-comments" className={cm.stack(3)}>
                {comments.map((c) => (
                  <li
                    key={c.id}
                    data-mol-id={`recording-detail-comment-${c.id}`}
                    className={cm.cn(
                      cm.flex({ align: 'start', gap: 3 }),
                      cm.sp('p', 4),
                      cm.accentCard({ tone: 'custom' }),
                      cm.cornerRadius('2xl'),
                      cm.bgColor('cyan-50', 40),
                      cm.when({ dark: true }).bgColor('cyan-500', 5),
                      cm.shadow('sm'),
                    )}
                    style={{ ['--mol-accent' as string]: 'var(--color-cyan-500)' }}
                  >
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(10),
                        cm.h(10),
                        cm.cornerRadius('full'),
                        cm.gradientDirection('br'),
                        cm.gradientFrom({ var: '--color-brand-gradient-from' }),
                        cm.gradientTo({ var: '--color-brand-gradient-to' }),
                        cm.textColor('white'),
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.flexShrink(0),
                      )}
                    >
                      {deriveInitials(c.name, c.user_id)}
                    </div>
                    <div className={cm.cn(cm.flex1, cm.stack(1), cm.minW(0))}>
                      <div
                        className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.textSize('xs'))}
                      >
                        <span className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                          {c.name ?? t('status.member', {}, { defaultValue: 'Member' })}
                        </span>
                        <button
                          type="button"
                          onClick={() => seekTo(c.timestamp_ms ?? 0)}
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.tabularNumbers,
                            cm.sp('px', 2),
                            cm.sp('py', 0.5),
                            cm.cornerRadius('md'),
                            cm.bgColor('cyan-100'),
                            cm.textColor('cyan-700'),
                            cm.when({ on: 'hover' }).bgColor('cyan-200'),
                            cm.transition('colors'),
                          )}
                        >
                          {formatTime(c.timestamp_ms ?? 0)}
                        </button>
                      </div>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.textColor('on-surface'),
                          cm.lineHeight('relaxed'),
                        )}
                      >
                        {c.content}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <form
              onSubmit={handleSubmitComment}
              data-mol-id="recording-detail-comment-form"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.sp('p', 2),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface-container-lowest'),
                cm.when({ on: 'focus-within' }).ring(2),
                cm
                  .when({ on: 'focus-within' })
                  .ringColor({ var: '--color-brand-gradient-from' }, 40),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textColor('on-surface-variant'),
                  cm.sp('ml', 2),
                )}
              >
                chat_bubble
              </span>
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                data-mol-id="recording-detail-comment-input"
                aria-label={t('recordingDetail.commentAria', {}, { defaultValue: 'Comment text' })}
                placeholder={t(
                  'recordingDetail.commentPlaceholder',
                  { time: formatTime(progressMs) },
                  { defaultValue: 'Comment at {{time}}…' },
                )}
                className={cm.cn(
                  cm.flex1,
                  cm.textSize('sm'),
                  cm.bgColor('transparent'),
                  cm.outline('none'),
                  cm.textColor('on-surface'),
                  cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                )}
              />
              <button
                type="submit"
                data-mol-id="recording-detail-comment-submit"
                disabled={!draft.trim() || posting || !id}
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textSize('xs'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('full'),
                  cm.textColor('white'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom({ var: '--color-brand-gradient-from' }),
                  cm.gradientTo({ var: '--color-brand-gradient-to' }),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.when({ on: 'disabled' }).opacity(40),
                )}
              >
                {posting
                  ? t('common.postingEllipsis', {}, { defaultValue: 'Posting…' })
                  : t('recordingDetail.post', {}, { defaultValue: 'Post' })}
              </button>
            </form>
            {postError ? (
              <p
                data-mol-id="recording-detail-comment-error"
                role="alert"
                className={cm.cn(cm.textSize('xs'), cm.textColor('error'))}
              >
                {postError}
              </p>
            ) : null}
          </div>
        </div>

        <aside className={cm.stack(4)}>
          {shareToken ? (
            <ShareLinkCard
              url={shareUrl}
              visibility={cardVisibility}
              expiresAt={recording.expires_at ?? null}
              passwordProtected={!!recording.share_password_hash}
            />
          ) : null}
        </aside>
      </section>
    </div>
  )
}
