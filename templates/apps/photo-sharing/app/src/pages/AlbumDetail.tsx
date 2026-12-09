import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

import { PhotoMasonry } from '../components/PhotoMasonry.js'
import { type Album, ApiError, apiGet, deleteAlbum, getAlbum } from '../lib/api.js'

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #c8872e 0%, #855615 100%)',
  'linear-gradient(135deg, #1e293b 0%, #0c4a6e 100%)',
  'linear-gradient(135deg, #0e7490 0%, #134e4a 100%)',
  'linear-gradient(135deg, #1c1917 0%, #44403c 100%)',
  'linear-gradient(135deg, #c2410c 0%, #7c2d12 100%)',
  'linear-gradient(135deg, #3a7ca5 0%, #1e3a52 100%)',
  'linear-gradient(135deg, #7c2d12 0%, #1c1917 100%)',
]

/**
 * Reads the signed-in user's id. Galleries link to other photographers'
 * public albums through this page, so owner-only controls (Add photos,
 * Delete) must be gated on actual ownership — the API rejects non-owner
 * writes anyway, but the buttons shouldn't render for visitors.
 */
async function readMeId(): Promise<string | null> {
  try {
    const me = await apiGet<{ props?: { id?: string } }>('/users/me')
    return me?.props?.id ?? null
  } catch (_error) {
    // Unauthenticated or network failure — treat as not the owner.
    return null
  }
}

