import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { RecordingTile } from '../components/RecordingTile.js'

interface ApiRecording {
  id: string
  meeting_id: string
  video_url?: string
  thumbnail_url?: string | null
  duration_ms?: number
  created_at: string
  title?: string
  host_name?: string
}

function unwrap<T>(value: unknown, fallback: T): T {
  let current: unknown = value
  for (let i = 0; i < 3; i++) {
    if (Array.isArray(current)) return current as T
    if (current && typeof current === 'object' && 'data' in current) {
      current = (current as { data: unknown }).data
      continue
    }
    break
  }
  return Array.isArray(current) ? (current as T) : fallback
}

function timestampLabel(iso?: string): string {
  if (!iso) return ''
  const ms = Date.now() - new Date(iso).getTime()
  if (Number.isNaN(ms)) return ''
  const minutes = Math.round(ms / 60_000)
  if (minutes < 60) return `${minutes} min ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`
  const days = Math.round(hours / 24)
  if (days < 7) return `${days} day${days === 1 ? '' : 's'} ago`
  return new Date(iso).toLocaleDateString()
}

export function Recordings() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [recordings, setRecordings] = useState<ApiRecording[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  const loadRecordings = useCallback(() => {
    setLoading(true)
    setLoadError(false)
    let cancelled = false
    http
      .get('/api/recordings')
      .then((res) => {
        if (!cancelled) setRecordings(unwrap<ApiRecording[]>(res, []))
      })
      .catch(() => {
        if (!cancelled) setLoadError(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  useEffect(() => {
    const dispose = loadRecordings()
    return dispose
  }, [loadRecordings])

  return (
    <div className={cm.stack(8)}>
      <header className={cm.stack(2)}>
        <span
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {recordings.length} {recordings.length === 1 ? 'clip' : 'clips'}
        </span>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('recordings.title', {}, { defaultValue: 'Recordings' })}
        </h1>
        <p className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'))}>
          {t(
            'recordings.subtitle',
            {},
            { defaultValue: 'Auto-transcribed, instantly searchable.' },
          )}
        </p>
      </header>

      {/* The API lists recordings the signed-in user owns — no fake Mine/Shared
          chips: a "Shared" tab with no server concept would always be empty. */}

      {loading && recordings.length === 0 ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : loadError ? (
        <div
          role="alert"
          data-testid="recordings-load-error"
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 4 }),
            cm.sp('p', 4),
            cm.cornerRadius('xl'),
            cm.bgColor('error', 10),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 30),
          )}
        >
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>
            {t('recordings.loadError', {}, { defaultValue: 'Could not load recordings.' })}
          </p>
          <button
            type="button"
            onClick={loadRecordings}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.roundedFull,
              cm.bgColor('error'),
              cm.textColor('on-error'),
              cm.when({ on: 'hover' }).bgColor('error-active'),
              cm.transition('colors'),
            )}
          >
            {t('common.retry', {}, { defaultValue: 'Retry' })}
          </button>
        </div>
      ) : recordings.length === 0 ? (
        <div data-testid="no-recordings" className={cm.cn(cm.textCenter, cm.sp('py', 16))}>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('6xl'),
              cm.textColor('on-surface-variant', 40),
            )}
          >
            play_circle
          </span>
          <p
            className={cm.cn(
              cm.sp('mt', 4),
              cm.textSize('base'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('recordings.noRecordings', {}, { defaultValue: 'No recordings yet.' })}
          </p>
        </div>
      ) : (
        <div
          className={cm.cn(
            cm.grid({ cols: 1, gap: 'md' }),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'xl' }).gridColumns(3),
          )}
        >
          {recordings.map((r) => (
            <RecordingTile
              key={r.id}
              id={r.id}
              title={r.title ?? `Recording from ${new Date(r.created_at).toLocaleDateString()}`}
              hostName={r.host_name ?? ''}
              recordedAtLabel={timestampLabel(r.created_at)}
              durationMinutes={r.duration_ms ? Math.round(r.duration_ms / 60_000) : 0}
              thumbnailUrl={r.thumbnail_url ?? undefined}
              onPlay={() => navigate(`/recordings/${r.id}`)}
              onShare={() => navigate(`/recordings/${r.id}`)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
