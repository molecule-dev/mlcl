import { type ReactNode, useEffect, useRef, useState } from 'react'

import { type GalleryInstance, type GalleryItem, requireProvider } from '@molecule/app-gallery'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const cm = getClassMap()

export interface PhotoGalleryProps {
  /**
   * The photos. Every item needs its REAL pixel `width` and `height` — the
   * lightbox sizes and zooms from them. Memoize the array (or keep it in
   * state): a new array rebuilds the lightbox.
   */
  items: GalleryItem[]
  /** Grid columns on wide screens; the grid collapses on small screens. */
  columns?: number
  /** Extra classes for the grid. */
  className?: string
  /** Shown instead of the grid when `items` is empty. */
  children?: ReactNode
}

/**
 * A responsive photo grid that opens a full-screen, zoomable lightbox on
 * click, via `@molecule/app-gallery`.
 *
 * The bonded provider (`@molecule/app-gallery-photoswipe`) RENDERS the
 * lightbox itself: `open(index)` builds a PhotoSwipe instance with its own
 * arrows, swipe, pinch/double-tap zoom, counter, Escape-to-close and focus
 * return. This component renders only the grid and calls `open()`.
 *
 * - Thumbnails load lazily (`loading="lazy"`) from `item.thumbnail` when set,
 *   so a 200-photo album does not download 200 full-size images up front.
 * - `width`/`height` on each `<img>` reserve the space before it loads (no
 *   layout shift); the square crop comes from `cm.aspectRatio` + `objectCover`.
 * - Every image gets alt text: the item's `alt`, or "Photo 3 of 12".
 * - The lightbox is built in an effect (browser-only — PhotoSwipe needs the
 *   DOM) and closed on unmount, so navigating away never leaves an overlay.
 */
export function PhotoGallery({ items, columns = 4, className, children }: PhotoGalleryProps) {
  const { t } = useTranslation()
  const [gallery, setGallery] = useState<GalleryInstance | null>(null)
  const isOpen = useRef(false)

  useEffect(() => {
    const instance = requireProvider().createGallery({
      items,
      zoomable: true,
      showCounter: true,
      onClose: () => {
        isOpen.current = false
      },
    })
    setGallery(instance)
    return () => {
      // close() on a gallery that never opened still fires onClose — only
      // close one that is actually showing.
      if (isOpen.current) instance.close()
      isOpen.current = false
    }
  }, [items])

  if (items.length === 0) {
    return (
      children ?? (
        <div className={cm.emptyState} data-mol-id="photo-gallery-empty">
          <p className={cm.emptyStateTitle}>
            {t('gallery.empty', undefined, { defaultValue: 'No photos yet' })}
          </p>
        </div>
      )
    )
  }

  return (
    <ul
      className={cm.cn(cm.grid({ cols: columns, gap: 'sm', responsive: true }), className)}
      aria-label={t(
        'gallery.label',
        { count: items.length },
        {
          count: items.length,
          defaultValue: '{{count}} photos',
          defaultValue_one: '{{count}} photo',
        },
      )}
      data-mol-id="photo-gallery"
    >
      {items.map((item, index) => (
        <li key={`${index}-${item.src}`} className={cm.flex({ direction: 'col', gap: 'xs' })}>
          <button
            type="button"
            onClick={() => {
              if (!gallery) return
              gallery.open(index)
              isOpen.current = true
            }}
            className={cm.cn(
              cm.w('full'),
              cm.cornerRadius('md'),
              cm.overflow('hidden'),
              cm.cursorPointer,
              cm.bgColor('surface-variant'),
            )}
            data-mol-id={`photo-gallery-item-${index}`}
          >
            <img
              src={item.thumbnail ?? item.src}
              alt={
                item.alt ||
                t(
                  'gallery.photoAlt',
                  { index: index + 1, total: items.length },
                  { defaultValue: 'Photo {{index}} of {{total}}' },
                )
              }
              width={item.width}
              height={item.height}
              loading="lazy"
              decoding="async"
              className={cm.cn(
                cm.w('full'),
                cm.h('auto'),
                cm.aspectRatio('square'),
                cm.objectCover,
              )}
            />
          </button>
          {item.caption ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textMuted, cm.lineClamp(2))}>
              {item.caption}
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  )
}

export default PhotoGallery
