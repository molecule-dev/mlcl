import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { unwrapList } from '@molecule/app-http'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface ApiTrack {
  id: string
  name: string
  type: string
  position: number
  volume: number | string
  pan: number | string
  muted?: boolean
  solo?: boolean
  armed?: boolean
}

interface ChannelStrip {
  id: string
  name: string
  color: string
  level: number
  pan: number
  meter: number
  muted?: boolean
  solo?: boolean
}

const LANE_COLORS = [
  '#8b5cf6',
  '#06b6d4',
  '#f97316',
  '#22c55e',
  '#ec4899',
  '#eab308',
  '#3b82f6',
  '#14b8a6',
]

function toStrip(track: ApiTrack, idx: number): ChannelStrip {
  const level = Number(track.volume ?? 0.8)
  const pan = Number(track.pan ?? 0)
  return {
    id: track.id,
    name: track.name,
    color: LANE_COLORS[idx % LANE_COLORS.length],
    level: Number.isFinite(level) ? level : 0.8,
    pan: Number.isFinite(pan) ? pan : 0,
    meter: Math.min(1, Math.max(0.2, level)),
    muted: Boolean(track.muted),
    solo: Boolean(track.solo),
  }
}

export function Mixing() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const [strips, setStrips] = useState<ChannelStrip[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const [exportDone, setExportDone] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    http
      .get<unknown>(`/api/tracks?project_id=${id}`)
      .then((res) => {
        if (cancelled) return
        setStrips(unwrapList<ApiTrack>(res.data).map(toStrip))
        setLoading(false)
      })
      .catch(() => {
        if (!cancelled) {
          setError(t('mixing.loadFailed', {}, { defaultValue: 'Failed to load mixer.' }))
          setLoading(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  const updateTrack = async (
    trackId: string,
    updates: Partial<{ muted: boolean; solo: boolean; volume: number; pan: number }>,
  ) => {
    setBusyId(trackId)
    setStrips((prev) =>
      prev.map((s) =>
        s.id === trackId
          ? {
              ...s,
              muted: updates.muted ?? s.muted,
              solo: updates.solo ?? s.solo,
              level: updates.volume ?? s.level,
              pan: updates.pan ?? s.pan,
            }
          : s,
      ),
    )
    try {
      await http.put<unknown>(`/api/tracks/${trackId}`, updates)
      track({
        name: 'mix.updated',
        properties: { track_id: trackId, project_id: id, ...updates },
      })
    } catch (error) {
      setError(t('mixing.updateFailed', {}, { defaultValue: 'Failed to save change.' }))
      logError('mixing.updateTrack', error)
    } finally {
      setBusyId(null)
    }
  }

  const handleExport = async () => {
    if (!id || exporting) return
    setExporting(true)
    setExportDone(false)
    setError(null)
    try {
      const res = await http.post<unknown>('/api/exports', {
        project_id: id,
        format: 'wav',
        quality: 'high',
      })
      const body = res.data as { data?: { id?: string }; id?: string }
      const exportId = body.data?.id ?? body.id
      track({
        name: 'mix.exported',
        properties: { project_id: id, format: 'wav', quality: 'high', export_id: exportId },
      })
      setExportDone(true)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('mixing.exportFailed', {}, { defaultValue: 'Failed to start export.' }),
      )
      logError('mixing.export', err)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className={cm.cn(cm.sp('px', 6), cm.sp('py', 6), cm.spaceBetween(6, 'vertical'))}>
      <header
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(4),
          cm.flexWrap('wrap'),
        )}
      >
        <Link
          to={`/projects/${id ?? ''}`}
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('on-surface'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(1),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_back
          </span>
          {t('mixing.backLink', {}, { defaultValue: 'Arrangement' })}
        </Link>
        <h1
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
            cm.flexFactor(1),
            cm.minW(0),
            cm.textTruncate,
          )}
        >
          {t('mixing.title', {}, { defaultValue: 'Mixer' })}
        </h1>
        <span
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('py', 1.5),
            cm.cornerRadius('full'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.bgColor('surface-container'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('mixing.tracksLabel', { count: strips.length }, { defaultValue: '{{count}} tracks' })}
        </span>
        <button
          type="button"
          onClick={handleExport}
          disabled={exporting || strips.length === 0 || !id}
          data-mol-id="mix-export"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('px', 4),
            cm.sp('py', 2.5),
            cm.cornerRadius('full'),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.textColor('white'),
            cm.when({ on: 'disabled' }).opacity(60),
            cm.transition('opacity'),
          )}
          style={{
            background: 'linear-gradient(135deg, var(--daw-primary), var(--daw-secondary))',
          }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            {exporting ? 'progress_activity' : 'download'}
          </span>
          {exporting
            ? t('mixing.exporting', {}, { defaultValue: 'Exporting…' })
            : t('mixing.export', {}, { defaultValue: 'Export mix' })}
        </button>
      </header>

      {exportDone && !error && (
        <p
          role="status"
          className={cm.cn(
            cm.textSize('sm'),
            'text-on-surface-container',
            cm.bgColor('surface-container'),
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.cornerRadius('lg'),
          )}
        >
          {t(
            'mixing.exportDone',
            {},
            { defaultValue: 'Export queued — your WAV will appear in the project when rendered.' },
          )}
        </p>
      )}

      {error && (
        <p
          role="alert"
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-error-container'),
            cm.bgColor('error-container'),
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.cornerRadius('lg'),
          )}
        >
          {error}
        </p>
      )}

      {loading ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
          {t('mixing.loading', {}, { defaultValue: 'Loading mixer…' })}
        </p>
      ) : strips.length === 0 ? (
        <div
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant'),
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.textAlign('center'),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('5xl'),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            tune
          </span>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
              cm.sp('mt', 3),
            )}
          >
            {t(
              'mixing.empty',
              {},
              { defaultValue: 'No tracks yet — add a track in the arrangement view first.' },
            )}
          </p>
          <Link
            to={`/projects/${id ?? ''}`}
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.sp('mt', 3),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              arrow_back
            </span>
            {t('mixing.toArrangement', {}, { defaultValue: 'Open arrangement' })}
          </Link>
        </div>
      ) : (
        <div
          className={cm.cn(
            cm.overflow('auto', 'x'),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
          )}
        >
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.gap({ px: 1 }),
              cm.bgColor('outline-variant', 40),
              cm.minW('max'),
            )}
          >
            {strips.map((strip) => (
              <ChannelStripCard
                key={strip.id}
                strip={strip}
                busy={busyId === strip.id}
                onMute={() => updateTrack(strip.id, { muted: !strip.muted })}
                onSolo={() => updateTrack(strip.id, { solo: !strip.solo })}
                onVolume={(v) => updateTrack(strip.id, { volume: v })}
                onPan={(p) => updateTrack(strip.id, { pan: p })}
              />
            ))}
          </div>
        </div>
      )}

      <p className={cm.cn(cm.textSize({ px: 11 }), cm.textColor('on-surface-variant'))}>
        {t(
          'mixing.tip',
          {},
          {
            defaultValue:
              'Tip · Mute and Solo persist to the project so co-writers see your monitor mix.',
          },
        )}
      </p>
    </div>
  )
}

