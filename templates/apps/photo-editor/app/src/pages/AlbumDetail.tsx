import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PhotoEditorLayout } from '../components/PhotoEditorLayout.js'
import { PhotoTile } from '../components/PhotoTile.js'
import {
  albumToSampleAlbum,
  type ApiAlbum,
  type ApiImage,
  imageToSamplePhoto,
} from '../lib/image-adapter.js'

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #8b5cf6 0%, #ec4899 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)',
  'linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)',
  'linear-gradient(135deg, #1e1e36 0%, #312e81 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)',
  'linear-gradient(135deg, #1e293b 0%, #0c4a6e 100%)',
  'linear-gradient(135deg, #c2410c 0%, #7c2d12 100%)',
]

function fmtDate(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export function AlbumDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const [album, setAlbum] = useState<ApiAlbum | null>(null)
  const [images, setImages] = useState<ApiImage[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    Promise.all([http.get<ApiAlbum>(`/albums/${id}`), http.get<ApiImage[]>('/images')])
      .then(([albRes, imgRes]) => {
        if (cancelled) return
        setAlbum(albRes.data)
        setImages(Array.isArray(imgRes.data) ? imgRes.data : [])
        setLoadError(null)
      })
      .catch((err: Error) => {
        if (cancelled) return
        setLoadError(err.message ?? 'Could not load album.')
      })
      .finally(() => {
        if (cancelled) return
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id])

  const sampleAlbum = useMemo(
    () => (album ? albumToSampleAlbum(album, images) : null),
    [album, images],
  )
  const photosInAlbum = useMemo(
    () => images.filter((img) => img.album_id === id).map(imageToSamplePhoto),
    [images, id],
  )

  if (loading) {
    return (
      <PhotoEditorLayout
        title={t('albumDetail.loading.title', {}, { defaultValue: 'Album' })}
        breadcrumb={t(
          'albumDetail.breadcrumb.loading',
          {},
          { defaultValue: '// library › albums' },
        )}
      >
        <div
          className={cm.cn(
            cm.sp('py', 16),
            cm.textCenter,
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor({ var: '--photo-border' }),
            cm.bgColor({ var: '--photo-surface' }),
            cm.textSize('sm'),
            cm.italic,
            cm.textColor({ var: '--photo-text-muted' }),
          )}
          data-mol-id="album-loading"
        >
          {t('albumDetail.loading', {}, { defaultValue: 'Loading album…' })}
        </div>
      </PhotoEditorLayout>
    )
  }

  if (loadError || !sampleAlbum) {
    return (
      <PhotoEditorLayout
        title={t('albumDetail.notFound.title', {}, { defaultValue: 'Album not found' })}
        breadcrumb={t(
          'albumDetail.breadcrumb.missing',
          {},
          { defaultValue: '// library › albums' },
        )}
        toolbar={
          <Link
            to="/library"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1.5),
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
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
              arrow_back
            </span>
            {t('nav.library', {}, { defaultValue: 'Library' })}
          </Link>
        }
      >
        <div
          className={cm.cn(
            cm.sp('py', 16),
            cm.textCenter,
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor({ var: '--photo-border' }),
            cm.bgColor({ var: '--photo-surface' }),
          )}
          data-mol-id="album-missing"
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 48 }),
              cm.textColor({ var: '--photo-text-muted' }),
            )}
            aria-hidden="true"
          >
            photo_album
          </span>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.italic,
              cm.textColor({ var: '--photo-text-muted' }),
              cm.sp('mt', 3),
            )}
          >
            {loadError ??
              t('albumDetail.notFound', {}, { defaultValue: 'This album was not found.' })}
          </p>
        </div>
      </PhotoEditorLayout>
    )
  }

  const gradient = COVER_GRADIENTS[sampleAlbum.cover_index % COVER_GRADIENTS.length]

  return (
    <PhotoEditorLayout
      title={sampleAlbum.title}
      breadcrumb={t(
        'albumDetail.breadcrumb',
        { albumTitle: sampleAlbum.title },
        { defaultValue: '// library › albums › {{albumTitle}}' },
      )}
      toolbar={
        <Link
          to="/library"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(1.5),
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
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
            arrow_back
          </span>
          {t('nav.library', {}, { defaultValue: 'Library' })}
        </Link>
      }
    >
      {/* Hero cover band */}
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.borderWidth(),
          cm.borderColor({ var: '--photo-border' }),
          cm.sp('mb', 8),
        )}
        style={{ background: gradient }}
        data-mol-id="album-hero"
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.w(80),
            cm.h(80),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -10),
            cm.offset('top', -10),
            cm.w(48),
            cm.h(48),
            cm.cornerRadius('full'),
            cm.bgColor('foreground', 25),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(12),
            cm.gap(8),
            cm.sp('p', 8),
            cm.when({ from: 'lg' }).sp('p', 12),
            cm.alignItems('center'),
          )}
        >
          <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7))}>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontFamily('mono'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 75),
              )}
            >
              {t('albumDetail.eyebrow', {}, { defaultValue: 'Album' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.when({ from: 'lg' }).textSize('6xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.lineHeight({ ratio: 1.02 }),
                cm.textColor('white'),
                cm.sp('mt', 3),
              )}
              data-mol-id="album-title"
            >
              {sampleAlbum.title}
            </h2>
            <div
              className={cm.cn(
                cm.sp('mt', 6),
                cm.display('flex'),
                cm.flexWrap('wrap'),
                cm.alignItems('center'),
                cm.gap(3),
              )}
            >
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 10 }),
                  cm.fontFamily('mono'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('surface', 15),
                  cm.backdropBlur('md'),
                  cm.textColor('white'),
                )}
                data-mol-id="album-photo-count"
              >
                {sampleAlbum.photo_count}{' '}
                {t('albumDetail.framesUnit', {}, { defaultValue: 'frames' })}
              </span>
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 10 }),
                  cm.fontFamily('mono'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('foreground', 30),
                  cm.backdropBlur('md'),
                  cm.textColor('white'),
                )}
              >
                {t(
                  'albumDetail.updated',
                  { date: fmtDate(sampleAlbum.updated_at) },
                  { defaultValue: 'Updated {{date}}' },
                )}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Photo grid */}
      <section>
        <div className={cm.cn(cm.flex({ align: 'end', justify: 'between' }), cm.sp('mb', 5))}>
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontFamily('mono'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor({ var: '--photo-panel-text-accent' }),
              )}
            >
              {t('albumDetail.gridEyebrow', {}, { defaultValue: '// frames in this album' })}
            </p>
            <h3
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor({ var: '--photo-text' }),
                cm.sp('mt', 1),
              )}
            >
              {photosInAlbum.length === 0
                ? t('albumDetail.empty.title', {}, { defaultValue: 'Empty album' })
                : t(
                    'albumDetail.gridTitle',
                    { count: photosInAlbum.length },
                    { defaultValue: '{{count}} curated frames' },
                  )}
            </h3>
          </div>
        </div>
        {photosInAlbum.length === 0 ? (
          <div
            className={cm.cn(
              cm.sp('py', 16),
              cm.textCenter,
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor({ var: '--photo-border' }),
              cm.bgColor({ var: '--photo-surface' }),
            )}
            data-mol-id="album-empty"
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 48 }),
                cm.textColor({ var: '--photo-text-muted' }),
              )}
              aria-hidden="true"
            >
              photo_library
            </span>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.italic,
                cm.textColor({ var: '--photo-text-muted' }),
                cm.sp('mt', 3),
              )}
            >
              {t(
                'albumDetail.empty.body',
                {},
                { defaultValue: 'No frames in this album yet — assign some from the library.' },
              )}
            </p>
          </div>
        ) : (
          <ul
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.when({ from: 'lg' }).gridColumns(4),
              cm.gap(3),
              cm.gridAutoTracks({ px: 180 }),
            )}
            data-mol-id="album-photo-grid"
          >
            {photosInAlbum.map((photo) => (
              <PhotoTile key={photo.id} photo={photo} />
            ))}
          </ul>
        )}
      </section>
    </PhotoEditorLayout>
  )
}

export default AlbumDetail
