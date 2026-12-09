import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track as trackEvent } from '@molecule/app-analytics'
import { unwrapSingle } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { RushesLayout } from '../components/RushesLayout.js'
import { TimelinePreview } from '../components/TimelinePreview.js'

interface ProjectRow {
  id: string
  name: string
  width?: number | null
  height?: number | null
  fps?: number | null
}
interface AssetRow {
  id: string
  name: string
  kind: 'video' | 'audio' | 'image' | 'text'
  source_url?: string | null
  duration_ms?: number | null
}
interface TrackRow {
  id: string
  name: string
  type: string
  position: number
}
interface ClipRow {
  id: string
  name?: string | null
  start_time: number
  end_time: number
  track_id: string
  type: string
}

const ASSET_FILTERS = [
  { id: 'all', label: 'All', icon: 'inventory_2' },
  { id: 'video', label: 'Video', icon: 'videocam' },
  { id: 'audio', label: 'Audio', icon: 'graphic_eq' },
  { id: 'image', label: 'Image', icon: 'image' },
  { id: 'text', label: 'Text', icon: 'title' },
] as const

const KIND_SWATCH: Record<string, string> = {
  video: 'var(--video-cta-from)',
  audio: 'var(--mol-color-success)',
  image: 'var(--mol-color-info)',
  text: 'var(--mol-color-warning)',
}
const KIND_ICON: Record<string, string> = {
  video: 'videocam',
  audio: 'graphic_eq',
  image: 'image',
  text: 'title',
}

function arrayFrom<T>(res: unknown): T[] {
  const d = (res as { data?: unknown })?.data
  if (Array.isArray(d)) return d as T[]
  if (Array.isArray(res)) return res as T[]
  return []
}

