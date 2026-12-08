import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { unwrapSingle } from '@molecule/app-http'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { RushesLayout } from '../components/RushesLayout.js'

type AssetKind = 'video' | 'audio' | 'image' | 'text'
interface AssetRow {
  id: string
  name: string
  kind: AssetKind
  source_url?: string | null
  thumbnail_url?: string | null
  duration_ms?: number | null
  width?: number | null
  height?: number | null
  size_bytes?: number | string | null
  is_public?: boolean | null
  created_at?: string | null
  updated_at?: string | null
}

const SWATCH_BY_KIND: Record<string, string> = {
  video: 'linear-gradient(135deg, var(--video-cta-from), var(--video-cta-to))',
  audio: 'linear-gradient(135deg, var(--mol-color-info), var(--mol-color-secondary))',
  image: 'linear-gradient(135deg, var(--mol-color-warning), var(--video-cta-to))',
  text: 'linear-gradient(135deg, var(--video-cta-to), var(--video-link-hover))',
}
const ICON_BY_KIND: Record<string, string> = {
  video: 'videocam',
  audio: 'graphic_eq',
  image: 'image',
  text: 'text_fields',
}

function formatSize(bytes?: number | string | null): string {
  const n = typeof bytes === 'string' ? Number(bytes) : (bytes ?? 0)
  if (!n || Number.isNaN(n)) return '0 KB'
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`
  return `${(n / 1024 / 1024 / 1024).toFixed(1)} GB`
}
function durationLabel(ms?: number | null): string {
  if (!ms || ms <= 0) return '—'
  const t = Math.floor(ms / 1000)
  const m = Math.floor(t / 60)
  const s = t % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function AssetDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const http = useHttpClient()
  const [asset, setAsset] = useState<AssetRow | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    async function load() {
      setLoading(true)
      setError(null)
      try {
        const res = await http.get(`/api/assets/${id}`)
        if (cancelled) return
        const a = unwrapSingle<AssetRow>(res.data)
        if (!a || !a.id) throw new Error('Asset not found')
        setAsset(a as AssetRow)
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load asset.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [id, http])

  async function handleDelete() {
    if (!asset) return
    if (
      !confirm(
        t(
          'assetDetail.confirmDelete',
          { name: asset.name },
          { defaultValue: 'Delete "{{name}}"? This cannot be undone.' },
        ),
      )
    )
      return
    setDeleting(true)
    setError(null)
    try {
      await http.delete(`/api/assets/${asset.id}`)
      void track({ name: 'asset.deleted', properties: { asset_id: asset.id } })
      navigate('/assets')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.')
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <RushesLayout
        title={t('assetDetail.loading', {}, { defaultValue: 'Loading asset…' })}
        breadcrumb="// assets"
      >
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor({ var: '--video-text-muted-alt' }),
            cm.fontFamily('mono'),
          )}
        >
          {t('assetDetail.loading', {}, { defaultValue: 'Loading asset…' })}
        </p>
      </RushesLayout>
    )
  }
  if (error || !asset) {
    return (
      <RushesLayout
        title={t('assetDetail.error', {}, { defaultValue: 'Asset unavailable' })}
        breadcrumb="// assets"
      >
        <div className={cm.stack(4)}>
          <p
            role="alert"
            data-mol-id="asset-error"
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor({ var: '--video-error-text' }),
              cm.fontFamily('mono'),
            )}
          >
            {error ?? t('assetDetail.notFound', {}, { defaultValue: 'Asset not found.' })}
          </p>
          <Link
            to="/assets"
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor({ var: '--video-link' }),
              cm.when({ on: 'hover' }).textColor({ var: '--video-link-hover' }),
            )}
          >
            ← {t('assetDetail.back', {}, { defaultValue: 'Back to library' })}
          </Link>
        </div>
      </RushesLayout>
    )
  }

  const swatch = SWATCH_BY_KIND[asset.kind] ?? SWATCH_BY_KIND.video
  const icon = ICON_BY_KIND[asset.kind] ?? 'video_library'

  return (
    <RushesLayout
      title={asset.name}
      breadcrumb={t(
        'assetDetail.crumb',
        { id: asset.id.slice(0, 8) },
        { defaultValue: '// assets › {{id}}' },
      )}
    >
      <div
        data-mol-id="asset-detail"
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridTemplate([{ fr: 1 }, { px: 320 }]),
          cm.gap(6),
        )}
      >
        <section className={cm.cn(cm.stack(4))}>
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.aspectRatio('video'),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor({ var: '--video-border-subtle' }),
              cm.overflow('hidden'),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
            )}
            style={{ background: swatch }}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.appStyle('editor-dot-grid-24'),
                cm.opacity(50),
              )}
            />
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textColor('white', 85),
                cm.textSize({ px: 64 }),
              )}
            >
              {icon}
            </span>
            <span
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('bottom', 3),
                cm.offset('right', 3),
                cm.fontFamily('mono'),
                cm.textSize({ px: 12 }),
                cm.letterSpacing('widest'),
                cm.textColor('white'),
                cm.bgColor('foreground', 60),
                cm.backdropBlur(),
                cm.sp('px', 2),
                cm.sp('py', 1),
                cm.cornerRadius('default'),
              )}
            >
              {durationLabel(asset.duration_ms)}
            </span>
            <span
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('top', 3),
                cm.offset('left', 3),
                cm.fontFamily('mono'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 90),
                cm.bgColor('foreground', 40),
                cm.backdropBlur(),
                cm.sp('px', 2),
                cm.sp('py', 1),
                cm.cornerRadius('default'),
              )}
            >
              {asset.kind}
            </span>
          </div>

          {asset.source_url && (
            <div
              className={cm.cn(
                cm.sp('p', 4),
                cm.stack(2),
                cm.cornerRadius('md'),
                cm.bgColor({ var: '--video-input-bg' }),
                cm.borderWidth(),
                cm.borderColor({ var: '--video-border-subtle' }),
              )}
            >
              <p
                className={cm.cn(
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--video-text-muted-alt' }),
                )}
              >
                {t('assetDetail.sourceUrl', {}, { defaultValue: 'Source URL' })}
              </p>
              <p
                data-mol-id="asset-source-url"
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontFamily('mono'),
                  cm.textColor({ var: '--video-text-primary' }),
                  cm.wordBreak('all'),
                )}
              >
                {asset.source_url}
              </p>
            </div>
          )}
        </section>

        <aside className={cm.cn(cm.stack(4))}>
          <div
            className={cm.cn(
              cm.sp('p', 5),
              cm.stack(3),
              cm.cornerRadius('xl'),
              cm.bgColor({ var: '--video-panel-bg' }),
              cm.borderWidth(),
              cm.borderColor({ var: '--video-border-subtle' }),
            )}
          >
            <h2
              data-mol-id="asset-name"
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.letterSpacing('tight'),
                cm.textColor({ var: '--video-text-primary' }),
                cm.textTruncate,
                cm.fontFamily('mono'),
              )}
            >
              {asset.name}
            </h2>
            <Stat
              label={t('form.size', {}, { defaultValue: 'Size' })}
              value={formatSize(asset.size_bytes)}
            />
            {asset.width && asset.height ? (
              <Stat
                label={t('assetDetail.resolution', {}, { defaultValue: 'Resolution' })}
                value={`${asset.width}×${asset.height}`}
              />
            ) : null}
            <Stat label={t('form.kind', {}, { defaultValue: 'Kind' })} value={asset.kind} />
            <Stat
              label={t('assetDetail.id', {}, { defaultValue: 'ID' })}
              value={asset.id.slice(0, 8)}
            />
          </div>

          <div className={cm.cn(cm.flex({ direction: 'col', gap: 2 }))}>
            {asset.source_url && (
              <a
                href={asset.source_url}
                target="_blank"
                rel="noopener noreferrer"
                data-mol-id="asset-download"
                className={cm.cn(
                  cm.fontWeight('medium'),
                  cm.flex({ align: 'center', justify: 'center', gap: 2 }),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.cornerRadius('lg'),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--video-border-subtle' }),
                  cm.when({ on: 'hover' }).borderColor({ var: '--video-cta-from' }, undefined, 40),
                  cm.textColor({ var: '--video-text-primary' }),
                  cm.transition('colors'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>
                  open_in_new
                </span>
                <span>{t('assetDetail.openSource', {}, { defaultValue: 'Open source' })}</span>
              </a>
            )}
            <button
              type="button"
              data-mol-id="asset-delete"
              onClick={handleDelete}
              disabled={deleting}
              className={cm.cn(
                cm.fontWeight('medium'),
                cm.flex({ align: 'center', justify: 'center', gap: 2 }),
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
                  : t('assetDetail.delete', {}, { defaultValue: 'Delete asset' })}
              </span>
            </button>
          </div>
        </aside>
      </div>
    </RushesLayout>
  )
}

interface StatProps {
  label: string
  value: string
}
function Stat({ label, value }: StatProps) {
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.textSize('xs'))}>
      <span
        className={cm.cn(
          cm.fontFamily('mono'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor({ var: '--video-text-dim' }),
        )}
      >
        {label}
      </span>
      <span className={cm.cn(cm.fontFamily('mono'), cm.textColor({ var: '--video-text-primary' }))}>
        {value}
      </span>
    </div>
  )
}

export default AssetDetail
