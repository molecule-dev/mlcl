/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { unwrapSingle } from '@molecule/app-http'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { RushesLayout } from '../components/RushesLayout.js'
import { type ProjectStatus, StatusPill } from '../components/StatusPill.js'
import { StudioStatTile } from '../components/StudioStatTile.js'
import { TimelinePreview } from '../components/TimelinePreview.js'

interface ProjectRow {
  id: string
  name: string
  description?: string | null
  width?: number | null
  height?: number | null
  fps?: number | null
  duration_ms?: number | null
  cover_url?: string | null
  template_id?: string | null
  created_at?: string | null
  updated_at?: string | null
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
  start_time?: number
  end_time?: number
  track_id: string
}
interface ExportRow {
  id: string
  format?: string | null
  resolution?: string | null
  status?: string | null
  progress?: number | null
  created_at?: string | null
  finished_at?: string | null
  output_url?: string | null
}

function arrayFrom<T>(res: unknown): T[] {
  const d = (res as { data?: unknown })?.data
  if (Array.isArray(d)) return d as T[]
  if (Array.isArray(res)) return res as T[]
  return []
}

function statusToPill(s?: string | null): ProjectStatus {
  if (s === 'done') return 'complete'
  if (s === 'failed' || s === 'error') return 'error'
  if (s === 'rendering') return 'rendering'
  return 'rendering'
}

function aspectFromDims(w?: number | null, h?: number | null): string {
  if (!w || !h) return '16:9'
  if (w === h) return '1:1'
  if (w / h > 16 / 9 + 0.5) return '21:9'
  if (h > w) return '9:16'
  return '16:9'
}

