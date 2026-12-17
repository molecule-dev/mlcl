import { useEffect, useState } from 'react'

import type { GalleryItem } from '@molecule/app-gallery'
import { isHttpError } from '@molecule/app-http'
import { useHttpClient, useParams, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { PhotoGallery } from '../components/PhotoGallery.js'

const cm = getClassMap()

/** The `GET /api/albums/:albumId/photos` body (see `api/handlers/albums.ts`). */
interface AlbumBody {
  album: { id: string; title: string }
  photos: GalleryItem[]
}

/**
 * A usable gallery item: a source plus REAL positive dimensions. An item
 * with width/height 0 opens as an empty or squashed slide in the lightbox.
 */
const isGalleryItem = (item: unknown): item is GalleryItem =>
  typeof item === 'object' &&
  item !== null &&
  typeof (item as GalleryItem).src === 'string' &&
  typeof (item as GalleryItem).width === 'number' &&
  (item as GalleryItem).width > 0 &&
  typeof (item as GalleryItem).height === 'number' &&
  (item as GalleryItem).height > 0

const isAlbumBody = (body: unknown): body is AlbumBody =>
  typeof body === 'object' &&
  body !== null &&
  typeof (body as AlbumBody).album?.title === 'string' &&
  Array.isArray((body as AlbumBody).photos)

/**
 * An album page: loads the album's photos and renders `<PhotoGallery>`.
 * Mount it on a route with an `:albumId` param, e.g. `/albums/:albumId`.
 *
 * The photos array is kept in state, so its identity only changes when a
 * new album loads — `<PhotoGallery>` rebuilds its lightbox on a new array.
 */
export function AlbumPage() {
  const { t } = useTranslation()
  const http = useHttpClient()
  const { albumId } = useParams<{ albumId: string }>()
  const [album, setAlbum] = useState<{ title: string; photos: GalleryItem[] } | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'not-found' | 'error'>('loading')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!albumId) {
      setStatus('not-found')
      return
    }
    const controller = new AbortController()
    setStatus('loading')
    const load = async (): Promise<void> => {
      try {
        const res = await http.get(`/api/albums/${encodeURIComponent(albumId)}/photos`, {
          signal: controller.signal,
        })
        if (controller.signal.aborted) return
        if (!isAlbumBody(res.data)) {
          setStatus('error')
          return
        }
        setAlbum({ title: res.data.album.title, photos: res.data.photos.filter(isGalleryItem) })
        setStatus('ready')
      } catch (error) {
        if (controller.signal.aborted) return
        // The API answers 404 for both "no such album" and "private album".
        setStatus(isHttpError(error) && error.status === 404 ? 'not-found' : 'error')
      }
    }
    void load()
    return () => controller.abort()
  }, [http, albumId, reloadKey])

  return (
    <section
      className={cm.cn(
        cm.container({ size: 'xl' }),
        cm.flex({ direction: 'col', gap: 'md' }),
        cm.sp('py', 6),
      )}
      data-mol-id="album-page"
    >
      <header className={cm.pageHeader}>
        <h1 className={cm.pageHeaderTitle}>
          {album?.title ?? t('gallery.title', undefined, { defaultValue: 'Photos' })}
        </h1>
      </header>

      {status === 'loading' ? (
        <div className={cm.grid({ cols: 4, gap: 'sm', responsive: true })} aria-busy>
          {Array.from({ length: 8 }, (_, slot) => (
            <div key={slot} className={cm.cn(cm.skeleton(), cm.aspectRatio('square'))} />
          ))}
        </div>
      ) : null}

      {status === 'not-found' ? (
        <div className={cm.emptyState}>
          <p className={cm.emptyStateTitle}>
            {t('gallery.notFound', undefined, {
              defaultValue: 'This album does not exist or is private.',
            })}
          </p>
        </div>
      ) : null}

      {status === 'error' ? (
        <div className={cm.alert({ variant: 'error' })} role="alert">
          <p>
            {t('gallery.loadFailed', undefined, { defaultValue: 'Could not load the photos.' })}
          </p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className={cm.button({ variant: 'outline', size: 'sm' })}
          >
            {t('gallery.retry', undefined, { defaultValue: 'Try again' })}
          </button>
        </div>
      ) : null}

      {status === 'ready' && album ? <PhotoGallery items={album.photos} /> : null}
    </section>
  )
}

export default AlbumPage