export function AlbumDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [album, setAlbum] = useState<Album | null>(null)
  const [meId, setMeId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    if (!id) return
    setAlbum(null)
    setError(null)
    Promise.all([getAlbum(id), readMeId()])
      .then(([data, userId]) => {
        if (cancelled) return
        setAlbum(data)
        setMeId(userId)
      })
      .catch((err) => {
        if (cancelled) return
        const detail =
          err instanceof ApiError
            ? `${err.status}: ${err.message}`
            : err instanceof Error
              ? err.message
              : String(err)
        setError(detail)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const handleDelete = async () => {
    if (!id || !album) return
    try {
      await deleteAlbum(id)
      void track({ name: 'album.deleted', properties: { album_id: id } })
      navigate('/albums')
    } catch (err) {
      const detail =
        err instanceof ApiError
          ? `${err.status}: ${err.message}`
          : err instanceof Error
            ? err.message
            : String(err)
      setError(detail)
    }
  }

  if (error) {
    return (
      <div
        className={cm.cn(
          cm.sp('px', 8),
          cm.sp('py', 8),
          cm.maxW('5xl'),
          cm.mxAuto,
          cm.spaceBetween(4, 'vertical'),
        )}
      >
        <p
          className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
          role="alert"
          data-testid="album-detail-error"
        >
          {error}
        </p>
        <Link
          to="/albums"
          className={cm.cn(
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('albumDetail.backToAlbums', {}, { defaultValue: 'Back to albums' })}
        </Link>
      </div>
    )
  }

  if (!album) {
    return (
      <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.maxW('7xl'), cm.mxAuto)}>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.italic,
            cm.sp('py', 12),
            cm.textAlign('center'),
          )}
          data-testid="album-detail-loading"
        >
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      </div>
    )
  }

  const photos = album.photos ?? []
  const isOwner = meId !== null && meId === album.owner_id
  const gradient =
    COVER_GRADIENTS[
      Math.abs(album.id.split('').reduce((s, c) => s + c.charCodeAt(0), 0)) % COVER_GRADIENTS.length
    ]

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.spaceBetween(10, 'vertical'),
      )}
    >
      <nav
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.textSize({ px: 11 }),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        <Link
          to="/albums"
          className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'), cm.transition('colors'))}
        >
          {t('albumDetail.crumbAlbums', {}, { defaultValue: 'Albums' })}
        </Link>
        <span aria-hidden="true">·</span>
        <span data-testid="album-detail-title-crumb">{album.title}</span>
      </nav>

      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.sp('p', 8),
          cm.when({ from: 'md' }).sp('p', 12),
          cm.shadow('2xl'),
          cm.shadowColor('on-surface', 10),
        )}
        style={{ background: gradient, minHeight: '320px' }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', 12),
            cm.offset('top', 12),
            cm.w(24),
            cm.h(24),
            cm.cornerRadius('full'),
            cm.bgColor('foreground', 10),
            cm.blur('2xl'),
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
            cm.alignItems('end'),
          )}
        >
          <div
            className={cm.cn(cm.when({ from: 'lg' }).columnSpan(8), cm.spaceBetween(4, 'vertical'))}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 70),
              )}
            >
              {t(
                `albumDetail.visibility.${album.visibility}`,
                {},
                { defaultValue: album.visibility },
              )}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.when({ from: 'lg' }).textSize('6xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.02 }),
              )}
              style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
              data-testid="album-detail-title"
            >
              {album.title}
            </h1>
            {album.description && (
              <p
                className={cm.cn(
                  cm.textSize('base'),
                  cm.when({ from: 'md' }).textSize('lg'),
                  cm.textColor('white', 85),
                  cm.lineHeight('relaxed'),
                  cm.maxW('2xl'),
                )}
              >
                {album.description}
              </p>
            )}
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'lg', wrap: 'wrap' }),
                cm.textSize({ px: 11 }),
                cm.textColor('white', 80),
                cm.tabularNumbers,
              )}
            >
              <span
                className={cm.cn(cm.display('inline-flex'), cm.alignItems('center'), cm.gap(1.5))}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  image
                </span>
                <span data-testid="album-detail-photo-count">
                  {t(
                    'albumDetail.photoCount',
                    { count: album.photo_count },
                    { defaultValue: '{{count}} photographs' },
                  )}
                </span>
              </span>
              <span
                className={cm.cn(cm.display('inline-flex'), cm.alignItems('center'), cm.gap(1.5))}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  schedule
                </span>
                {t(
                  'albumDetail.updated',
                  { date: new Date(album.updated_at).toLocaleDateString() },
                  { defaultValue: 'updated {{date}}' },
                )}
              </span>
            </div>
          </div>
          <div
            className={cm.cn(
              cm.when({ from: 'lg' }).columnSpan(4),
              cm.display('flex'),
              cm.justifyContent('end'),
            )}
          >
            <div className={cm.cn(cm.flex({ gap: 'sm', wrap: 'wrap' }))}>
              {isOwner && (
                <Link
                  to={`/upload?album_id=${encodeURIComponent(album.id)}`}
                  data-testid="album-detail-add-photos"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('full'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.bgColor('surface'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'hover' }).bgColor('surface', 90),
                    cm.transition('colors'),
                    cm.shadow(),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    cloud_upload
                  </span>
                  {t('albumDetail.addPhotos', {}, { defaultValue: 'Add photos' })}
                </Link>
              )}
              {isOwner && (
                <ConfirmButton
                  label={t('common.delete', {}, { defaultValue: 'Delete' })}
                  confirmLabel={t(
                    'albumDetail.confirmDelete',
                    { title: album.title },
                    {
                      defaultValue:
                        'Delete album "{{title}}"? Photos in this album will not be deleted.',
                    },
                  )}
                  pendingLabel={t('common.deletingEllipsis', {}, { defaultValue: 'Deleting…' })}
                  onConfirm={handleDelete}
                  disarmSeconds={6}
                  data-mol-id="album-detail-delete"
                  data-testid="album-detail-delete"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.sp('px', 5),
                    cm.sp('py', 2.5),
                    cm.cornerRadius('full'),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.borderWidth(),
                    cm.borderColor('surface', undefined, 30),
                    cm.textColor('white'),
                    cm.when({ on: 'hover' }).bgColor('surface', 10),
                    cm.transition('colors'),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                />
              )}
            </div>
          </div>
        </div>
      </section>

      <section className={cm.spaceBetween(4, 'vertical')}>
        <header>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('albumDetail.frameEyebrow', {}, { defaultValue: 'In sequence' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.sp('mt', 1),
            )}
            style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
          >
            {t('albumDetail.frameHeading', {}, { defaultValue: 'Frames' })}
          </h2>
        </header>
        <PhotoMasonry
          photos={photos}
          emptyMessage={t(
            'albumDetail.empty',
            {},
            { defaultValue: 'No photographs in this album yet — upload some to add them.' },
          )}
        />
      </section>
    </div>
  )
}