function durationLabel(ms?: number | null): string {
  if (!ms || ms <= 0) return '00:00:00'
  const t = Math.floor(ms / 1000)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const s = t % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function timeAgo(iso?: string | null): string {
  if (!iso) return ''
  const ts = new Date(iso).getTime()
  if (Number.isNaN(ts)) return ''
  const sec = Math.max(1, Math.floor((Date.now() - ts) / 1000))
  if (sec < 60) return `${sec}s ago`
  const m = Math.floor(sec / 60)
  if (m < 60) return `${m}m ago`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ago`
  const d = Math.floor(h / 24)
  return `${d}d ago`
}

export function ProjectDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const http = useHttpClient()
  const [project, setProject] = useState<ProjectRow | null>(null)
  const [tracks, setTracks] = useState<TrackRow[]>([])
  const [clips, setClips] = useState<ClipRow[]>([])
  const [exports, setExports] = useState<ExportRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [editingName, setEditingName] = useState(false)
  const [name, setName, fillName] = useForm({
    defaultValues: { name: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify([id]),
  }).asState('name')

  useEffect(() => {
    if (!id) return
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const projRes = await http.get(`/api/projects/${id}`)
        if (cancelled) return
        const proj = unwrapSingle<ProjectRow>(projRes.data)
        if (!proj || !proj.id) throw new Error('Project not found')
        setProject(proj as ProjectRow)
        fillName(proj.name ?? '')
        const [tRes, cRes, eRes] = await Promise.all([
          http.get(`/api/timeline/tracks?projectId=${id}`).catch(() => null),
          http.get(`/api/clips?projectId=${id}`).catch(() => null),
          http.get(`/api/exports?projectId=${id}`).catch(() => null),
        ])
        if (cancelled) return
        setTracks(arrayFrom<TrackRow>(tRes))
        setClips(arrayFrom<ClipRow>(cRes))
        setExports(arrayFrom<ExportRow>(eRes))
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load project.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [id, http, fillName])

  async function handleSaveName() {
    if (!project || !name.trim()) return
    try {
      const res = await http.put(`/api/projects/${project.id}`, { name: name.trim() })
      const updated = unwrapSingle<ProjectRow>(res.data)
      setProject(updated as ProjectRow)
      setEditingName(false)
      void track({ name: 'project.renamed', properties: { project_id: project.id } })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update project.')
    }
  }

  async function handleDelete() {
    if (!project) return
    if (
      !confirm(
        t(
          'projectDetail.confirmDelete',
          { name: project.name },
          { defaultValue: 'Delete "{{name}}" and all its clips? This cannot be undone.' },
        ),
      )
    )
      return
    setDeleting(true)
    setError(null)
    try {
      await http.delete(`/api/projects/${project.id}`)
      void track({ name: 'project.deleted', properties: { project_id: project.id } })
      navigate('/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.')
      setDeleting(false)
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
      const created = unwrapSingle<ExportRow>(res.data)
      if (!created?.id) throw new Error('Export not created')
      void track({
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
        title={t('projectDetail.loading', {}, { defaultValue: 'Loading project…' })}
        breadcrumb="// projects"
      >
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor({ var: '--video-text-muted-alt' }),
            cm.fontFamily('mono'),
          )}
        >
          {t('projectDetail.loading', {}, { defaultValue: 'Loading project…' })}
        </p>
      </RushesLayout>
    )
  }
  if (error || !project) {
    return (
      <RushesLayout
        title={t('projectDetail.error', {}, { defaultValue: 'Project unavailable' })}
        breadcrumb="// projects"
      >
        <div className={cm.stack(4)}>
          <p
            role="alert"
            data-mol-id="project-error"
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor({ var: '--video-error-text' }),
              cm.fontFamily('mono'),
            )}
          >
            {error ?? t('projectDetail.notFound', {}, { defaultValue: 'Project not found.' })}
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

  const activeRender = exports.find((e) => e.status === 'rendering' || e.status === 'pending')
  const totalDurationMs = clips.reduce(
    (acc, c) => acc + Math.max(0, (c.end_time ?? 0) - (c.start_time ?? 0)),
    0,
  )

  return (
    <RushesLayout
      title={project.name}
      breadcrumb={t('projectDetail.crumb', {}, { defaultValue: '// projects › detail' })}
      toolbar={
        <Link
          to={`/editor/${project.id}`}
          data-mol-id="projectDetail-edit"
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.flex({ align: 'center', gap: 1 }),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.cornerRadius('md'),
            cm.gradientDirection('r'),
            cm.gradientFrom({ var: '--video-cta-from' }),
            cm.gradientTo({ var: '--video-cta-to' }),
            cm.textColor('white'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontFamily('mono'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>edit</span>
          <span>{t('projectDetail.edit', {}, { defaultValue: 'Open editor' })}</span>
        </Link>
      }
    >
      <div className={cm.stack(6)} data-mol-id="project-detail">
        <header
          className={cm.cn(
            cm.sp('p', 6),
            cm.stack(4),
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor({ var: '--video-border-subtle' }),
            cm.gradientDirection('br'),
            cm.gradientFrom({ var: '--video-panel-bg' }),
            cm.gradientTo({ var: '--video-panel-bg-alt' }),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', -20),
              cm.offset('right', -20),
              cm.w({ px: 400 }),
              cm.h({ px: 400 }),
              cm.cornerRadius('full'),
              cm.bgColor({ var: '--video-cta-from' }, 15),
              cm.blur('3xl'),
              cm.pointerEvents('none'),
            )}
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', -20),
              cm.offset('left', -20),
              cm.w({ px: 300 }),
              cm.h({ px: 300 }),
              cm.cornerRadius('full'),
              cm.bgColor({ var: '--video-link-hover' }, 15),
              cm.blur('3xl'),
              cm.pointerEvents('none'),
            )}
          />
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 3 }),
              cm.position('relative'),
              cm.zIndex(10),
            )}
          >
            <StatusPill
              status={activeRender ? 'rendering' : 'ready'}
              label={
                activeRender
                  ? t('projectDetail.activeRender', {}, { defaultValue: 'Render in progress' })
                  : t('projectDetail.ready', {}, { defaultValue: 'Ready' })
              }
            />
            <span
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--video-text-muted-alt' }),
              )}
            >
              {t(
                'projectDetail.id',
                { id: project.id.slice(0, 8) },
                { defaultValue: '// id · {{id}}' },
              )}
            </span>
          </div>
          {editingName ? (
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              <input
                type="text"
                data-mol-id="project-name-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('xl'),
                  cm.cornerRadius('md'),
                  cm.bgColor({ var: '--video-input-bg' }),
                  cm.textColor({ var: '--video-text-primary' }),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--video-cta-from' }, undefined, 40),
                  cm.when({ on: 'focus' }).borderColor({ var: '--video-cta-from' }),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.transition('colors'),
                  cm.flexFactor(1),
                )}
              />
              <button
                disabled={!name.trim()}
                type="button"
                data-mol-id="project-name-save"
                onClick={handleSaveName}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('xs'),
                  cm.cornerRadius('md'),
                  cm.gradientDirection('r'),
                  cm.gradientFrom({ var: '--video-cta-from' }),
                  cm.gradientTo({ var: '--video-cta-to' }),
                  cm.textColor('white'),
                  cm.fontWeight('semibold'),
                )}
              >
                {t('common.save', {}, { defaultValue: 'Save' })}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingName(false)
                  setName(project.name)
                }}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('xs'),
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--video-border-subtle' }),
                  cm.textColor({ var: '--video-text-muted-alt' }),
                )}
              >
                {t('common.cancel', {}, { defaultValue: 'Cancel' })}
              </button>
            </div>
          ) : (
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 3 }),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              <h2
                data-mol-id="project-name"
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor({ var: '--video-text-primary' }),
                )}
              >
                {project.name}
              </h2>
              <button
                type="button"
                data-mol-id="project-name-edit"
                onClick={() => setEditingName(true)}
                aria-label={t('projectDetail.rename', {}, { defaultValue: 'Rename project' })}
                className={cm.cn(
                  cm.textColor({ var: '--video-text-muted-alt' }),
                  cm.when({ on: 'hover' }).textColor({ var: '--video-link' }),
                  cm.transition('colors'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>edit</span>
              </button>
            </div>
          )}
          {project.description && (
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor({ var: '--video-text-muted-alt' }),
                cm.maxW({ px: 640 }),
                cm.position('relative'),
                cm.zIndex(10),
              )}
            >
              {project.description}
            </p>
          )}
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 4 }),
              cm.position('relative'),
              cm.zIndex(10),
              cm.flexWrap('wrap'),
            )}
          >
            <Pill
              icon="aspect_ratio"
              label={`${aspectFromDims(project.width, project.height)} · ${project.width ?? 1920}×${project.height ?? 1080}`}
            />
            <Pill icon="schedule" label={durationLabel(totalDurationMs || project.duration_ms)} />
            <Pill icon="speed" label={`${project.fps ?? 30}fps`} />
            <Pill
              icon="layers"
              label={t(
                'projectDetail.tracks',
                { tracks: tracks.length, clips: clips.length },
                { defaultValue: '{{tracks}} tracks · {{clips}} clips' },
              )}
            />
          </div>
          <div className={cm.cn(cm.flex({ gap: 2 }), cm.position('relative'), cm.zIndex(10))}>
            <button
              type="button"
              data-mol-id="project-export"
              onClick={handleExport}
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.flex({ align: 'center', gap: 2 }),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.gradientDirection('r'),
                cm.gradientFrom({ var: '--video-cta-from' }),
                cm.gradientTo({ var: '--video-cta-to' }),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>cloud_upload</span>
              <span>{t('projectDetail.queueRender', {}, { defaultValue: 'Queue render' })}</span>
            </button>
            <button
              type="button"
              data-mol-id="project-delete"
              onClick={handleDelete}
              disabled={deleting}
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.flex({ align: 'center', gap: 2 }),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor({ var: '--video-danger' }, undefined, 40),
                cm.textColor({ var: '--video-error-text' }),
                cm.when({ on: 'hover' }).bgColor({ var: '--video-danger' }, 10),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>delete</span>
              <span>
                {deleting
                  ? t('common.deletingEllipsis', {}, { defaultValue: 'Deleting…' })
                  : t('projectDetail.delete', {}, { defaultValue: 'Delete project' })}
              </span>
            </button>
          </div>
        </header>

        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(4),
            cm.gap(4),
          )}
        >
          <StudioStatTile
            label={t('projectDetail.statTracks', {}, { defaultValue: 'Tracks' })}
            value={String(tracks.length)}
            accent="violet"
            icon="layers"
          />
          <StudioStatTile
            label={t('projectDetail.statClips', {}, { defaultValue: 'Clips' })}
            value={String(clips.length)}
            accent="cyan"
            icon="video_library"
          />
          <StudioStatTile
            label={t('projectDetail.statRenders', {}, { defaultValue: 'Renders' })}
            value={String(exports.length)}
            accent="pink"
            icon="movie"
          />
          <StudioStatTile
            label={t('projectDetail.statUpdated', {}, { defaultValue: 'Last updated' })}
            value={timeAgo(project.updated_at ?? project.created_at) || '—'}
            accent="amber"
            icon="history"
          />
        </div>

        <TimelinePreview
          caption={t(
            'projectDetail.timelineCaption',
            { tracks: tracks.length, clips: clips.length },
            { defaultValue: '{{tracks}} tracks · {{clips}} clips · open the editor to scrub' },
          )}
        />

        <section
          className={cm.cn(
            cm.sp('p', 5),
            cm.stack(4),
            cm.cornerRadius('xl'),
            cm.bgColor({ var: '--video-panel-bg' }),
            cm.borderWidth(),
            cm.borderColor({ var: '--video-border-subtle' }),
          )}
        >
          <header className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
            <h3
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor({ var: '--video-text-primary' }),
              )}
            >
              {t('projectDetail.renderHistory', {}, { defaultValue: 'Render history' })}
            </h3>
            <Link
              to="/export"
              className={cm.cn(
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--video-link' }),
                cm.when({ on: 'hover' }).textColor({ var: '--video-link-hover' }),
              )}
            >
              {t('projectDetail.openQueue', {}, { defaultValue: 'Open queue →' })}
            </Link>
          </header>
          {exports.length === 0 ? (
            <p
              data-mol-id="project-renders-empty"
              className={cm.cn(cm.textSize('xs'), cm.textColor({ var: '--video-text-muted-alt' }))}
            >
              {t(
                'projectDetail.noRenders',
                {},
                { defaultValue: 'No renders yet — queue one above.' },
              )}
            </p>
          ) : (
            <ul className={cm.stack(3)} data-mol-id="project-renders">
              {exports.map((r) => (
                <li
                  key={r.id}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.flex({ align: 'center', justify: 'between', gap: 3 }),
                    cm.cornerRadius('md'),
                    cm.bgColor({ var: '--video-input-bg' }),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--video-border-subtle' }),
                  )}
                >
                  <div className={cm.stack(0)}>
                    <Link
                      to={`/export/${r.id}`}
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontFamily('mono'),
                        cm.textColor({ var: '--video-text-primary' }),
                        cm.when({ on: 'hover' }).textColor({ var: '--video-link' }),
                      )}
                    >
                      {r.id.slice(0, 8)}.{r.format ?? 'mp4'}
                    </Link>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor({ var: '--video-text-muted-alt' }),
                      )}
                    >
                      {r.resolution ?? '1080p'} · {(r.format ?? 'mp4').toUpperCase()}
                    </span>
                  </div>
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
                    {r.finished_at && (
                      <span
                        className={cm.cn(
                          cm.fontFamily('mono'),
                          cm.textSize({ px: 10 }),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.textColor({ var: '--video-text-dim' }),
                        )}
                      >
                        {timeAgo(r.finished_at)}
                      </span>
                    )}
                    <StatusPill status={statusToPill(r.status)} label={r.status ?? 'pending'} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </RushesLayout>
  )
}

interface PillProps {
  icon: string
  label: string
}
function Pill({ icon, label }: PillProps) {
  const cm = getClassMap()
  return (
    <span
      className={cm.cn(
        cm.flex({ align: 'center', gap: 1 }),
        cm.sp('px', 3),
        cm.sp('py', 1),
        cm.cornerRadius('full'),
        cm.bgColor({ var: '--video-input-bg' }, 60),
        cm.borderWidth(),
        cm.borderColor({ var: '--video-border-subtle' }),
        cm.fontFamily('mono'),
        cm.textSize({ px: 10 }),
        cm.textTransform('uppercase'),
        cm.letterSpacing('widest'),
        cm.textColor({ var: '--video-text-muted-alt' }),
      )}
    >
      <span
        className={cm.cn(
          cm.iconGlyphFont,
          cm.textSize({ px: 14 }),
          cm.textColor({ var: '--video-link' }),
        )}
      >
        {icon}
      </span>
      <span>{label}</span>
    </span>
  )
}

export default ProjectDetail
