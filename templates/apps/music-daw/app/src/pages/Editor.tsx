import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { unwrapList, unwrapSingle } from '@molecule/app-http'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { TrackLaneItem } from '../components/TrackLane.js'
import { TrackLane } from '../components/TrackLane.js'

interface ProjectMeta {
  id: string
  name: string
  bpm: number
  time_signature: string
  duration?: number | string
  duration_seconds?: number
  cover_index?: number
  collaborators?: string[]
}

interface ApiTrack {
  id: string
  name: string
  type: string
  position: number
  muted?: boolean
  solo?: boolean
  armed?: boolean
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

const TOOLS = [
  { key: 'select', defaultLabel: 'Select', icon: 'arrow_selector_tool' },
  { key: 'pencil', defaultLabel: 'Pencil', icon: 'edit' },
  { key: 'cut', defaultLabel: 'Cut', icon: 'content_cut' },
  { key: 'magnify', defaultLabel: 'Zoom', icon: 'zoom_in' },
  { key: 'mute', defaultLabel: 'Mute', icon: 'volume_off' },
] as const

function toLaneItem(t: ApiTrack): TrackLaneItem {
  const i = t.position ?? 0
  const apiType = (t.type ?? 'audio') as string
  const type: TrackLaneItem['type'] =
    apiType === 'midi' || apiType === 'audio' || apiType === 'instrument' || apiType === 'bus'
      ? apiType
      : 'audio'
  return {
    id: t.id,
    name: t.name,
    type,
    lane_color: LANE_COLORS[i % LANE_COLORS.length],
    clips: [],
    muted: t.muted,
    solo: t.solo,
    armed: t.armed,
  }
}

export function Editor() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [project, setProject] = useState<ProjectMeta | null>(null)
  const [tracks, setTracks] = useState<TrackLaneItem[]>([])
  const [tool, setTool] = useState<(typeof TOOLS)[number]['key']>('select')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [openingPianoRoll, setOpeningPianoRoll] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    const load = async () => {
      try {
        const [projRes, tracksRes] = await Promise.all([
          http.get<unknown>(`/api/projects/${id}`),
          http.get<unknown>(`/api/tracks?project_id=${id}`),
        ])
        if (cancelled) return
        setProject(unwrapSingle<ProjectMeta>(projRes.data))
        const lanes = unwrapList<ApiTrack>(tracksRes.data).map(toLaneItem)
        setTracks(lanes)
        if (lanes.length > 0) setSelectedId(lanes[0].id)
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : t('editor.loadFailed', {}, { defaultValue: 'Failed to load project.' }),
          )
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  const handleAddTrack = async (kind: 'audio' | 'midi' = 'audio') => {
    if (!id || adding) return
    setAdding(true)
    setError(null)
    try {
      const res = await http.post<unknown>('/api/tracks', {
        project_id: id,
        name: t(
          kind === 'midi' ? 'editor.newMidiTrackLabel' : 'editor.newTrackLabel',
          { num: tracks.length + 1 },
          { defaultValue: kind === 'midi' ? 'New MIDI track {{num}}' : 'New track {{num}}' },
        ),
        type: kind,
      })
      const created = unwrapSingle<ApiTrack>(res.data)
      if (created && created.id) {
        track({
          name: 'track.added',
          properties: { track_id: created.id, project_id: id, type: kind },
        })
        const lane = toLaneItem({ ...created, position: tracks.length })
        setTracks((prev) => [...prev, lane])
        setSelectedId(lane.id)
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('editor.addFailed', {}, { defaultValue: 'Failed to add track.' }),
      )
    } finally {
      setAdding(false)
    }
  }

  const handleOpenPianoRoll = async () => {
    if (!id || openingPianoRoll) return
    const trackId = selectedId ?? tracks[0]?.id
    if (!trackId) {
      setError(
        t(
          'editor.noTrackForPianoRoll',
          {},
          {
            defaultValue: 'Add a track first, then open the piano roll.',
          },
        ),
      )
      return
    }
    setOpeningPianoRoll(true)
    setError(null)
    try {
      const existing = await http.get<unknown>(`/api/clips?track_id=${trackId}`)
      const clips = unwrapList<{ id: string; kind?: string }>(existing.data)
      let clipId = clips.find((c) => c.kind === 'midi')?.id
      if (!clipId) {
        const res = await http.post<unknown>('/api/clips', {
          track_id: trackId,
          kind: 'midi',
          start_time: 0,
          duration: 4,
        })
        const created = unwrapSingle<{ id: string }>(res.data)
        clipId = created?.id
      }
      if (clipId) {
        navigate(`/projects/${id}/clips/${clipId}`)
      } else {
        setError(
          t('editor.openPianoRollFailed', {}, { defaultValue: 'Failed to open piano roll.' }),
        )
      }
    } catch (error) {
      setError(t('editor.openPianoRollFailed', {}, { defaultValue: 'Failed to open piano roll.' }))
      logError('editor.openPianoRoll', error)
    } finally {
      setOpeningPianoRoll(false)
    }
  }

  if (loading) {
    return (
      <div className={cm.cn(cm.sp('px', 6), cm.sp('py', 8))}>
        <p className={cm.cn(cm.textSize('sm'), cm.textMuted)}>
          {t('editor.loading', {}, { defaultValue: 'Loading project…' })}
        </p>
      </div>
    )
  }

  if (!project) {
    return (
      <div className={cm.cn(cm.sp('px', 6), cm.sp('py', 8), cm.spaceBetween(4, 'vertical'))}>
        <Link
          to="/projects"
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(1),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            arrow_back
          </span>
          {t('editor.backLink', {}, { defaultValue: 'All projects' })}
        </Link>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('editor.notFound', {}, { defaultValue: 'Project not found.' })}
        </p>
      </div>
    )
  }

