import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Switch } from '@molecule/app-ui-react'

import { PhotoEditorLayout } from '../components/PhotoEditorLayout.js'
import { type ApiImage, imageToSamplePhoto } from '../lib/image-adapter.js'

const FORMATS = [
  { id: 'jpg', ext: 'JPG', description: 'Universal — fastest delivery' },
  { id: 'png', ext: 'PNG', description: 'Lossless · 24-bit alpha' },
  { id: 'webp', ext: 'WebP', description: 'Modern web · 25% smaller' },
  { id: 'avif', ext: 'AVIF', description: 'Next-gen · best compression' },
] as const

const SIZE_PRESETS = [
  { id: 'instagram', label: 'Instagram', dimensions: { width: 1080, height: 1080 } },
  { id: 'web-2k', label: 'Web 2K', dimensions: { width: 2048, height: 1366 } },
  { id: 'print-a3', label: 'Print A3', dimensions: { width: 4961, height: 3508 } },
  { id: 'original', label: 'Original', dimensions: { width: 0, height: 0 } },
] as const

type FormatId = (typeof FORMATS)[number]['id']
type SizePresetId = (typeof SIZE_PRESETS)[number]['id']

interface ExportRow {
  id: string
  user_id: string
  image_id: string
  format: string
  quality: number
  width: number
  height: number
  status: string
  output_url: string | null
  created_at: string
}