function ChannelStripCard({
  strip,
  busy,
  onMute,
  onSolo,
  onVolume,
  onPan,
}: {
  strip: ChannelStrip
  busy: boolean
  onMute: () => void
  onSolo: () => void
  onVolume: (v: number) => void
  onPan: (p: number) => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const meterPct = Math.round(strip.meter * 100)
  const levelPct = Math.round(strip.level * 100)
  return (
    <div
      className={cm.cn(
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.alignItems('center'),
        cm.gap(3),
        cm.sp('px', 3),
        cm.sp('py', 4),
        cm.minW({ px: 112 }),
        cm.bgColor('surface-container-lowest'),
        strip.muted ? cm.opacity(60) : '',
      )}
      style={{ borderTop: `3px solid ${strip.color}` }}
    >
      <p
        className={cm.cn(
          cm.textSize({ px: 11 }),
          cm.fontWeight('bold'),
          cm.letterSpacing('tight'),
          cm.textColor('on-surface'),
          cm.textAlign('center'),
          cm.w('full'),
          cm.textTruncate,
        )}
      >
        {strip.name}
      </p>
      <div
        className={cm.cn(
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.alignItems('center'),
          cm.gap(1),
          cm.w('full'),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize({ px: 9 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('mixing.panLabel', {}, { defaultValue: 'Pan' })}
        </span>
        <input
          type="range"
          min={-1}
          max={1}
          step={0.01}
          value={strip.pan}
          onChange={(e) => onPan(Number(e.target.value))}
          disabled={busy}
          aria-label={t('mixing.panAria', { name: strip.name }, { defaultValue: 'Pan {{name}}' })}
          className={cm.cn(cm.w('full'))}
          style={{ accentColor: strip.color }}
        />
      </div>

      <div
        className={cm.cn(
          cm.position('relative'),
          cm.w('full'),
          cm.h(40),
          cm.cornerRadius('md'),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('center'),
        )}
        style={{ backgroundColor: 'rgba(255,255,255,0.04)' }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('bottom', 0),
            cm.offset('left', '1/2'),
            cm.translateX('-1/2'),
            cm.w(1.5),
            cm.cornerRadius('md', 'bottom'),
          )}
          style={{
            height: `${meterPct}%`,
            background:
              'linear-gradient(to top, #22c55e 0%, #facc15 65%, #f97316 85%, #ef4444 100%)',
          }}
          aria-hidden="true"
        />
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={strip.level}
          onChange={(e) => onVolume(Number(e.target.value))}
          disabled={busy}
          aria-label={t(
            'mixing.volumeAria',
            { name: strip.name },
            { defaultValue: 'Volume {{name}}' },
          )}
          className={cm.cn(
            cm.position('absolute'),
            cm.inset(0),
            cm.w('full'),
            cm.opacity(0),
            cm.cursor('ns-resize'),
          )}
          style={{
            writingMode: 'vertical-lr' as React.CSSProperties['writingMode'],
            transform: 'rotate(180deg)',
          }}
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', '1/2'),
            cm.translateX('-1/2'),
            cm.w(8),
            cm.h(3),
            cm.cornerRadius('sm'),
            cm.borderWidth(),
            cm.shadow('md'),
            cm.pointerEvents('none'),
          )}
          style={{
            bottom: `${Math.max(0, levelPct - 4)}%`,
            backgroundColor: 'var(--color-surface)',
            borderColor: strip.color,
          }}
          aria-hidden="true"
        />
      </div>

      <div
        className={cm.cn(
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.alignItems('center'),
          cm.gap(0.5),
        )}
      >
        <span
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontFamily('mono'),
            cm.tabularNumbers,
            cm.textColor('on-surface'),
          )}
          style={{ color: strip.color }}
        >
          {(strip.level * 12 - 6).toFixed(1)} dB
        </span>
        <span
          className={cm.cn(
            cm.textSize({ px: 9 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {levelPct}%
        </span>
      </div>

      <div className={cm.cn(cm.display('flex'), cm.gap(1))}>
        <button
          type="button"
          onClick={onMute}
          disabled={busy}
          aria-pressed={!!strip.muted}
          aria-label={t('mixing.muteAria', { name: strip.name }, { defaultValue: 'Mute {{name}}' })}
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.w(10),
            cm.h(10),
            cm.cornerRadius('md'),
            cm.textSize('xs'),
            cm.fontWeight('black'),
            cm.borderWidth(),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
          style={{
            backgroundColor: strip.muted ? 'var(--mol-color-text-secondary)' : 'transparent',
            color: strip.muted ? 'var(--mol-color-background)' : 'var(--mol-color-text-secondary)',
            borderColor: 'color-mix(in srgb, var(--mol-color-text-secondary) 50%, transparent)',
          }}
        >
          M
        </button>
        <button
          type="button"
          onClick={onSolo}
          disabled={busy}
          aria-pressed={!!strip.solo}
          aria-label={t('mixing.soloAria', { name: strip.name }, { defaultValue: 'Solo {{name}}' })}
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.w(10),
            cm.h(10),
            cm.cornerRadius('md'),
            cm.textSize('xs'),
            cm.fontWeight('black'),
            cm.borderWidth(),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(60),
          )}
          style={{
            backgroundColor: strip.solo ? 'var(--daw-meter-yellow)' : 'transparent',
            color: strip.solo ? 'var(--mol-color-background)' : 'var(--daw-meter-yellow)',
            borderColor: 'color-mix(in srgb, var(--daw-meter-yellow) 50%, transparent)',
          }}
        >
          S
        </button>
      </div>
    </div>
  )
}
