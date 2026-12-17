/**
 * Album photos for the gallery — `GET /:albumId/photos` returns
 * `{ album: { id, title }, photos: GalleryItem[] }`.
 *
 * - **Visibility is checked on the server.** A private album is visible only
 *   to its owner; everyone else gets the SAME 404 as a missing album, so the
 *   response does not reveal that a private album exists.
 * - **Every photo carries real `width`/`height`.** PhotoSwipe lays out and
 *   zooms from them; store them when the photo is uploaded (read them with
 *   `getMetadata()` from `@molecule/api-image`). Rows without dimensions are
 *   skipped rather than sent as 0 x 0 slides.
 * - Photos come back in the album's `position` order (then `id`, so ties are
 *   stable), at most `MAX_PHOTOS` per album.
 *
 * Mount it in `api/src/App/router.ts`: `router.use('/albums', albumsHandler)`.
 */
import { Router } from 'express'

import { findById, findMany } from '@molecule/api-database'
import { t } from '@molecule/api-i18n'

const MAX_PHOTOS = 500

interface AlbumRow {
  id: string
  title: string
  owner_id: string
  visibility: 'public' | 'private'
}

interface PhotoRow {
  id: string
  url: string
  thumbnail_url: string | null
  width: number | string | null
  height: number | string | null
  alt_text: string | null
  caption: string | null
}

/** The `GalleryItem` shape `@molecule/app-gallery` expects. */
interface GalleryItemBody {
  src: string
  thumbnail?: string
  width: number
  height: number
  alt?: string
  caption?: string
}

/**
 * Maps a stored photo to a gallery item, or `null` when it has no usable
 * dimensions.
 *
 * @param row - A `photos` row.
 * @returns The gallery item, or `null`.
 */
function toGalleryItem(row: PhotoRow): GalleryItemBody | null {
  // Some drivers return integer columns as strings.
  const width = Number(row.width)
  const height = Number(row.height)
  if (!row.url || !(width > 0) || !(height > 0)) return null
  return {
    src: row.url,
    thumbnail: row.thumbnail_url ?? undefined,
    width,
    height,
    alt: row.alt_text ?? undefined,
    caption: row.caption ?? undefined,
  }
}

const router = Router()

router.get('/:albumId/photos', async (req, res) => {
  const viewerId = res.locals.session?.userId as string | undefined
  const album = await findById<AlbumRow>('albums', req.params.albumId)
  if (!album || (album.visibility !== 'public' && album.owner_id !== viewerId)) {
    res
      .status(404)
      .json({ error: t('gallery.albumNotFound', undefined, { defaultValue: 'Album not found' }) })
    return
  }

  const rows = await findMany<PhotoRow>('photos', {
    where: [{ field: 'album_id', operator: '=', value: album.id }],
    select: ['id', 'url', 'thumbnail_url', 'width', 'height', 'alt_text', 'caption'],
    orderBy: [
      { field: 'position', direction: 'asc' },
      { field: 'id', direction: 'asc' },
    ],
    limit: MAX_PHOTOS,
  })

  const photos = rows.map(toGalleryItem).filter((item): item is GalleryItemBody => item !== null)

  res.json({ album: { id: album.id, title: album.title }, photos })
})

export default router