  const dur =
    typeof project.duration === 'string'
      ? parseFloat(project.duration)
      : (project.duration ?? project.duration_seconds ?? 0)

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
          to="/projects"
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
          {t('editor.backLink', {}, { defaultValue: 'All projects' })}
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
          {project.name}
        </h1>
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(3),
            cm.textSize({ px: 12 }),
            cm.fontFamily('mono'),
            cm.tabularNumbers,
            cm.textColor('on-surface-variant'),
          )}
        >
          <span>{project.bpm} BPM</span>
          <span aria-hidden="true">·</span>
          <span>{project.time_signature}</span>
          <span aria-hidden="true">·</span>
          <span>
            {Math.floor(Number(dur) / 60)}:
            {Math.floor(Number(dur) % 60)
              .toString()
              .padStart(2, '0')}
          </span>
        </div>
        <Link
          to={`/projects/${project.id}/mix`}
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.cornerRadius('full'),
            cm.bgColor('surface-container-lowest'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            tune
          </span>
          {t('editor.openMixer', {}, { defaultValue: 'Open mixer' })}
        </Link>
      </header>

      <div
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(2),
          cm.flexWrap('wrap'),
          cm.sp('p', 2),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant'),
        )}
      >
        {TOOLS.map((toolItem) => (
          <button
            key={toolItem.key}
            type="button"
            onClick={() => setTool(toolItem.key)}
            aria-pressed={tool === toolItem.key}
            className={cm.cn(
              cm.display('flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 3),
              cm.sp('py', 1.5),
              cm.cornerRadius('md'),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.transition('colors'),
              tool === toolItem.key
                ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                : cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  ),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              {toolItem.icon}
            </span>
            {t(`editor.tool.${toolItem.key}`, {}, { defaultValue: toolItem.defaultLabel })}
          </button>
        ))}
      </div>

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

      {tracks.length === 0 ? (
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
            graphic_eq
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
              'editor.emptyTracks',
              {},
              { defaultValue: 'No tracks yet — add your first audio or MIDI lane.' },
            )}
          </p>
        </div>
      ) : (
        <TrackLane tracks={tracks} totalBeats={32} selectedId={selectedId ?? undefined} />
      )}

      <div
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('between'),
          cm.gap(4),
          cm.flexWrap('wrap'),
        )}
      >
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.flexWrap('wrap'),
          )}
        >
          <button
            type="button"
            onClick={() => handleAddTrack('audio')}
            disabled={adding || !id}
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              add
            </span>
            {adding
              ? t('common.addingEllipsis', {}, { defaultValue: 'Adding…' })
              : t('editor.addTrack', {}, { defaultValue: 'Add audio track' })}
          </button>
          <button
            type="button"
            onClick={() => handleAddTrack('midi')}
            disabled={adding || !id}
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              piano
            </span>
            {t('editor.addMidiTrack', {}, { defaultValue: 'Add MIDI track' })}
          </button>
          {tracks.length > 0 && (
            <button
              type="button"
              onClick={handleOpenPianoRoll}
              disabled={openingPianoRoll || !id}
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
                cm.when({ on: 'hover' }).bgColor('primary', 90),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                music_note
              </span>
              {openingPianoRoll
                ? t('editor.openingPianoRoll', {}, { defaultValue: 'Opening piano roll…' })
                : t('editor.openPianoRoll', {}, { defaultValue: 'Open piano roll' })}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
