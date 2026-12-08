/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { AdjustmentSlider } from '../components/AdjustmentSlider.js'
import { PhotoEditorLayout } from '../components/PhotoEditorLayout.js'
import { PresetTile } from '../components/PresetTile.js'
import { useMediaQuery } from '../components/useMediaQuery.js'
import { type ApiImage, imageToSamplePhoto } from '../lib/image-adapter.js'
import { SAMPLE_PRESETS } from '../lib/sample-photos.js'

const TOOLS = [
  {
    id: 'select',
    icon: 'arrow_selector_tool',
    labelKey: 'editor.tool.select',
    defaultLabel: 'Select',
  },
  { id: 'crop', icon: 'crop', labelKey: 'editor.tool.crop', defaultLabel: 'Crop' },
  {
    id: 'transform',
    icon: 'transform',
    labelKey: 'editor.tool.transform',
    defaultLabel: 'Transform',
  },
  { id: 'mask', icon: 'masks', labelKey: 'editor.tool.mask', defaultLabel: 'Mask' },
  { id: 'retouch', icon: 'auto_fix', labelKey: 'editor.tool.retouch', defaultLabel: 'Retouch' },
  { id: 'text', icon: 'text_fields', labelKey: 'editor.tool.text', defaultLabel: 'Text' },
] as const

type ToolId = (typeof TOOLS)[number]['id']

type AdjustmentKey =
  | 'exposure'
  | 'contrast'
  | 'saturation'
  | 'hue'
  | 'vibrance'
  | 'highlights'
  | 'shadows'
  | 'temperature'
  | 'grain'

const ADJUSTMENT_DEFS: Array<{
  key: AdjustmentKey
  icon: string
  defaultLabel: string
  min: number
  max: number
  unit?: string
}> = [
  { key: 'exposure', icon: 'wb_sunny', defaultLabel: 'Exposure', min: -100, max: 100 },
  { key: 'contrast', icon: 'contrast', defaultLabel: 'Contrast', min: -100, max: 100 },
  { key: 'highlights', icon: 'brightness_5', defaultLabel: 'Highlights', min: -100, max: 100 },
  { key: 'shadows', icon: 'brightness_3', defaultLabel: 'Shadows', min: -100, max: 100 },
  { key: 'saturation', icon: 'palette', defaultLabel: 'Saturation', min: -100, max: 100 },
  { key: 'vibrance', icon: 'auto_awesome', defaultLabel: 'Vibrance', min: -100, max: 100 },
  {
    key: 'temperature',
    icon: 'device_thermostat',
    defaultLabel: 'Temperature',
    min: -100,
    max: 100,
  },
  { key: 'hue', icon: 'colorize', defaultLabel: 'Hue', min: -180, max: 180, unit: '°' },
  { key: 'grain', icon: 'grain', defaultLabel: 'Grain', min: 0, max: 100 },
]

type AdjustmentState = Record<AdjustmentKey, number>

const ZERO_ADJUSTMENTS: AdjustmentState = {
  exposure: 0,
  contrast: 0,
  saturation: 0,
  hue: 0,
  vibrance: 0,
  highlights: 0,
  shadows: 0,
  temperature: 0,
  grain: 0,
}

interface EditHistoryEntry {
  ts: string
  label: string
  adjustments: AdjustmentState
  preset_id: string | null
}

function parseHistory(raw: unknown): EditHistoryEntry[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return []
    const obj = entry as Record<string, unknown>
    const ts = typeof obj.ts === 'string' ? obj.ts : ''
    const label = typeof obj.label === 'string' ? obj.label : 'Edit'
    const presetId = typeof obj.preset_id === 'string' ? obj.preset_id : null
    const adj = obj.adjustments as Record<string, unknown> | undefined
    const adjustments: AdjustmentState = { ...ZERO_ADJUSTMENTS }
    if (adj) {
      for (const k of Object.keys(ZERO_ADJUSTMENTS)) {
        const v = adj[k]
        if (typeof v === 'number') adjustments[k as AdjustmentKey] = v
      }
    }
    return [{ ts, label, adjustments, preset_id: presetId }]
  })
}