function durationLabel(ms?: number | null): string {
  if (!ms || ms <= 0) return '--:--'
  const totalSec = Math.floor(ms / 1000)
  const m = Math.floor(totalSec / 60)
  const s = totalSec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function Editor() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const params = useParams<{ id: string }>()
  const navigate = useNavigate()
  const http = useHttpClient()
  const [project, setProject] = useState<ProjectRow | null>(null)
  const [tracks, setTracks] = useState<TrackRow[]>([])
  const [clips, setClips] = useState<ClipRow[]>([])
  const [assets, setAssets] = useState<AssetRow[]>([])
  const [filter, setFilter] = useState<(typeof ASSET_FILTERS)[number]['id']>('all')
  const [search, setSearch] = useState('')
  const [isPlaying, setIsPlaying] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  async function reload() {
    if (!params.id) return
    setLoading(true)
    setError(null)
    try {
      const projRes = await http.get(`/api/projects/${params.id}`)
      const proj = unwrapSingle<ProjectRow>(projRes.data)
      if (!proj || !proj.id) throw new Error('Project not found')
      setProject(proj as ProjectRow)
      const [tRes, cRes, aRes] = await Promise.all([
        http.get(`/api/timeline/tracks?projectId=${params.id}`).catch(() => null),
        http.get(`/api/clips?projectId=${params.id}`).catch(() => null),
        http.get('/api/assets').catch(() => null),
      ])
      setTracks(arrayFrom<TrackRow>(tRes))
      setClips(arrayFrom<ClipRow>(cRes))
      setAssets(arrayFrom<AssetRow>(aRes))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load project.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    reload()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id])

  const visibleAssets = useMemo(() => {
    return assets.filter((a) => {
      if (filter !== 'all' && a.kind !== filter) return false
      if (search && !a.name.toLowerCase().includes(search.toLowerCase())) return false
      return true
    })
  }, [assets, filter, search])

  async function handleAddClip(asset: AssetRow) {
    if (!project) return
    if (adding) return
    let track = tracks[0]
    setAdding(true)
    try {
      if (!track) {
        const res = await http.post('/api/timeline/tracks', {
          project_id: project.id,
          name: asset.kind === 'audio' ? 'Audio' : 'Video',
          type: asset.kind === 'audio' ? 'audio' : 'video',
          position: 0,
        })
        track = unwrapSingle<TrackRow>(res.data) as TrackRow
        setTracks((t) => [...t, track])
      }
      const lastEnd = clips
        .filter((c) => c.track_id === track.id)
        .reduce((max, c) => Math.max(max, c.end_time), 0)
      const dur = asset.duration_ms && asset.duration_ms > 0 ? asset.duration_ms : 5_000
      const res = await http.post('/api/clips', {
        project_id: project.id,
        track_id: track.id,
        source_url: asset.source_url ?? '',
        type:
          asset.kind === 'audio'
            ? 'audio'
            : asset.kind === 'image'
              ? 'image'
              : asset.kind === 'text'
                ? 'text'
                : 'video',
        start_time: lastEnd,
        end_time: lastEnd + dur,
        position: clips.filter((c) => c.track_id === track.id).length,
      })
      const clip = unwrapSingle<ClipRow>(res.data) as ClipRow
      setClips((c) => [...c, clip])
      void trackEvent({
        name: 'clip.added',
        properties: { project_id: project.id, clip_id: clip.id, kind: asset.kind },
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add clip.')
    } finally {
      setAdding(false)
    }
  }

  async function handleExport() {
    if (!project) return
    try {
      const res = await http.post('/api/exports', {
        project_id: project.id,
        format: 'mp4',
        resolution: '1080p',
      })
      const created = unwrapSingle<{ id?: string }>(res.data)
      if (!created?.id) throw new Error('Export not created')
      void trackEvent({
        name: 'export.rendered',
        properties: {
          project_id: project.id,
          export_id: created.id,
          format: 'mp4',
          resolution: '1080p',
        },
      })
      navigate(`/export/${created.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Render queue failed.')
    }
  }

  if (loading) {
    return (
      <RushesLayout
        title={t('editor.loading', {}, { defaultValue: 'Loading editor…' })}
        breadcrumb="// editor"
      >
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor({ var: '--video-text-muted-alt' }),
            cm.fontFamily('mono'),
          )}
        >
          {t('editor.loading', {}, { defaultValue: 'Loading editor…' })}
        </p>
      </RushesLayout>
    )
  }
  if (error || !project) {
    return (
      <RushesLayout
        title={t('editor.error', {}, { defaultValue: 'Editor unavailable' })}
        breadcrumb="// editor"
      >
        <div className={cm.stack(4)}>
          <p
            role="alert"
            data-mol-id="editor-error"
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor({ var: '--video-error-text' }),
              cm.fontFamily('mono'),
            )}
          >
            {error ?? t('editor.notFound', {}, { defaultValue: 'Project not found.' })}
          </p>
          <Link
            to="/dashboard"
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor({ var: '--video-link' }),
              cm.when({ on: 'hover' }).textColor({ var: '--video-link-hover' }),
            )}
          >
            ← {t('auth.backToDashboard', {}, { defaultValue: 'Back to dashboard' })}
          </Link>
        </div>
      </RushesLayout>
    )
  }

  const totalDuration = clips.reduce((max, c) => Math.max(max, c.end_time), 0)

  return (
    <RushesLayout title={project.name} breadcrumb="// editor" fullBleed>
      <div
        className={cm.cn(
          cm.display('flex'),
          cm.flexDirection('col'),
          cm.when({ from: 'lg' }).h('full'),
        )}
        data-mol-id="editor-shell"
      >
        <div
          className={cm.cn(
            cm.display('flex'),
            cm.flexDirection('row'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
            cm.flexWrap('wrap'),
            cm.columnGap(4),
            cm.rowGap(2),
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor({ var: '--video-border-subtle' }),
            cm.bgColor({ var: '--video-input-bg' }),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
            <span
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--video-text-muted-alt' }),
              )}
            >
              {t('editor.project', {}, { defaultValue: 'Project' })}
            </span>
            <span
              data-mol-id="editor-project-name"
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor({ var: '--video-text-primary' }),
              )}
            >
              {project.name}
            </span>
            <span
              data-mol-id="editor-project-dims"
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--video-link' }),
                cm.bgColor({ var: '--video-cta-from' }, 15),
                cm.borderWidth(),
                cm.borderColor({ var: '--video-cta-from' }, undefined, 40),
                cm.sp('px', 2),
                cm.sp('py', 0.5),
                cm.cornerRadius('default'),
              )}
            >
              {project.width ?? 1920}×{project.height ?? 1080} · {project.fps ?? 30}fps
            </span>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
            <Link
              to={`/projects/${project.id}`}
              data-mol-id="editor-project-link"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 1 }),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.textColor({ var: '--video-text-primary' }),
                cm.bgColor({ var: '--video-panel-bg' }),
                cm.borderWidth(),
                cm.borderColor({ var: '--video-border-subtle' }),
                cm.when({ on: 'hover' }).borderColor({ var: '--video-cta-from' }, undefined, 60),
                cm.transition('colors'),
                cm.textSize('xs'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>info</span>
              {t('nav.details', {}, { defaultValue: 'Details' })}
            </Link>
            <button
              type="button"
              data-mol-id="editor-export"
              onClick={handleExport}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 1 }),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.fontWeight('semibold'),
                cm.cornerRadius('md'),
                cm.textColor('white'),
                cm.gradientDirection('r'),
                cm.gradientFrom({ var: '--video-cta-from' }),
                cm.gradientTo({ var: '--video-cta-to' }),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
                cm.textSize('xs'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>cloud_upload</span>
              {t('common.export', {}, { defaultValue: 'Export' })}
            </button>
          </div>
        </div>

        {/* Stacks to one column below lg; the three-pane studio grid above. */}
        <div
          className={cm.cn(
            cm.flexFactor(1),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridTemplate([{ px: 280 }, { fr: 1 }, { px: 320 }]),
            cm.minH(0),
          )}
        >
          <aside
            className={cm.cn(
              cm.borderWidth(undefined, 'bottom'),
              cm.when({ from: 'lg' }).borderWidth(0, 'bottom'),
              cm.when({ from: 'lg' }).borderWidth(undefined, 'right'),
              cm.borderColor({ var: '--video-border-subtle' }),
              cm.bgColor({ var: '--video-input-bg' }),
              cm.display('flex'),
              cm.flexDirection('col'),
            )}
          >
            <div
              className={cm.cn(
                cm.sp('p', 4),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor({ var: '--video-border-subtle' }),
                cm.stack(3),
              )}
            >
              <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                <span
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor({ var: '--video-text-muted-alt' }),
                  )}
                >
                  {t('editor.media', {}, { defaultValue: 'Media' })}
                </span>
                <Link
                  to="/assets"
                  data-mol-id="editor-import"
                  aria-label={t('editor.import', {}, { defaultValue: 'Open asset library' })}
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.sp('p', 2.5),
                    cm.sp('m', -1.5),
                    cm.textColor({ var: '--video-link' }),
                    cm.when({ on: 'hover' }).textColor({ var: '--video-link-hover' }),
                    cm.transition('colors'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>add</span>
                </Link>
              </div>
              <div className={cm.position('relative')}>
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 16 }),
                    cm.position('absolute'),
                    cm.offset('left', 2.5),
                    cm.offset('top', '1/2'),
                    cm.translateY('-1/2'),
                    cm.textColor({ var: '--video-text-dim' }),
                  )}
                >
                  search
                </span>
                <input
                  type="text"
                  data-mol-id="editor-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('editor.searchMedia', {}, { defaultValue: 'Search clips' })}
                  className={cm.cn(
                    cm.w('full'),
                    cm.sp('py', 2),
                    cm.cornerRadius('md'),
                    cm.bgColor({ var: '--video-panel-bg' }),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--video-border-subtle' }),
                    cm
                      .when({ on: 'focus' })
                      .borderColor({ var: '--video-cta-from' }, undefined, 60),
                    cm.outline('none'),
                    cm.textSize('xs'),
                    cm.textColor({ var: '--video-text-primary' }),
                    cm.when({ part: 'placeholder' }).textColor({ var: '--video-text-dim' }),
                    cm.sp('pl', 8),
                    cm.sp('pr', 2),
                  )}
                />
              </div>
              <div className={cm.cn(cm.flex({ gap: 1, wrap: 'wrap' }))}>
                {ASSET_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    data-mol-id={`editor-filter-${f.id}`}
                    aria-pressed={filter === f.id}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 1 }),
                      cm.sp('px', 2.5),
                      cm.sp('py', 2),
                      cm.cornerRadius('md'),
                      cm.textSize({ px: 10 }),
                      cm.fontFamily('mono'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.borderWidth(),
                      cm.transition('colors'),
                      filter === f.id
                        ? cm.cn(
                            cm.borderColor({ var: '--video-cta-from' }),
                            cm.bgColor({ var: '--video-cta-from' }, 15),
                            cm.textColor({ var: '--video-link' }),
                          )
                        : cm.cn(
                            cm.borderColor({ var: '--video-border-subtle' }),
                            cm.textColor({ var: '--video-text-muted-alt' }),
                            cm
                              .when({ on: 'hover' })
                              .borderColor({ var: '--video-cta-from' }, undefined, 40),
                            cm.when({ on: 'hover' }).textColor({ var: '--video-text-primary' }),
                          ),
                    )}
                  >
                    <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))}>
                      {f.icon}
                    </span>
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            <div
              className={cm.cn(
                cm.flexFactor(1),
                cm.overflow('auto', 'y'),
                cm.sp('p', 3),
                cm.stack(2),
              )}
              data-mol-id="editor-assets"
            >
              {visibleAssets.length === 0 ? (
                <p
                  data-mol-id="editor-assets-empty"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor({ var: '--video-text-dim' }),
                    cm.fontFamily('mono'),
                    cm.sp('p', 2),
                  )}
                >
                  {assets.length === 0
                    ? t(
                        'editor.noAssets',
                        {},
                        { defaultValue: 'No assets yet — open the library to add some.' },
                      )
                    : t('editor.noMatches', {}, { defaultValue: 'No assets match your filter.' })}
                </p>
              ) : (
                visibleAssets.map((asset) => {
                  const swatch = KIND_SWATCH[asset.kind] ?? 'var(--video-cta-from)'
                  const icon = KIND_ICON[asset.kind] ?? 'videocam'
                  return (
                    <button
                      key={asset.id}
                      type="button"
                      data-mol-id={`editor-asset-${asset.id}`}
                      onClick={() => handleAddClip(asset)}
                      disabled={adding}
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 3 }),
                        cm.w('full'),
                        cm.sp('p', 2),
                        cm.cornerRadius('md'),
                        cm.bgColor({ var: '--video-panel-bg' }),
                        cm.borderWidth(),
                        cm.borderColor({ var: '--video-border-subtle' }),
                        cm
                          .when({ on: 'hover' })
                          .borderColor({ var: '--video-cta-from' }, undefined, 60),
                        cm.when({ on: 'hover' }).bgColor({ var: '--video-panel-bg' }),
                        cm.transition('colors'),
                        cm.textAlign('left'),
                        cm.when({ on: 'disabled' }).opacity(50),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.flex({ align: 'center', justify: 'center' }),
                          cm.w(10),
                          cm.h(10),
                          cm.cornerRadius('default'),
                          cm.flexShrink(0),
                        )}
                        style={{ backgroundColor: `${swatch}25`, border: `1px solid ${swatch}55` }}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                          style={{ color: swatch }}
                        >
                          {icon}
                        </span>
                      </div>
                      <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
                        <p
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontWeight('medium'),
                            cm.textColor({ var: '--video-text-primary' }),
                            cm.textTruncate,
                          )}
                        >
                          {asset.name}
                        </p>
                        <p
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textSize({ px: 10 }),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.textColor({ var: '--video-text-dim' }),
                            cm.sp('mt', 0.5),
                          )}
                        >
                          {durationLabel(asset.duration_ms)} ·{' '}
                          {t('editor.clickToAdd', {}, { defaultValue: 'click to add' })}
                        </p>
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </aside>

          <section
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.minH(0),
              cm.bgColor({ var: '--video-timeline-bg' }),
            )}
          >
            <div
              className={cm.cn(
                cm.flexFactor(1),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.sp('p', 6),
                cm.minH(0),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.position('relative'),
                  cm.w('full'),
                  cm.maxW('3xl'),
                  cm.aspectRatio('video'),
                  cm.cornerRadius('lg'),
                  cm.overflow('hidden'),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--video-border-subtle' }),
                )}
                style={{
                  background:
                    'radial-gradient(circle at 30% 30%, color-mix(in srgb, var(--video-cta-from) 35%, transparent) 0%, transparent 50%), radial-gradient(circle at 70% 70%, color-mix(in srgb, var(--video-cta-to) 25%, transparent) 0%, transparent 50%), var(--video-panel-bg)',
                }}
              >
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.zIndex(10),
                    cm.textAlign('center'),
                    cm.stack(2),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize({ px: 48 }),
                      cm.textColor('white', 80),
                    )}
                  >
                    movie
                  </span>
                  <p
                    data-mol-id="editor-preview-label"
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('white', 90),
                      cm.fontFamily('mono'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                  >
                    {project.width ?? 1920}×{project.height ?? 1080} · {project.fps ?? 30}fps
                  </p>
                </div>
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.offset('top', 3),
                    cm.offset('left', 3),
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 10 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor({ var: '--video-text-muted-alt' }),
                    cm.bgColor('foreground', 40),
                    cm.backdropBlur(),
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.cornerRadius('default'),
                  )}
                >
                  {clips.length === 0
                    ? t('editor.noClips', {}, { defaultValue: 'No clips yet' })
                    : t(
                        'editor.clipCount',
                        { count: clips.length, dur: durationLabel(totalDuration) },
                        { defaultValue: '{{count}} clips · {{dur}}' },
                      )}
                </div>
              </div>
            </div>

            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center', gap: 4 }),
                cm.sp('py', 3),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor({ var: '--video-border-subtle' }),
                cm.bgColor({ var: '--video-input-bg' }),
              )}
            >
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={
                  isPlaying
                    ? t('common.pause', {}, { defaultValue: 'Pause' })
                    : t('common.play', {}, { defaultValue: 'Play' })
                }
                data-mol-id="editor-play"
                aria-pressed={isPlaying}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(12),
                  cm.h(12),
                  cm.cornerRadius('full'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom({ var: '--video-cta-from' }),
                  cm.gradientTo({ var: '--video-cta-to' }),
                  cm.textColor('white'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                  {isPlaying ? 'pause' : 'play_arrow'}
                </span>
              </button>
              <span
                className={cm.cn(
                  cm.w('px'),
                  cm.h(6),
                  cm.bgColor({ var: '--video-border-subtle' }),
                  cm.sp('mx', 2),
                )}
              />
              <span
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.textColor({ var: '--video-text-primary' }),
                  cm.tabularNumbers,
                )}
              >
                00:00:00
              </span>
              <span
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.textColor({ var: '--video-text-dim' }),
                )}
              >
                /
              </span>
              <span
                data-mol-id="editor-duration"
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  cm.textColor({ var: '--video-text-muted-alt' }),
                  cm.tabularNumbers,
                )}
              >
                {durationLabel(totalDuration)}
              </span>
            </div>

            <div
              className={cm.cn(
                cm.sp('p', 4),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor({ var: '--video-border-subtle' }),
              )}
            >
              <TimelinePreview
                caption={
                  clips.length === 0
                    ? t(
                        'editor.timelineEmpty',
                        {},
                        { defaultValue: 'Drag from the media panel to add to a track.' },
                      )
                    : t(
                        'editor.timelineCaption',
                        { tracks: tracks.length, clips: clips.length },
                        { defaultValue: '{{tracks}} tracks · {{clips}} clips' },
                      )
                }
              />
            </div>
          </section>

          <aside
            className={cm.cn(
              cm.borderWidth(undefined, 'top'),
              cm.when({ from: 'lg' }).borderWidth(0, 'top'),
              cm.when({ from: 'lg' }).borderWidth(undefined, 'left'),
              cm.borderColor({ var: '--video-border-subtle' }),
              cm.bgColor({ var: '--video-input-bg' }),
              cm.when({ from: 'lg' }).overflow('auto', 'y'),
              cm.stack(0),
            )}
            data-mol-id="editor-inspector"
          >
            <div
              className={cm.cn(
                cm.sp('p', 4),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor({ var: '--video-border-subtle' }),
              )}
            >
              <span
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--video-text-muted-alt' }),
                )}
              >
                {t('editor.inspector', {}, { defaultValue: 'Inspector' })}
              </span>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.sp('mt', 1),
                  cm.textColor({ var: '--video-text-primary' }),
                )}
              >
                {clips.length === 0
                  ? t('editor.noSelection', {}, { defaultValue: 'No clip selected' })
                  : t(
                      'editor.firstClip',
                      { name: clips[0].name ?? 'Clip 1' },
                      { defaultValue: '{{name}}' },
                    )}
              </p>
              <p
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.textColor({ var: '--video-text-dim' }),
                  cm.sp('mt', 0.5),
                )}
              >
                {tracks.length} tracks · {clips.length} clips
              </p>
            </div>

            <div
              className={cm.cn(
                cm.sp('p', 4),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor({ var: '--video-border-subtle' }),
                cm.stack(2),
              )}
            >
              <h4
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--video-link' }),
                )}
              >
                {t('editor.tracksHeading', {}, { defaultValue: 'Tracks' })}
              </h4>
              {tracks.length === 0 ? (
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor({ var: '--video-text-dim' }),
                    cm.fontFamily('mono'),
                  )}
                >
                  {t(
                    'editor.noTracks',
                    {},
                    { defaultValue: 'No tracks yet — add a clip to seed one.' },
                  )}
                </p>
              ) : (
                <ul className={cm.stack(2)} data-mol-id="editor-tracks">
                  {tracks.map((trk) => (
                    <li
                      key={trk.id}
                      data-mol-id={`editor-track-${trk.id}`}
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'between' }),
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.cornerRadius('md'),
                        cm.bgColor({ var: '--video-panel-bg' }),
                        cm.borderWidth(),
                        cm.borderColor({ var: '--video-border-subtle' }),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor({ var: '--video-text-primary' }),
                          cm.fontFamily('mono'),
                          cm.textTruncate,
                        )}
                      >
                        {trk.name}
                      </span>
                      <span
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor({ var: '--video-text-dim' }),
                        )}
                      >
                        {trk.type}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className={cm.cn(cm.sp('p', 4), cm.stack(2))}>
              <h4
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--video-link-hover' }),
                )}
              >
                {t('editor.clipsHeading', {}, { defaultValue: 'Clips' })}
              </h4>
              {clips.length === 0 ? (
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor({ var: '--video-text-dim' }),
                    cm.fontFamily('mono'),
                  )}
                >
                  {t(
                    'editor.noClipsHint',
                    {},
                    { defaultValue: 'No clips yet — click an asset on the left.' },
                  )}
                </p>
              ) : (
                <ul className={cm.stack(2)} data-mol-id="editor-clips">
                  {clips.map((c) => (
                    <li
                      key={c.id}
                      data-mol-id={`editor-clip-${c.id}`}
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'between' }),
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.cornerRadius('md'),
                        cm.bgColor({ var: '--video-panel-bg' }),
                        cm.borderWidth(),
                        cm.borderColor({ var: '--video-border-subtle' }),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor({ var: '--video-text-primary' }),
                          cm.fontFamily('mono'),
                          cm.textTruncate,
                        )}
                      >
                        {c.name ?? c.id.slice(0, 6)}
                      </span>
                      <span
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.textColor({ var: '--video-text-muted-alt' }),
                          cm.tabularNumbers,
                        )}
                      >
                        {durationLabel(c.end_time - c.start_time)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </div>
    </RushesLayout>
  )
}

export default Editor
