import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AnimationToolLayout } from '../components/AnimationToolLayout.js'
import { KeyframeTimelineMini, type Track } from '../components/KeyframeTimelineMini.js'
import { StatusPill } from '../components/StatusPill.js'

interface ApiProject {
  id: string
  name: string
  width?: number
  height?: number
  fps?: number
  duration?: number | string
}

interface ApiLayer {
  id: string
  project_id: string
  name: string
  type: string
  parent_id: string | null
  z_index: number
  locked: boolean
  hidden: boolean
}

interface ApiKeyframe {
  id: string
  project_id: string
  layer_id: string | null
  time: number | string | null
  property: string | null
  value: unknown
  easing: string | null
}

const LAYER_ICON_BY_TYPE: Record<string, string> = {
  shape: 'rectangle',
  text: 'text_fields',
  image: 'image',
  group: 'folder',
  mask: 'visibility',
}

export function Editor() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()

  const [tool, setTool] = useState<'select' | 'transform' | 'pen' | 'text'>('transform')
  const [project, setProject] = useState<ApiProject | null>(null)
  const [projectError, setProjectError] = useState<string | null>(null)
  const [layers, setLayers] = useState<ApiLayer[] | null>(null)
  const [layersError, setLayersError] = useState<string | null>(null)
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [keyframes, setKeyframes] = useState<ApiKeyframe[] | null>(null)
  const [addingKeyframe, setAddingKeyframe] = useState(false)
  const [keyframeError, setKeyframeError] = useState<string | null>(null)
  const [playhead, setPlayhead] = useState(0)
  const [playing, setPlaying] = useState(false)
  const playheadRef = useRef(playhead)
  playheadRef.current = playhead

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setProject(null)
    setProjectError(null)
    http
      .get<ApiProject>(`/api/projects/${encodeURIComponent(id)}`)
      .then((res) => {
        if (cancelled) return
        setProject(res.data)
      })
      .catch(() => {
        if (cancelled) return
        setProjectError(t('editor.projectError', {}, { defaultValue: 'Could not load project.' }))
      })
    return () => {
      cancelled = true
    }
  }, [id, http, t])

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLayers(null)
    setLayersError(null)
    http
      .get<ApiLayer[] | { data: ApiLayer[] }>(`/api/layers?projectId=${encodeURIComponent(id)}`)
      .then((res) => {
        if (cancelled) return
        const arr = Array.isArray(res.data)
          ? (res.data as ApiLayer[])
          : ((res.data as { data?: ApiLayer[] }).data ?? [])
        setLayers(arr)
        if (arr.length > 0) setSelectedLayerId(arr[0]!.id)
      })
      .catch(() => {
        if (cancelled) return
        setLayersError(t('editor.layersError', {}, { defaultValue: 'Could not load layers.' }))
        setLayers([])
      })
    return () => {
      cancelled = true
    }
  }, [id, http, t])

  async function handleAddLayer() {
    // Always POST — never invent a local-only layer. A layer that doesn't
    // round-trip through the backend won't appear in any other view, won't
    // show up after reload, and won't be exportable.
    if (!id || adding) return
    setAdding(true)
    try {
      const res = await http.post<ApiLayer>('/api/layers', {
        projectId: id,
        name: t('editor.newLayerName', {}, { defaultValue: 'New layer' }),
        type: 'shape',
      })
      const created = res.data as ApiLayer | { data?: ApiLayer } | null
      const layer =
        created && 'id' in (created as ApiLayer)
          ? (created as ApiLayer)
          : ((created as { data?: ApiLayer } | null)?.data ?? null)
      if (layer) {
        setLayers((prev) => (prev ? [...prev, layer] : [layer]))
        setSelectedLayerId(layer.id)
        setLayersError(null)
      } else {
        setLayersError(t('editor.addLayerError', {}, { defaultValue: 'Could not add layer.' }))
      }
    } catch (error) {
      logError('editor.addLayer', error)
      setLayersError(t('editor.addLayerError', {}, { defaultValue: 'Could not add layer.' }))
    } finally {
      setAdding(false)
    }
  }

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setKeyframes(null)
    http
      .get<ApiKeyframe[] | { data: ApiKeyframe[] }>(
        `/api/keyframes?projectId=${encodeURIComponent(id)}`,
      )
      .then((res) => {
        if (cancelled) return
        const arr = Array.isArray(res.data)
          ? (res.data as ApiKeyframe[])
          : ((res.data as { data?: ApiKeyframe[] }).data ?? [])
        setKeyframes(arr)
      })
      .catch(() => {
        if (cancelled) return
        setKeyframes([])
      })
    return () => {
      cancelled = true
    }
  }, [id, http])

  async function handleAddKeyframe() {
    // Real POST — the keyframe must survive reload and show up in exports,
    // not just decorate the timeline until the next render.
    if (!id || addingKeyframe) return
    setAddingKeyframe(true)
    setKeyframeError(null)
    try {
      const res = await http.post<ApiKeyframe>('/api/keyframes', {
        projectId: id,
        layerId: selectedLayer?.id,
        time: Number((currentFrame / fps).toFixed(3)),
        property: 'opacity',
        easing: 'linear',
      })
      const created = res.data as ApiKeyframe | { data?: ApiKeyframe } | null
      const keyframe =
        created && 'id' in (created as ApiKeyframe)
          ? (created as ApiKeyframe)
          : ((created as { data?: ApiKeyframe } | null)?.data ?? null)
      if (keyframe) {
        setKeyframes((prev) => (prev ? [...prev, keyframe] : [keyframe]))
        track({
          name: 'frame.added',
          properties: { projectId: id, layerId: selectedLayer?.id ?? null, frame: currentFrame },
        })
      } else {
        setKeyframeError(
          t('editor.addKeyframeError', {}, { defaultValue: 'Could not add keyframe.' }),
        )
      }
    } catch (error) {
      logError('editor.addKeyframe', error)
      setKeyframeError(
        t('editor.addKeyframeError', {}, { defaultValue: 'Could not add keyframe.' }),
      )
    } finally {
      setAddingKeyframe(false)
    }
  }

  const selectedLayer = layers?.find((l) => l.id === selectedLayerId) ?? layers?.[0] ?? null
  const projectName =
    project?.name ?? t('editor.untitled', {}, { defaultValue: 'Untitled project' })
  // `|| default` (not ??): a fresh project can persist fps/size as 0, and
  // Number(0) is not nullish — the timeline would divide by a 0 fps forever.
  const fps = Number(project?.fps) || 60
  const width = Number(project?.width) || 800
  const height = Number(project?.height) || 600
  // Timeline playback window in seconds — clamped so a stray 0/absurd
  // duration can't freeze the playhead or spin the loop for minutes.
  const durationSec = Math.min(Math.max(Number(project?.duration) || 5, 1), 30)
  const totalFrames = Math.round(durationSec * fps)
  const currentFrame = Math.min(totalFrames, Math.round((playhead / 100) * totalFrames))

  // Drive the playhead with rAF while playing; a full sweep ends paused at 100%.
  useEffect(() => {
    if (!playing) return
    let raf = 0
    const start = performance.now() - (playheadRef.current / 100) * durationSec * 1000
    const tick = (now: number) => {
      const pct = ((now - start) / (durationSec * 1000)) * 100
      if (pct >= 100) {
        setPlayhead(100)
        setPlaying(false)
        return
      }
      setPlayhead(pct)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, durationSec])

  function togglePlay() {
    if (playing) {
      setPlaying(false)
      return
    }
    if (playheadRef.current >= 100) setPlayhead(0)
    setPlaying(true)
  }

  function stopPlayback() {
    setPlaying(false)
    setPlayhead(0)
  }

  // Group real keyframes by property into timeline tracks; falls back to the
  // widget's illustrative defaults while the project has none yet.
  const keyframeTracks = useMemo<Track[] | undefined>(() => {
    if (!keyframes || keyframes.length === 0) return undefined
    const byProperty = new Map<string, number[]>()
    for (const kf of keyframes) {
      const prop = kf.property || 'opacity'
      const pct = durationSec > 0 ? (Number(kf.time ?? 0) / durationSec) * 100 : 0
      const list = byProperty.get(prop) ?? []
      list.push(Math.min(100, Math.max(0, pct)))
      byProperty.set(prop, list)
    }
    return [...byProperty.entries()].map(([label, positions]) => ({
      label,
      keyframes: positions,
    }))
  }, [keyframes, durationSec])

  return (
    <AnimationToolLayout
      title={t('editor.title', { name: projectName }, { defaultValue: '{{name}}' })}
      breadcrumb={t('editor.crumb', { tool }, { defaultValue: '// projects › edit · {{tool}}' })}
      toolbar={
        <Link
          to={id ? `/projects/${id}/export` : '/projects'}
          data-mol-id="editor-export"
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.flex({ align: 'center', gap: 1 }),
            cm.sp('px', 3),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.cornerRadius('md'),
            cm.gradientDirection('r'),
            cm.gradientFrom({ var: '--anim-primary' }),
            cm.gradientTo({ var: '--anim-secondary' }),
            cm.textColor('white'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.fontFamily('mono'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>ios_share</span>
          <span>{t('common.export', {}, { defaultValue: 'Export' })}</span>
        </Link>
      }
      fullBleed
    >
      <div className={cm.cn(cm.flex({ direction: 'col' }), cm.h('full'), cm.minH(0))}>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 2 }),
            cm.sp('px', 3),
            cm.when({ from: 'md' }).sp('px', 4),
            cm.minH(12),
            cm.sp('py', 1),
            cm.flexWrap('wrap'),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor({ var: '--anim-border' }),
            cm.bgColor({ var: '--anim-surface' }, 60),
          )}
        >
          {(
            [
              { id: 'select', icon: 'mouse' },
              { id: 'transform', icon: 'transform' },
              { id: 'pen', icon: 'edit' },
              { id: 'text', icon: 'text_fields' },
            ] as const
          ).map((toolItem) => (
            <button
              key={toolItem.id}
              type="button"
              onClick={() => setTool(toolItem.id)}
              data-mol-id={`tool-${toolItem.id}`}
              className={cm.cn(
                cm.w(10),
                cm.h(10),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.cornerRadius('md'),
                cm.transition('colors'),
                tool === toolItem.id
                  ? cm.cn(
                      cm.bgColor({ var: '--anim-primary' }, 15),
                      cm.textColor({ var: '--anim-primary' }),
                      cm.borderWidth(),
                      cm.borderColor({ var: '--anim-primary' }, undefined, 40),
                    )
                  : cm.cn(
                      cm.textColor({ var: '--anim-text-secondary' }),
                      cm.when({ on: 'hover' }).bgColor({ var: '--anim-surface-elevated' }),
                    ),
              )}
              aria-label={t(`editor.tool.${toolItem.id}`, {}, { defaultValue: toolItem.id })}
              aria-pressed={tool === toolItem.id}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                {toolItem.icon}
              </span>
            </button>
          ))}
          <div
            className={cm.cn(
              cm.h(6),
              cm.w('px'),
              cm.bgColor({ var: '--anim-border' }),
              cm.sp('mx', 2),
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('block'),
            )}
          />
          <StatusPill
            status="rendering"
            label={t('editor.autoSave', {}, { defaultValue: 'Auto-saving' })}
          />
          <span
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor({ var: '--anim-text-muted' }),
              cm.sp('ml', 'auto'),
            )}
          >
            {t(
              'editor.coords',
              { width, height, fps },
              { defaultValue: '{{width}} × {{height}} · {{fps}}fps' },
            )}
          </span>
        </div>

        <div
          className={cm.cn(
            cm.flex({ direction: 'col' }),
            cm.when({ from: 'lg' }).flexDirection('row'),
            cm.flexFactor(1),
            cm.minH(0),
            cm.when({ from: 'lg' }).overflow('hidden'),
          )}
        >
          <aside
            className={cm.cn(
              cm.sp('p', 4),
              cm.stack(4),
              cm.w('full'),
              cm.when({ from: 'lg' }).w({ px: 260 }),
              cm.when({ from: 'lg' }).flexShrink(0),
              cm.borderWidth(undefined, 'bottom'),
              cm.when({ from: 'lg' }).borderWidth(0, 'bottom'),
              cm.when({ from: 'lg' }).borderWidth(undefined, 'right'),
              cm.borderColor({ var: '--anim-border' }),
              cm.bgColor({ var: '--anim-surface' }, 60),
              cm.when({ from: 'lg' }).overflow('auto', 'y'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontFamily('mono'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--anim-text-secondary' }),
              )}
            >
              {t('editor.layers', {}, { defaultValue: 'Layers' })}
            </h3>
            {layers === null ? (
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor({ var: '--anim-text-secondary' }),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
              >
                {t('editor.layersLoading', {}, { defaultValue: 'Loading layers…' })}
              </p>
            ) : layersError ? (
              <p
                role="alert"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor({ var: '--anim-danger' }),
                  cm.fontFamily('mono'),
                )}
              >
                {layersError}
              </p>
            ) : layers.length === 0 ? (
              <p
                className={cm.cn(cm.textSize('xs'), cm.textColor({ var: '--anim-text-secondary' }))}
              >
                {t('editor.noLayers', {}, { defaultValue: 'No layers yet — add the first.' })}
              </p>
            ) : (
              <ul
                className={cm.stack(1)}
                role="listbox"
                aria-label={t('editor.layersList', {}, { defaultValue: 'Layers' })}
              >
                {layers.map((layer) => (
                  <li
                    key={layer.id}
                    onClick={() => setSelectedLayerId(layer.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setSelectedLayerId(layer.id)
                      }
                    }}
                    data-mol-id={`editor-layer-${layer.id}`}
                    role="option"
                    aria-selected={selectedLayerId === layer.id}
                    tabIndex={0}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 2 }),
                      cm.sp('px', 2),
                      cm.sp('py', 2),
                      cm.cornerRadius('md'),
                      cm.when({ on: 'hover' }).bgColor({ var: '--anim-surface-elevated' }),
                      cm.transition('colors'),
                      cm.cursor('pointer'),
                      selectedLayerId === layer.id &&
                        cm.cn(
                          cm.bgColor({ var: '--anim-primary' }, 10),
                          cm.borderWidth(2, 'left'),
                          cm.borderColor({ var: '--anim-primary' }),
                        ),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 14 }),
                        !layer.hidden
                          ? cm.textColor({ var: '--anim-primary' })
                          : cm.textColor({ var: '--anim-text-muted' }),
                      )}
                    >
                      {!layer.hidden ? 'visibility' : 'visibility_off'}
                    </span>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 14 }),
                        layer.locked
                          ? cm.textColor({ var: '--anim-accent' })
                          : cm.textColor({ var: '--anim-text-muted' }),
                      )}
                    >
                      {layer.locked ? 'lock' : 'lock_open'}
                    </span>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 14 }),
                        cm.textColor({ var: '--anim-text-secondary' }),
                      )}
                    >
                      {LAYER_ICON_BY_TYPE[layer.type] ?? 'layers'}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor({ var: '--anim-text' }),
                        cm.textTruncate,
                      )}
                    >
                      {layer.name}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <button
              onClick={handleAddLayer}
              type="button"
              disabled={adding || !id}
              data-mol-id="editor-add-layer"
              className={cm.cn(
                cm.w('full'),
                cm.flex({ align: 'center', justify: 'center', gap: 1 }),
                cm.sp('py', 2),
                cm.textSize('xs'),
                cm.cornerRadius('md'),
                cm.borderWidth(),
                cm.borderStyle('dashed'),
                cm.borderColor({ var: '--anim-border' }),
                cm.textColor({ var: '--anim-text-secondary' }),
                cm.when({ on: 'hover' }).borderColor({ var: '--anim-primary' }, undefined, 40),
                cm.when({ on: 'hover' }).textColor({ var: '--anim-primary' }),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>add</span>
              {adding
                ? t('common.addingEllipsis', {}, { defaultValue: 'Adding…' })
                : t('editor.addLayer', {}, { defaultValue: 'Add layer' })}
            </button>
          </aside>

          <section
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.flexFactor(1),
              cm.bgColor({ var: '--anim-background' }),
              cm.minW(0),
              cm.minH({ px: 340 }),
              cm.when({ from: 'lg' }).minH(0),
              cm.when({ from: 'lg' }).overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(
                cm.flexFactor(1),
                cm.position('relative'),
                cm.overflow('hidden'),
                cm.minH({ px: 220 }),
              )}
              style={{
                backgroundImage:
                  'radial-gradient(circle at 2px 2px, color-mix(in srgb, var(--anim-primary) 10%, transparent) 1px, transparent 0)',
                backgroundSize: '24px 24px',
              }}
            >
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.sp('p', 4),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w('full'),
                    cm.maxW({ px: 420 }),
                    cm.h({ px: 260 }),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor({ var: '--anim-border' }),
                    cm.bgColor({ var: '--anim-surface' }),
                    cm.shadow({
                      x: 0,
                      y: 30,
                      blur: 80,
                      spread: -20,
                      color: { var: '--anim-primary' },
                      alpha: 50,
                    }),
                    cm.position('relative'),
                  )}
                >
                  {projectError ? (
                    <p
                      role="alert"
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.textColor({ var: '--anim-danger' }),
                        cm.fontFamily('mono'),
                      )}
                    >
                      {projectError}
                    </p>
                  ) : (
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.textSize('lg'),
                        cm.textColor({ var: '--anim-text' }),
                        cm.fontFamily('headline'),
                      )}
                    >
                      {selectedLayer?.name ?? projectName}
                    </span>
                  )}
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.inset(0),
                      cm.borderWidth(2),
                      cm.borderStyle('dashed'),
                      cm.borderColor({ var: '--anim-primary' }, undefined, 40),
                      cm.cornerRadius('2xl'),
                      cm.pointerEvents('none'),
                    )}
                  />
                  {[
                    { className: cm.cn(cm.offset('top', -1), cm.offset('left', -1)) },
                    { className: cm.cn(cm.offset('top', -1), cm.offset('right', -1)) },
                    { className: cm.cn(cm.offset('bottom', -1), cm.offset('left', -1)) },
                    { className: cm.cn(cm.offset('bottom', -1), cm.offset('right', -1)) },
                  ].map((handle) => (
                    <div
                      key={handle.className}
                      className={cm.cn(
                        cm.position('absolute'),
                        cm.w(2),
                        cm.h(2),
                        cm.bgColor('surface'),
                        cm.borderWidth(),
                        cm.borderColor({ var: '--anim-primary' }),
                        handle.className,
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div
              className={cm.cn(
                cm.borderWidth(undefined, 'top'),
                cm.borderColor({ var: '--anim-border' }),
                cm.sp('p', 4),
                cm.bgColor({ var: '--anim-background' }),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('mb', 3),
                  cm.flexWrap('wrap'),
                )}
              >
                <button
                  type="button"
                  onClick={togglePlay}
                  data-mol-id="editor-play"
                  className={cm.cn(
                    cm.w(10),
                    cm.h(10),
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.cornerRadius('full'),
                    cm.gradientDirection('r'),
                    cm.gradientFrom({ var: '--anim-primary' }),
                    cm.gradientTo({ var: '--anim-secondary' }),
                    cm.textColor('white'),
                    cm.when({ on: 'hover' }).opacity(90),
                    cm.transition('opacity'),
                  )}
                  aria-label={
                    playing
                      ? t('editor.pause', {}, { defaultValue: 'Pause' })
                      : t('editor.play', {}, { defaultValue: 'Play' })
                  }
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                    {playing ? 'pause' : 'play_arrow'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={stopPlayback}
                  data-mol-id="editor-stop"
                  className={cm.cn(
                    cm.w(10),
                    cm.h(10),
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.cornerRadius('full'),
                    cm.borderWidth(),
                    cm.transition('colors'),
                  )}
                  style={{
                    color: 'var(--anim-text-secondary)',
                    borderColor: 'var(--anim-border)',
                  }}
                  aria-label={t('editor.stop', {}, { defaultValue: 'Stop' })}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>stop</span>
                </button>
                <button
                  type="button"
                  onClick={handleAddKeyframe}
                  disabled={addingKeyframe || !id || !selectedLayer}
                  data-mol-id="editor-add-keyframe"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 1 }),
                    cm.sp('px', 3),
                    cm.h(10),
                    cm.cornerRadius('md'),
                    cm.borderWidth(),
                    cm.borderStyle('dashed'),
                    cm.textColor({ var: '--anim-text-secondary' }),
                    cm.when({ on: 'hover' }).textColor({ var: '--anim-primary' }),
                    cm.transition('colors'),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                  style={{ borderColor: 'var(--anim-border)' }}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}>add</span>
                  <span className={cm.cn(cm.textSize('xs'))}>
                    {addingKeyframe
                      ? t('common.addingEllipsis', {}, { defaultValue: 'Adding…' })
                      : t('editor.addKeyframe', {}, { defaultValue: 'Add keyframe' })}
                  </span>
                </button>
                <span
                  data-mol-id="editor-frame-counter"
                  className={cm.cn(
                    cm.fontFamily('mono'),
                    cm.textSize({ px: 11 }),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor({ var: '--anim-text-muted' }),
                    cm.sp('ml', 'auto'),
                  )}
                >
                  {t(
                    'editor.frameCounter',
                    { frame: currentFrame, total: totalFrames },
                    { defaultValue: 'frame {{frame}} / {{total}}' },
                  )}
                </span>
              </div>
              {keyframeError ? (
                <p
                  role="alert"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mb', 2),
                    cm.textColor({ var: '--anim-danger' }),
                    cm.fontFamily('mono'),
                  )}
                >
                  {keyframeError}
                </p>
              ) : null}
              {/* Frame strips keep a legible width and scroll horizontally on
                  small screens instead of shrinking into illegibility. */}
              <div className={cm.overflow('auto', 'x')}>
                <div className={cm.minW({ px: 520 })}>
                  <KeyframeTimelineMini tracks={keyframeTracks} playheadPercent={playhead} />
                </div>
              </div>
            </div>
          </section>

          <aside
            className={cm.cn(
              cm.sp('p', 4),
              cm.stack(4),
              cm.w('full'),
              cm.when({ from: 'lg' }).w({ px: 300 }),
              cm.when({ from: 'lg' }).flexShrink(0),
              cm.borderWidth(undefined, 'top'),
              cm.when({ from: 'lg' }).borderWidth(0, 'top'),
              cm.when({ from: 'lg' }).borderWidth(undefined, 'left'),
              cm.borderColor({ var: '--anim-border' }),
              cm.bgColor({ var: '--anim-surface' }, 60),
              cm.when({ from: 'lg' }).overflow('auto', 'y'),
            )}
          >
            <h3
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontFamily('mono'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--anim-text-secondary' }),
              )}
            >
              {t('editor.inspector', {}, { defaultValue: 'Inspector' })}
            </h3>
            <section className={cm.stack(2)}>
              <h4
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textColor({ var: '--anim-text' }),
                )}
              >
                {t('editor.group.project', {}, { defaultValue: 'Project' })}
              </h4>
              <dl className={cm.cn(cm.display('grid'), cm.gridColumns(2), cm.gap(2))}>
                {[
                  {
                    label: t('editor.prop.width', {}, { defaultValue: 'W' }),
                    value: String(width),
                  },
                  {
                    label: t('editor.prop.height', {}, { defaultValue: 'H' }),
                    value: String(height),
                  },
                  { label: t('editor.prop.fps', {}, { defaultValue: 'FPS' }), value: String(fps) },
                  {
                    label: t('editor.prop.duration', {}, { defaultValue: 'DUR' }),
                    value: String(project?.duration ?? 0),
                  },
                ].map((row) => (
                  <div
                    key={row.label}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.cornerRadius('md'),
                      cm.bgColor({ var: '--anim-background' }),
                      cm.borderWidth(),
                      cm.borderColor({ var: '--anim-border' }),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('between'),
                    )}
                  >
                    <dt
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontFamily('mono'),
                        cm.textColor({ var: '--anim-text-secondary' }),
                      )}
                    >
                      {row.label}
                    </dt>
                    <dd
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontFamily('mono'),
                        cm.textColor({ var: '--anim-text' }),
                      )}
                    >
                      {row.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
            {selectedLayer ? (
              <section className={cm.stack(2)}>
                <h4
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor({ var: '--anim-text' }),
                  )}
                >
                  {t('editor.group.layer', {}, { defaultValue: 'Layer' })}
                </h4>
                <dl className={cm.cn(cm.display('grid'), cm.gridColumns(2), cm.gap(2))}>
                  {[
                    {
                      label: t('form.name', {}, { defaultValue: 'Name' }),
                      value: selectedLayer.name,
                      accent: true,
                    },
                    {
                      label: t('form.type', {}, { defaultValue: 'Type' }),
                      value: selectedLayer.type,
                    },
                    {
                      label: t('editor.prop.zIndex', {}, { defaultValue: 'Z' }),
                      value: String(selectedLayer.z_index),
                    },
                    {
                      label: t('editor.prop.locked', {}, { defaultValue: 'Locked' }),
                      value: selectedLayer.locked
                        ? t('common.yes', {}, { defaultValue: 'yes' })
                        : t('common.no', {}, { defaultValue: 'no' }),
                    },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.cornerRadius('md'),
                        cm.bgColor({ var: '--anim-background' }),
                        cm.borderWidth(),
                        cm.borderColor({ var: '--anim-border' }),
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('between'),
                      )}
                    >
                      <dt
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontFamily('mono'),
                          cm.textColor({ var: '--anim-text-secondary' }),
                        )}
                      >
                        {row.label}
                      </dt>
                      <dd
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontFamily('mono'),
                          row.accent
                            ? cm.textColor({ var: '--anim-primary' })
                            : cm.textColor({ var: '--anim-text' }),
                        )}
                      >
                        {row.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ) : null}
          </aside>
        </div>
      </div>
    </AnimationToolLayout>
  )
}

export default Editor