export function Editor() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const photoId = searchParams.get('photo')
  // Below 768px the 3-pane workspace (52px rail + canvas + 300px panel)
  // stacks: tools become a horizontal strip above the canvas, the panel
  // goes full-width below it.
  const belowMobile = useMediaQuery('(max-width: 767px)')

  const [image, setImage] = useState<ApiImage | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [tool, setTool] = useState<ToolId>('transform')
  const [tab, setTab] = useState<'adjust' | 'presets' | 'info'>('adjust')
  const [adjustments, setAdjustments, fillAdjustments] = useForm<AdjustmentState>({
    defaultValues: ZERO_ADJUSTMENTS as AdjustmentState,
    resetOptions: { keepDirtyValues: true },
    resetKey: photoId,
  }).asState()
  const [activePresetId, setActivePresetId] = useState<string | null>(null)
  const [history, setHistory] = useState<EditHistoryEntry[]>([])
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!photoId) {
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    http
      .get<ApiImage>(`/images/${photoId}`)
      .then((res) => {
        if (cancelled) return
        setImage(res.data)
        const hist = parseHistory(res.data.edit_history)
        setHistory(hist)
        if (hist.length > 0) {
          fillAdjustments(hist[hist.length - 1].adjustments)
          setActivePresetId(hist[hist.length - 1].preset_id)
        } else {
          fillAdjustments(ZERO_ADJUSTMENTS)
          setActivePresetId(null)
        }
        setLoadError(null)
      })
      .catch((err: Error) => {
        if (cancelled) return
        setLoadError(err.message ?? 'Could not load image.')
      })
      .finally(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, photoId, fillAdjustments])

  const persistEdit = useCallback(
    (label: string, nextAdjustments: AdjustmentState, presetId: string | null) => {
      if (!image) return
      const entry: EditHistoryEntry = {
        ts: new Date().toISOString(),
        label,
        adjustments: nextAdjustments,
        preset_id: presetId,
      }
      const nextHistory = [...history, entry]
      setHistory(nextHistory)
      setSaveStatus('saving')
      http
        .put<ApiImage>(`/images/${image.id}`, { edit_history: nextHistory })
        .then((res) => {
          setImage(res.data)
          setSaveStatus('saved')
          track({
            name: 'edit.applied',
            properties: { image_id: image.id, label, preset_id: presetId },
          })
          if (saveTimer.current) clearTimeout(saveTimer.current)
          saveTimer.current = setTimeout(() => setSaveStatus('idle'), 1500)
        })
        .catch(() => setSaveStatus('error'))
    },
    [history, http, image],
  )

  const setAdjustment = (key: AdjustmentKey, value: number) => {
    setAdjustments((prev) => {
      const next = { ...prev, [key]: value }
      if (saveTimer.current) clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => {
        const labelDef = ADJUSTMENT_DEFS.find((d) => d.key === key)
        persistEdit(
          `${labelDef?.defaultLabel ?? key} ${value > 0 ? '+' : ''}${value}`,
          next,
          activePresetId,
        )
      }, 600)
      return next
    })
  }

  const resetAdjustments = () => {
    setAdjustments(ZERO_ADJUSTMENTS)
    setActivePresetId(null)
    persistEdit('Reset', ZERO_ADJUSTMENTS, null)
  }

  const handleUndo = () => {
    if (history.length === 0) return
    const nextHistory = history.slice(0, -1)
    const head = nextHistory[nextHistory.length - 1]
    setHistory(nextHistory)
    setAdjustments(head?.adjustments ?? ZERO_ADJUSTMENTS)
    setActivePresetId(head?.preset_id ?? null)
    setSaveStatus('saving')
    if (image) {
      http
        .put<ApiImage>(`/images/${image.id}`, { edit_history: nextHistory })
        .then((res) => {
          setImage(res.data)
          setSaveStatus('saved')
          track({ name: 'edit.undone', properties: { image_id: image.id } })
        })
        .catch(() => setSaveStatus('error'))
    }
  }

  const togglePreset = (id: string) => {
    const nextActive = id === activePresetId ? null : id
    setActivePresetId(nextActive)
    const preset = SAMPLE_PRESETS.find((p) => p.id === id)
    if (preset && nextActive) {
      const next: AdjustmentState = {
        ...ZERO_ADJUSTMENTS,
        contrast: preset.adjustments.contrast,
        saturation: preset.adjustments.saturation,
        hue: preset.adjustments.hue,
        grain: preset.adjustments.grain,
        exposure: preset.adjustments.brightness,
      }
      setAdjustments(next)
      persistEdit(`Preset · ${preset.name}`, next, nextActive)
    } else {
      persistEdit('Preset · cleared', adjustments, nextActive)
    }
  }

  const samplePhoto = useMemo(() => (image ? imageToSamplePhoto(image) : null), [image])

  if (!photoId) {
    return (
      <PhotoEditorLayout
        fullBleed
        title={t('nav.editor', {}, { defaultValue: 'Editor' })}
        breadcrumb={t('editor.breadcrumb', {}, { defaultValue: '// editor' })}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.h('full'),
            cm.textAlign('center'),
            cm.sp('px', 6),
          )}
        >
          <div data-mol-id="editor-no-photo">
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 64 }),
                cm.textColor({ var: '--photo-text-muted' }),
              )}
              aria-hidden="true"
            >
              image
            </span>
            <h2
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.textColor({ var: '--photo-text' }),
                cm.sp('mt', 3),
              )}
            >
              {t('editor.empty.title', {}, { defaultValue: 'Choose a frame to edit' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.textColor({ var: '--photo-text-muted' }),
                cm.sp('mt', 2),
                cm.maxW('sm'),
                cm.sp('mx', 'auto'),
              )}
            >
              {t(
                'editor.empty.body',
                {},
                { defaultValue: 'Open the library to pick a frame, or upload a new one.' },
              )}
            </p>
            <button
              type="button"
              onClick={() => navigate('/library')}
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('mx', 'auto'),
                cm.sp('mt', 4),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('md'),
                cm.textSize('sm'),
                cm.gradientDirection('r'),
                cm.gradientFrom({ var: '--photo-accent' }),
                cm.gradientTo({ var: '--photo-danger' }),
                cm.textColor('white'),
                cm.when({ on: 'hover' }).opacity(90),
                cm.transition('opacity'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.fontFamily('mono'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
                photo_library
              </span>
              {t('editor.empty.cta', {}, { defaultValue: 'Open library' })}
            </button>
          </div>
        </div>
      </PhotoEditorLayout>
    )
  }

  if (loading || !samplePhoto) {
    return (
      <PhotoEditorLayout
        fullBleed
        title={t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        breadcrumb={t('editor.breadcrumb', {}, { defaultValue: '// editor' })}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.h('full'),
            cm.textSize('sm'),
            cm.italic,
            cm.textColor({ var: '--photo-text-muted' }),
          )}
          data-mol-id="editor-loading"
        >
          {loadError ?? t('editor.loading', {}, { defaultValue: 'Loading frame…' })}
        </div>
      </PhotoEditorLayout>
    )
  }

  const photo = samplePhoto
  const exportHref = `/export?photo=${photo.id}`

  return (
    <PhotoEditorLayout
      fullBleed
      title={t('editor.title', { name: photo.title }, { defaultValue: '{{name}}' })}
      breadcrumb={t('editor.breadcrumb', {}, { defaultValue: '// editor › adjust' })}
      toolbar={
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
          <span
            data-mol-id="editor-save-status"
            data-status={saveStatus}
            className={cm.cn(
              cm.sp('mr', 2),
              cm.textSize({ px: 10 }),
              cm.fontFamily('mono'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              saveStatus === 'error'
                ? cm.textColor({ var: '--mol-color-error' })
                : saveStatus === 'saved'
                  ? cm.textColor({ var: '--mol-color-success' })
                  : cm.textColor({ var: '--photo-text-muted' }),
            )}
          >
            {saveStatus === 'saving'
              ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
              : saveStatus === 'saved'
                ? t('common.saved', {}, { defaultValue: 'Saved' })
                : saveStatus === 'error'
                  ? t('editor.save.error', {}, { defaultValue: 'Save failed' })
                  : history.length > 0
                    ? t(
                        'editor.save.history',
                        { n: history.length },
                        { defaultValue: '{{n}} edits' },
                      )
                    : t('editor.save.idle', {}, { defaultValue: 'No edits yet' })}
          </span>
          <button
            type="button"
            data-mol-id="editor-undo"
            onClick={handleUndo}
            disabled={history.length === 0}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.cornerRadius('md'),
              cm.textSize({ px: 11 }),
              cm.fontFamily('mono'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor({ var: '--photo-text-muted' }),
              cm.borderWidth(),
              cm.borderColor({ var: '--photo-border' }),
              cm.when({ on: 'hover' }).textColor({ var: '--photo-panel-text-highlight' }),
              cm.when({ on: 'hover' }).borderColor({ var: '--photo-accent' }, undefined, 40),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(50),
              cm.when({ on: 'disabled' }).cursor('not-allowed'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 14 }),
                cm.verticalAlign('middle'),
              )}
              aria-hidden="true"
            >
              undo
            </span>
            <span className={cm.cn(cm.sp('ml', 1))}>
              {t('editor.undo', {}, { defaultValue: 'Undo' })}
            </span>
          </button>
          <Link
            to={exportHref}
            data-mol-id="editor-export"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('xs'),
              cm.cornerRadius('md'),
              cm.gradientDirection('r'),
              cm.gradientFrom({ var: '--photo-accent' }),
              cm.gradientTo({ var: '--photo-danger' }),
              cm.textColor('white'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontFamily('mono'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
              ios_share
            </span>
            <span>{t('common.export', {}, { defaultValue: 'Export' })}</span>
          </Link>
        </div>
      }
    >
      <div
        className={cm.cn(
          cm.flex({ direction: belowMobile ? 'col' : 'row' }),
          belowMobile ? '' : cm.h('full'),
        )}
      >
        {/* Tool rail — vertical on desktop, horizontal strip on mobile */}
        <aside
          className={cm.cn(
            belowMobile
              ? cm.cn(
                  cm.w('full'),
                  cm.flexShrink(0),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor({ var: '--photo-border' }),
                  cm.bgColor({ var: '--photo-surface' }),
                  cm.display('flex'),
                  cm.flexDirection('row'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.sp('py', 1.5),
                  cm.sp('px', 2),
                  cm.gap(1),
                  cm.overflow('auto', 'x'),
                )
              : cm.cn(
                  cm.w({ px: 52 }),
                  cm.flexShrink(0),
                  cm.borderWidth(undefined, 'right'),
                  cm.borderColor({ var: '--photo-border' }),
                  cm.bgColor({ var: '--photo-surface' }),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.alignItems('center'),
                  cm.sp('py', 3),
                  cm.gap(1),
                ),
          )}
        >
          {TOOLS.map((toolItem) => {
            const active = tool === toolItem.id
            return (
              <button
                key={toolItem.id}
                type="button"
                onClick={() => setTool(toolItem.id)}
                aria-label={t(toolItem.labelKey, {}, { defaultValue: toolItem.defaultLabel })}
                aria-pressed={active}
                data-mol-id={`editor-tool-${toolItem.id}`}
                className={cm.cn(
                  cm.w(10),
                  cm.h(10),
                  cm.flexShrink(0),
                  cm.cornerRadius('md'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.transition('colors'),
                  active
                    ? cm.cn(
                        cm.bgColor({ var: '--photo-accent' }, 25),
                        cm.textColor({ var: '--photo-panel-text-highlight' }),
                        cm.borderWidth(2, 'left'),
                        cm.borderColor({ var: '--photo-accent' }),
                      )
                    : cm.cn(
                        cm.textColor({ var: '--photo-text-muted' }),
                        cm.when({ on: 'hover' }).textColor({ var: '--photo-text' }),
                        cm.when({ on: 'hover' }).bgColor({ var: '--photo-accent' }, 15),
                      ),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                  aria-hidden="true"
                >
                  {toolItem.icon}
                </span>
              </button>
            )
          })}
        </aside>

        {/* Canvas */}
        <main
          className={cm.cn(
            cm.position('relative'),
            cm.bgColor({ var: '--photo-canvas-bg' }),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.overflow('hidden'),
            belowMobile
              ? cm.cn(cm.h({ vh: 44 }), cm.flexShrink(0))
              : cm.cn(cm.flexFactor(1), cm.minW(0)),
          )}
        >
          <div
            aria-hidden="true"
            className={cm.cn(cm.position('absolute'), cm.inset(0), cm.opacity(90))}
            style={{
              backgroundImage:
                'linear-gradient(45deg, var(--photo-canvas-checker) 25%, transparent 25%), linear-gradient(-45deg, var(--photo-canvas-checker) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--photo-canvas-checker) 75%), linear-gradient(-45deg, transparent 75%, var(--photo-canvas-checker) 75%)',
              backgroundSize: '24px 24px',
              backgroundPosition: '0 0, 0 12px, 12px -12px, 12px 0',
            }}
          />

          <div
            className={cm.cn(
              cm.position('relative'),
              cm.w({ percent: 78 }),
              cm.aspectRatio([3, 2]),
              cm.maxH({ percent: 82 }),
              cm.cornerRadius('md'),
              cm.overflow('hidden'),
              cm.shadow('2xl'),
              cm.shadowColor('black', 60),
            )}
            data-mol-id="editor-canvas"
          >
            {image?.current_url || image?.original_url ? (
              <img
                src={image.current_url || image.original_url}
                alt={image.name}
                style={{
                  filter: `brightness(${1 + adjustments.exposure / 100}) contrast(${1 + adjustments.contrast / 100}) saturate(${1 + adjustments.saturation / 100}) hue-rotate(${adjustments.hue}deg)`,
                  transition: 'filter 120ms ease-out',
                }}
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.w('full'),
                  cm.h('full'),
                  cm.objectFit('cover'),
                )}
              />
            ) : (
              <div
                className={cm.cn(cm.position('absolute'), cm.inset(0))}
                style={{
                  background:
                    'linear-gradient(135deg, #312e81 0%, #4c1d95 30%, #831843 65%, #ec4899 100%)',
                }}
                aria-hidden="true"
              />
            )}

            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(12, 'x'),
                cm.inset(10, 'y'),
                cm.borderWidth(),
                cm.borderColor('surface', undefined, 40),
                cm.pointerEvents('none'),
              )}
              aria-hidden="true"
            >
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('left', '1/3'),
                  cm.offset('top', 0),
                  cm.offset('bottom', 0),
                  cm.w('px'),
                  cm.bgColor('surface', 30),
                )}
              />
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('left', '2/3'),
                  cm.offset('top', 0),
                  cm.offset('bottom', 0),
                  cm.w('px'),
                  cm.bgColor('surface', 30),
                )}
              />
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', '1/3'),
                  cm.offset('left', 0),
                  cm.offset('right', 0),
                  cm.h('px'),
                  cm.bgColor('surface', 30),
                )}
              />
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('top', '2/3'),
                  cm.offset('left', 0),
                  cm.offset('right', 0),
                  cm.h('px'),
                  cm.bgColor('surface', 30),
                )}
              />
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('left', { px: -5 }),
                  cm.offset('top', { px: -5 }),
                  cm.w(2.5),
                  cm.h(2.5),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('foreground', undefined, 30),
                )}
              />
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('right', { px: -5 }),
                  cm.offset('top', { px: -5 }),
                  cm.w(2.5),
                  cm.h(2.5),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('foreground', undefined, 30),
                )}
              />
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('left', { px: -5 }),
                  cm.offset('bottom', { px: -5 }),
                  cm.w(2.5),
                  cm.h(2.5),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('foreground', undefined, 30),
                )}
              />
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('right', { px: -5 }),
                  cm.offset('bottom', { px: -5 }),
                  cm.w(2.5),
                  cm.h(2.5),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('foreground', undefined, 30),
                )}
              />
            </div>

            <span
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', 3),
                cm.offset('left', 3),
                cm.sp('px', 2),
                cm.sp('py', 0.5),
                cm.textSize({ px: 10 }),
                cm.fontFamily('mono'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.cornerRadius('default'),
                cm.bgColor('foreground', 60),
                cm.backdropBlur(),
                cm.textColor('white'),
              )}
            >
              {photo.dimensions.width}×{photo.dimensions.height}
            </span>
            <span
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', 3),
                cm.offset('right', 3),
                cm.sp('px', 2),
                cm.sp('py', 0.5),
                cm.textSize({ px: 10 }),
                cm.fontFamily('mono'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.cornerRadius('default'),
                cm.bgColor('foreground', 60),
                cm.backdropBlur(),
                cm.textColor('white'),
              )}
            >
              100%
            </span>
          </div>

          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0, 'x'),
              cm.offset('bottom', 0),
              cm.h(12),
              cm.bgColor({ var: '--photo-surface' }),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor({ var: '--photo-border' }),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.sp('px', 4),
              cm.gap(4),
              cm.textSize({ px: 11 }),
              cm.fontFamily('mono'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor({ var: '--photo-text-muted' }),
            )}
          >
            <span className={cm.cn(cm.display('flex'), cm.alignItems('center'), cm.gap(1.5))}>
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
                image
              </span>
              {photo.title}
            </span>
            <span aria-hidden="true">·</span>
            <span className={cm.cn(cm.textColor({ var: '--photo-panel-text-cyan' }))}>RGB</span>
            <span
              className={cm.cn(
                cm.sp('ml', 'auto'),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.gap(3),
              )}
            >
              <span className={cm.cn(cm.textColor({ var: '--photo-panel-text-highlight' }))}>
                {photo.dimensions.width}×{photo.dimensions.height}
              </span>
              <span>{(photo.size_bytes / 1_000_000).toFixed(1)}MB</span>
            </span>
          </div>
        </main>

        {/* Right side panel — docked on desktop, full-width below the canvas on mobile */}
        <aside
          className={cm.cn(
            cm.flexShrink(0),
            cm.bgColor({ var: '--photo-surface-elevated' }),
            cm.display('flex'),
            cm.flexDirection('col'),
            belowMobile
              ? cm.cn(
                  cm.w('full'),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor({ var: '--photo-border' }),
                )
              : cm.cn(
                  cm.w({ px: 300 }),
                  cm.borderWidth(undefined, 'left'),
                  cm.borderColor({ var: '--photo-border' }),
                ),
          )}
        >
          <div
            className={cm.cn(
              cm.display('flex'),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor({ var: '--photo-border' }),
              cm.bgColor({ var: '--photo-surface' }),
            )}
          >
            {(['adjust', 'presets', 'info'] as const).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                data-mol-id={`editor-tab-${id}`}
                className={cm.cn(
                  cm.flexFactor(1),
                  cm.sp('px', 3),
                  cm.sp('py', 3),
                  cm.textSize({ px: 10 }),
                  cm.fontFamily('mono'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.transition('colors'),
                  cm.borderWidth(2, 'bottom'),
                  tab === id
                    ? cm.cn(
                        cm.borderColor({ var: '--photo-accent' }),
                        cm.textColor({ var: '--photo-panel-text-highlight' }),
                        cm.bgColor({ var: '--photo-accent' }, 10),
                      )
                    : cm.cn(
                        cm.borderColor('transparent'),
                        cm.textColor({ var: '--photo-text-muted' }),
                        cm.when({ on: 'hover' }).textColor({ var: '--photo-text' }),
                      ),
                )}
              >
                {t(
                  `editor.tab.${id}`,
                  {},
                  { defaultValue: id.charAt(0).toUpperCase() + id.slice(1) },
                )}
              </button>
            ))}
          </div>

          {tab === 'adjust' && (
            <div
              className={cm.cn(
                cm.flexFactor(1),
                cm.overflow('auto', 'y'),
                cm.sp('px', 2),
                cm.sp('py', 3),
              )}
            >
              <div
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.sp('py', 2),
                  cm.sp('mb', 2),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('between'),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor({ var: '--photo-border' }),
                )}
              >
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontFamily('mono'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor({ var: '--photo-text-muted' }),
                  )}
                >
                  {t('editor.section.tonality', {}, { defaultValue: 'Tonality' })}
                </span>
                <button
                  type="button"
                  onClick={resetAdjustments}
                  data-mol-id="editor-reset"
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontFamily('mono'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor({ var: '--photo-text-muted' }),
                    cm.when({ on: 'hover' }).textColor({ var: '--photo-danger' }),
                    cm.transition('colors'),
                  )}
                >
                  {t('editor.reset', {}, { defaultValue: 'Reset' })}
                </button>
              </div>
              {ADJUSTMENT_DEFS.map((def) => (
                <AdjustmentSlider
                  key={def.key}
                  labelKey={def.key}
                  defaultLabel={def.defaultLabel}
                  icon={def.icon}
                  value={adjustments[def.key]}
                  min={def.min}
                  max={def.max}
                  unit={def.unit}
                  active={adjustments[def.key] !== 0}
                  onChange={(v) => setAdjustment(def.key, v)}
                />
              ))}
            </div>
          )}

          {tab === 'presets' && (
            <div
              className={cm.cn(
                cm.flexFactor(1),
                cm.overflow('auto', 'y'),
                cm.sp('p', 3),
                cm.display('grid'),
                cm.gridColumns(2),
                cm.gap(3),
              )}
            >
              {SAMPLE_PRESETS.slice(0, 6).map((preset) => (
                <PresetTile
                  key={preset.id}
                  preset={preset}
                  active={activePresetId === preset.id}
                  onApply={togglePreset}
                />
              ))}
            </div>
          )}

          {tab === 'info' && (
            <div
              className={cm.cn(
                cm.flexFactor(1),
                cm.overflow('auto', 'y'),
                cm.sp('px', 4),
                cm.sp('py', 4),
                cm.textSize({ px: 12 }),
                cm.textColor({ var: '--photo-text' }),
              )}
            >
              <p
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.fontFamily('mono'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--photo-text-muted' }),
                  cm.sp('mb', 2),
                )}
              >
                {t('editor.info.eyebrow', {}, { defaultValue: 'Frame metadata' })}
              </p>
              <h3
                className={cm.cn(
                  cm.textSize('base'),
                  cm.fontWeight('bold'),
                  cm.letterSpacing('tight'),
                  cm.textColor({ var: '--photo-text' }),
                )}
              >
                {photo.title}
              </h3>
              <dl
                className={cm.cn(
                  cm.divider('y'),
                  cm.dividerColor({ var: '--photo-border' }),
                  cm.sp('mt', 4),
                )}
              >
                <ExifRow
                  label={t('editor.info.dimensions', {}, { defaultValue: 'Dimensions' })}
                  value={`${photo.dimensions.width}×${photo.dimensions.height}`}
                />
                <ExifRow
                  label={t('editor.info.albumId', {}, { defaultValue: 'Album' })}
                  value={image?.album_id ?? '—'}
                />
                <ExifRow
                  label={t('editor.info.public', {}, { defaultValue: 'Public' })}
                  value={
                    image?.is_public
                      ? t('editor.info.publicYes', {}, { defaultValue: 'Yes' })
                      : t('editor.info.publicNo', {}, { defaultValue: 'No' })
                  }
                />
                <ExifRow
                  label={t('editor.info.createdAt', {}, { defaultValue: 'Added' })}
                  value={photo.uploaded_at.slice(0, 10)}
                />
                <ExifRow
                  label={t('editor.info.editedAt', {}, { defaultValue: 'Last edit' })}
                  value={photo.edited_at?.slice(0, 16) ?? '—'}
                />
              </dl>
            </div>
          )}

          <div
            className={cm.cn(
              cm.borderWidth(undefined, 'top'),
              cm.borderColor({ var: '--photo-border' }),
              cm.bgColor({ var: '--photo-surface' }),
              cm.sp('px', 3),
              cm.sp('py', 3),
              cm.maxH({ px: 200 }),
              cm.overflow('auto', 'y'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontFamily('mono'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--photo-text-muted' }),
                cm.sp('mb', 2),
              )}
            >
              {t('nav.history', {}, { defaultValue: 'History' })}
            </p>
            {history.length === 0 ? (
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.italic,
                  cm.textColor({ var: '--photo-text-muted' }),
                )}
              >
                {t('editor.history.empty', {}, { defaultValue: 'No edits yet — drag any slider.' })}
              </p>
            ) : (
              <ul
                className={cm.cn(cm.spaceBetween(1, 'vertical'))}
                data-mol-id="editor-history-list"
              >
                {history
                  .slice(-10)
                  .reverse()
                  .map((entry, i) => (
                    <li
                      key={`${entry.ts}-${i}`}
                      className={cm.cn(
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(2),
                        cm.sp('px', 2),
                        cm.sp('py', 1),
                        cm.cornerRadius('default'),
                        i === 0
                          ? cm.cn(
                              cm.bgColor({ var: '--photo-accent' }, 15),
                              cm.textColor({ var: '--photo-panel-text-highlight' }),
                            )
                          : cm.textColor({ var: '--photo-text' }),
                      )}
                      data-mol-id={`editor-history-entry-${i}`}
                    >
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize({ px: 14 }),
                          cm.textColor({ var: '--photo-text-muted' }),
                        )}
                        aria-hidden="true"
                      >
                        tune
                      </span>
                      <span className={cm.cn(cm.textSize({ px: 12 }), cm.textTruncate)}>
                        {entry.label}
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </PhotoEditorLayout>
  )
}

interface ExifRowProps {
  label: string
  value: string
}

function ExifRow({ label, value }: ExifRowProps) {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.display('flex'),
        cm.alignItems('center'),
        cm.justifyContent('between'),
        cm.gap(3),
        cm.sp('py', 2),
      )}
    >
      <dt
        className={cm.cn(
          cm.textSize({ px: 10 }),
          cm.fontFamily('mono'),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor({ var: '--photo-text-muted' }),
        )}
      >
        {label}
      </dt>
      <dd
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontFamily('mono'),
          cm.tabularNumbers,
          cm.textColor({ var: '--photo-text' }),
          cm.textAlign('right'),
          cm.textTruncate,
        )}
      >
        {value}
      </dd>
    </div>
  )
}

export default Editor