export function Export() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [searchParams] = useSearchParams()
  const photoId = searchParams.get('photo')

  const [images, setImages] = useState<ApiImage[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [recentExports, setRecentExports] = useState<ExportRow[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [lastExport, setLastExport] = useState<ExportRow | null>(null)

  const [format, setFormat] = useState<FormatId>('jpg')
  const [quality, setQuality] = useState(92)
  const [sizePreset, setSizePreset] = useState<SizePresetId>('original')
  const [stripExif, setStripExif] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([http.get<ApiImage[]>('/images'), http.get<ExportRow[]>('/exports')])
      .then(([imgRes, expRes]) => {
        if (cancelled) return
        setImages(Array.isArray(imgRes.data) ? imgRes.data : [])
        setRecentExports(Array.isArray(expRes.data) ? expRes.data : [])
        setLoadError(null)
      })
      .catch((err: Error) => {
        if (cancelled) return
        setLoadError(err.message ?? 'Could not load images.')
      })
      .finally(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const selectedImage = useMemo(() => {
    if (!images.length) return null
    if (photoId) return images.find((i) => i.id === photoId) ?? images[0]
    return images[0]
  }, [images, photoId])

  const photo = selectedImage ? imageToSamplePhoto(selectedImage) : null

  const selectedDimensions = useMemo(() => {
    const preset = SIZE_PRESETS.find((s) => s.id === sizePreset)!
    if (preset.id === 'original') return photo?.dimensions ?? { width: 0, height: 0 }
    return preset.dimensions
  }, [sizePreset, photo])

  const estimateBytes = useMemo(() => {
    const pixels = selectedDimensions.width * selectedDimensions.height
    const bytesPerPixel =
      format === 'png' ? 4 : format === 'avif' ? 0.6 : format === 'webp' ? 0.9 : 1.5
    const qFactor = format === 'png' ? 1 : 0.4 + (quality / 100) * 0.6
    return Math.round(pixels * bytesPerPixel * qFactor)
  }, [selectedDimensions, format, quality])

  const fillPct = quality
  const trackBg = `linear-gradient(90deg, var(--photo-accent) 0%, var(--photo-danger) ${fillPct}%, var(--photo-slider-track) ${fillPct}%, var(--photo-slider-track) 100%)`

  const handleExport = async () => {
    if (!selectedImage) return
    setSubmitting(true)
    setSubmitError(null)
    try {
      const res = await http.post<ExportRow>('/exports', {
        image_id: selectedImage.id,
        format,
        quality,
        width: selectedDimensions.width || undefined,
        height: selectedDimensions.height || undefined,
        strip_exif: stripExif,
      })
      const row = res.data
      setLastExport(row)
      setRecentExports((prev) => [row, ...prev])
      track({
        name: 'export.saved',
        properties: {
          export_id: row.id,
          image_id: row.image_id,
          format: row.format,
          quality: row.quality,
          status: row.status,
        },
      })
      if (row.output_url) {
        const a = document.createElement('a')
        a.href = row.output_url
        a.download = `${selectedImage.name.replace(/\s+/g, '-').toLowerCase()}.${format}`
        a.target = '_blank'
        a.rel = 'noopener'
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
      }
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Export failed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <PhotoEditorLayout
      title={t('common.export', {}, { defaultValue: 'Export' })}
      breadcrumb={t('export.breadcrumb', {}, { defaultValue: '// editor › export' })}
    >
      {loadError && (
        <div
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.sp('p', 4),
            cm.sp('mb', 6),
            cm.textSize('sm'),
          )}
          style={{
            borderColor: 'var(--color-error-container)',
            backgroundColor: 'color-mix(in srgb, var(--mol-color-error) 15%, transparent)',
            color: 'var(--mol-color-error)',
          }}
          data-mol-id="export-load-error"
        >
          {loadError}
        </div>
      )}

      {!loading && !selectedImage ? (
        <div
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.sp('p', 8),
            cm.textAlign('center'),
          )}
          style={{
            backgroundColor: 'var(--photo-panel-bg)',
            borderColor: 'var(--photo-panel-border)',
          }}
          data-mol-id="export-empty"
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 48 }))}
            style={{ color: 'var(--photo-panel-text-muted)' }}
            aria-hidden="true"
          >
            image_not_supported
          </span>
          <h2
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.sp('mt', 3),
            )}
            style={{ color: 'var(--photo-panel-text)' }}
          >
            {t('export.empty.title', {}, { defaultValue: 'Nothing to export yet' })}
          </h2>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2))}
            style={{ color: 'var(--photo-panel-text-muted)' }}
          >
            {t(
              'export.empty.body',
              {},
              { defaultValue: 'Add a frame to your library first, then come back to export it.' },
            )}
          </p>
          <Link
            to="/library"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('mx', 'auto'),
              cm.sp('mt', 4),
              cm.display('inline-flex'),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.cornerRadius('md'),
              cm.textSize('sm'),
              cm.textColor('white'),
              cm.when({ on: 'hover' }).opacity(90),
              cm.transition('opacity'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.fontFamily('mono'),
            )}
            style={{
              background: 'linear-gradient(to right, var(--photo-accent), var(--photo-danger))',
            }}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} aria-hidden="true">
              photo_library
            </span>
            {t('export.empty.cta', {}, { defaultValue: 'Open library' })}
          </Link>
        </div>
      ) : (
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'xl' }).gridColumns(12),
            cm.gap(6),
          )}
        >
          <section className={cm.cn(cm.when({ from: 'xl' }).columnSpan(7))}>
            <div
              className={cm.cn(cm.cornerRadius('2xl'), cm.overflow('hidden'), cm.borderWidth())}
              style={{
                backgroundColor: 'var(--photo-panel-bg)',
                borderColor: 'var(--photo-panel-border)',
              }}
            >
              <div
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 3),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('between'),
                )}
                style={{ borderColor: 'var(--photo-panel-border)' }}
              >
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontFamily('mono'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                  style={{ color: 'var(--photo-panel-text-accent)' }}
                >
                  {t('export.preview.eyebrow', {}, { defaultValue: '// preview' })}
                </p>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontFamily('mono'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                  style={{ color: 'var(--photo-panel-text-muted)' }}
                >
                  {selectedDimensions.width}×{selectedDimensions.height}
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.position('relative'),
                  cm.aspectRatio([3, 2]),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                )}
                style={{ backgroundColor: 'var(--photo-canvas-bg)' }}
              >
                <div
                  aria-hidden="true"
                  className={cm.cn(cm.position('absolute'), cm.inset(0), cm.opacity(90))}
                  style={{
                    backgroundImage:
                      'linear-gradient(45deg, var(--photo-slider-track) 25%, transparent 25%), linear-gradient(-45deg, var(--photo-slider-track) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, var(--photo-slider-track) 75%), linear-gradient(-45deg, transparent 75%, var(--photo-slider-track) 75%)',
                    backgroundSize: '24px 24px',
                    backgroundPosition: '0 0, 0 12px, 12px -12px, 12px 0',
                  }}
                />
                <div
                  className={cm.cn(
                    cm.position('relative'),
                    cm.maxW({ percent: 80 }),
                    cm.maxH({ percent: 82 }),
                    cm.aspectRatio([3, 2]),
                    cm.cornerRadius('md'),
                    cm.overflow('hidden'),
                    cm.shadow('2xl'),
                    cm.shadowColor('black', 60),
                  )}
                >
                  {selectedImage?.current_url || selectedImage?.original_url ? (
                    <img
                      src={selectedImage.current_url || selectedImage.original_url}
                      alt={selectedImage.name}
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
                          'linear-gradient(135deg, var(--color-secondary-container) 0%, var(--photo-accent) 30%, var(--color-error-container) 65%, var(--photo-danger) 100%)',
                      }}
                      aria-hidden="true"
                    />
                  )}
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
                    {photo?.title}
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
                    {format.toUpperCase()} · Q{quality}
                  </span>
                </div>
              </div>
              <div
                className={cm.cn(
                  cm.sp('px', 5),
                  cm.sp('py', 4),
                  cm.borderWidth(undefined, 'top'),
                  cm.display('grid'),
                  cm.gridColumns(3),
                  cm.gap(4),
                  cm.textSize({ px: 11 }),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                )}
                style={{ borderColor: 'var(--photo-panel-border)' }}
              >
                <div>
                  <p style={{ color: 'var(--photo-panel-text-muted)' }}>
                    {t('form.format', {}, { defaultValue: 'Format' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.letterSpacing('tight'),
                      cm.fontWeight('bold'),
                      cm.sp('mt', 0.5),
                      cm.textTransform('normal'),
                    )}
                    style={{ color: 'var(--photo-panel-text)' }}
                  >
                    {FORMATS.find((f) => f.id === format)!.ext}
                  </p>
                </div>
                <div>
                  <p style={{ color: 'var(--photo-panel-text-muted)' }}>
                    {t('export.summary.size', {}, { defaultValue: 'Output size' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.tabularNumbers,
                      cm.letterSpacing('tight'),
                      cm.fontWeight('bold'),
                      cm.sp('mt', 0.5),
                      cm.textTransform('normal'),
                    )}
                    style={{ color: 'var(--photo-panel-text-highlight)' }}
                  >
                    {selectedDimensions.width}×{selectedDimensions.height}
                  </p>
                </div>
                <div>
                  <p style={{ color: 'var(--photo-panel-text-muted)' }}>
                    {t('export.summary.estimate', {}, { defaultValue: 'Estimated' })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.tabularNumbers,
                      cm.letterSpacing('tight'),
                      cm.fontWeight('bold'),
                      cm.sp('mt', 0.5),
                      cm.textTransform('normal'),
                    )}
                    style={{ color: 'var(--photo-panel-text-cyan)' }}
                  >
                    ≈ {(estimateBytes / 1_000_000).toFixed(1)}MB
                  </p>
                </div>
              </div>
            </div>

            {recentExports.length > 0 && (
              <div
                className={cm.cn(
                  cm.cornerRadius('2xl'),
                  cm.sp('p', 5),
                  cm.sp('mt', 6),
                  cm.borderWidth(),
                )}
                style={{
                  backgroundColor: 'var(--photo-panel-bg)',
                  borderColor: 'var(--photo-panel-border)',
                }}
                data-mol-id="export-recent"
              >
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontFamily('mono'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                  style={{ color: 'var(--photo-panel-text-accent)' }}
                >
                  {t('export.recent.eyebrow', {}, { defaultValue: '// recent exports' })}
                </p>
                <ul
                  className={cm.cn(cm.divider('y'), cm.sp('mt', 3))}
                  style={{ borderColor: 'var(--photo-panel-border)' }}
                >
                  {recentExports.map((row) => (
                    <li
                      key={row.id}
                      className={cm.cn(
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('between'),
                        cm.sp('py', 2),
                        cm.textSize('xs'),
                      )}
                      data-mol-id={`export-recent-${row.id}`}
                      data-status={row.status}
                    >
                      <div>
                        <p
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                          )}
                          style={{ color: 'var(--photo-panel-text)' }}
                        >
                          {row.format} · Q{row.quality} · {row.width}×{row.height}
                        </p>
                        <p
                          className={cm.cn(cm.textSize({ px: 10 }), cm.sp('mt', 0.5))}
                          style={{ color: 'var(--photo-panel-text-muted)' }}
                        >
                          {new Date(row.created_at).toLocaleString()}
                        </p>
                      </div>
                      {row.output_url ? (
                        <a
                          href={row.output_url}
                          target="_blank"
                          rel="noopener"
                          className={cm.cn(
                            cm.when({ on: 'hover' }).textDecoration('underline'),
                            cm.fontWeight('bold'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                          )}
                          style={{ color: 'var(--photo-panel-text-accent)' }}
                          download
                        >
                          {t('common.download', {}, { defaultValue: 'Download' })}
                        </a>
                      ) : (
                        <span
                          className={cm.cn(
                            cm.fontFamily('mono'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.textSize({ px: 10 }),
                          )}
                          style={{ color: 'var(--photo-panel-text-muted)' }}
                        >
                          {row.status}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className={cm.cn(cm.when({ from: 'xl' }).columnSpan(5))}>
            <div
              className={cm.cn(
                cm.cornerRadius('2xl'),
                cm.sp('p', 5),
                cm.spaceBetween(6, 'vertical'),
                cm.borderWidth(),
              )}
              style={{
                backgroundColor: 'var(--photo-panel-bg)',
                borderColor: 'var(--photo-panel-border)',
              }}
            >
              <div>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontFamily('mono'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                  )}
                  style={{ color: 'var(--photo-panel-text-accent)' }}
                >
                  {t('export.format.eyebrow', {}, { defaultValue: '// format' })}
                </p>
                <h3
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                    cm.sp('mt', 1),
                  )}
                  style={{ color: 'var(--photo-panel-text)' }}
                >
                  {t('export.format.title', {}, { defaultValue: 'Container & codec' })}
                </h3>
                <div
                  className={cm.cn(
                    cm.display('grid'),
                    cm.gridColumns(2),
                    cm.gap(2),
                    cm.sp('mt', 3),
                  )}
                >
                  {FORMATS.map((f) => {
                    const active = format === f.id
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFormat(f.id)}
                        data-mol-id={`export-format-${f.id}`}
                        data-active={active ? 'true' : 'false'}
                        className={cm.cn(
                          cm.cornerRadius('lg'),
                          cm.borderWidth(),
                          cm.sp('px', 3),
                          cm.sp('py', 3),
                          cm.textAlign('left'),
                          cm.transition('colors'),
                        )}
                        style={{
                          borderColor: active ? 'var(--photo-accent)' : 'var(--photo-panel-border)',
                          backgroundColor: active
                            ? 'color-mix(in srgb, var(--photo-accent) 15%, transparent)'
                            : undefined,
                        }}
                      >
                        <p
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('bold'),
                            cm.letterSpacing('tight'),
                          )}
                          style={{
                            color: active
                              ? 'var(--photo-panel-text-highlight)'
                              : 'var(--photo-panel-text)',
                          }}
                        >
                          {f.ext}
                        </p>
                        <p
                          className={cm.cn(cm.textSize({ px: 11 }), cm.sp('mt', 0.5))}
                          style={{ color: 'var(--photo-panel-text-muted)' }}
                        >
                          {t(`export.format.desc.${f.id}`, {}, { defaultValue: f.description })}
                        </p>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('between'),
                    cm.sp('mb', 2),
                  )}
                >
                  <p
                    className={cm.cn(
                      cm.textSize({ px: 10 }),
                      cm.fontFamily('mono'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={{ color: 'var(--photo-panel-text-muted)' }}
                  >
                    {t('export.quality.label', {}, { defaultValue: 'Quality' })}
                  </p>
                  <span
                    className={cm.cn(cm.textSize('xs'), cm.fontFamily('mono'), cm.tabularNumbers)}
                    style={{ color: 'var(--photo-panel-text-highlight)' }}
                  >
                    {quality}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={100}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  aria-label={t('export.quality.label', {}, { defaultValue: 'Quality' })}
                  data-mol-id="export-quality"
                  className={cm.cn(
                    'lustra-slider',
                    cm.w('full'),
                    cm.h({ px: 14 }),
                    cm.appearance,
                    cm.bgColor('transparent'),
                    cm.cursor('pointer'),
                    cm.when({ on: 'focus' }).outline('none'),
                  )}
                  style={{
                    backgroundImage: trackBg,
                    backgroundRepeat: 'no-repeat',
                    backgroundSize: '100% 4px',
                    backgroundPosition: 'center',
                  }}
                />
              </div>

              <div>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontFamily('mono'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.sp('mb', 2),
                  )}
                  style={{ color: 'var(--photo-panel-text-muted)' }}
                >
                  {t('export.size.label', {}, { defaultValue: 'Output size' })}
                </p>
                <div className={cm.cn(cm.display('grid'), cm.gridColumns(2), cm.gap(2))}>
                  {SIZE_PRESETS.map((s) => {
                    const active = sizePreset === s.id
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSizePreset(s.id)}
                        data-mol-id={`export-size-${s.id}`}
                        data-active={active ? 'true' : 'false'}
                        className={cm.cn(
                          cm.cornerRadius('md'),
                          cm.borderWidth(),
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.textSize({ px: 11 }),
                          cm.fontFamily('mono'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.transition('colors'),
                        )}
                        style={{
                          borderColor: active ? 'var(--photo-accent)' : 'var(--photo-panel-border)',
                          color: active
                            ? 'var(--photo-panel-text-highlight)'
                            : 'var(--photo-panel-text-muted)',
                          backgroundColor: active
                            ? 'color-mix(in srgb, var(--photo-accent) 15%, transparent)'
                            : undefined,
                        }}
                      >
                        {t(`export.size.preset.${s.id}`, {}, { defaultValue: s.label })}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                  cm.cursor('pointer'),
                )}
              >
                <span>
                  <span
                    className={cm.cn(
                      cm.display('block'),
                      cm.textSize({ px: 11 }),
                      cm.fontFamily('mono'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={{ color: 'var(--photo-panel-text-muted)' }}
                  >
                    {t('export.exif.label', {}, { defaultValue: 'Strip EXIF metadata' })}
                  </span>
                  <span
                    className={cm.cn(
                      cm.display('block'),
                      cm.textSize({ px: 11 }),
                      cm.sp('mt', 0.5),
                    )}
                    style={{ color: 'var(--photo-panel-text-muted)' }}
                  >
                    {t(
                      'export.exif.help',
                      {},
                      { defaultValue: 'Remove camera, GPS, and timestamp before sharing.' },
                    )}
                  </span>
                </span>
                <Switch
                  checked={stripExif}
                  onChange={(e) => setStripExif((e.target as HTMLInputElement).checked)}
                  size="sm"
                  aria-label={t('export.exif.label', {}, { defaultValue: 'Strip EXIF metadata' })}
                  data-mol-id="export-strip-exif"
                />
              </div>

              {submitError && (
                <p
                  className={cm.cn(cm.textSize('xs'))}
                  style={{ color: 'var(--mol-color-error)' }}
                  data-mol-id="export-error"
                >
                  {submitError}
                </p>
              )}

              <button
                type="button"
                onClick={handleExport}
                disabled={submitting || !selectedImage}
                data-mol-id="export-submit"
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                  cm.w('full'),
                  cm.sp('py', 3.5),
                  cm.cornerRadius('lg'),
                  cm.textColor('white'),
                  cm.textSize('sm'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.fontFamily('mono'),
                  cm.when({ on: 'hover' }).opacity(90),
                  cm.transition('opacity'),
                  cm.when({ on: 'disabled' }).opacity(60),
                  cm.shadow('lg'),
                )}
                style={{
                  background: 'linear-gradient(to right, var(--photo-accent), var(--photo-danger))',
                  boxShadow: 'var(--shadow-md)',
                }}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                  aria-hidden="true"
                >
                  {submitting ? 'progress_activity' : 'ios_share'}
                </span>
                <span>
                  {submitting
                    ? t('export.submitting', {}, { defaultValue: 'Encoding…' })
                    : t('export.submit', {}, { defaultValue: 'Export frame' })}
                </span>
              </button>

              {lastExport?.output_url && (
                <p
                  className={cm.cn(cm.textSize({ px: 11 }))}
                  style={{ color: 'var(--mol-color-success)' }}
                  data-mol-id="export-success"
                >
                  {t(
                    'export.success',
                    {},
                    { defaultValue: 'Export ready — check your downloads.' },
                  )}
                </p>
              )}

              <p
                className={cm.cn(cm.textSize({ px: 11 }))}
                style={{ color: 'var(--photo-panel-text-muted)' }}
              >
                {t(
                  'export.afterNote',
                  {},
                  { defaultValue: 'A copy will be saved to your library.' },
                )}{' '}
                <Link
                  to="/library"
                  className={cm.cn(
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                    cm.fontWeight('bold'),
                  )}
                  style={{ color: 'var(--photo-panel-text-accent)' }}
                >
                  {t('export.gotoLibrary', {}, { defaultValue: 'Open library →' })}
                </Link>
              </p>
            </div>
          </section>
        </div>
      )}
    </PhotoEditorLayout>
  )
}

export default Export
