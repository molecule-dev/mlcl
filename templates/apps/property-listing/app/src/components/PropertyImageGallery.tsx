import { useEffect, useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
function fmtPrice(n: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(n)
}
interface GalleryProps {
  photos?: string[] | unknown
  title?: string
  price?: number
}
/**
 * Postgres JSONB columns round-trip differently depending on the
 * driver: an empty array can come back as `{}`, and a stringified
 * value can come back as a `string`. Normalise to a plain `string[]`
 * before any `.length`/`.map`/`.slice` calls.
 */
function toPhotoArray(value: unknown): string[] {
  if (Array.isArray(value)) return value as string[]
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      return Array.isArray(parsed) ? (parsed as string[]) : []
    } catch (_error) {
      // JSON.parse failed — value is not a valid array string, fall back to empty
      return []
    }
  }
  return []
}

function PropertyImageGallery({ photos: photosProp, title: titleProp, price }: GalleryProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const title = titleProp ?? t('property.defaultTitle', {}, { defaultValue: 'Property' })
  const [activePhoto, setActivePhoto] = useState(0)
  const [isLightboxOpen, setIsLightboxOpen] = useState(false)
  const photos = toPhotoArray(photosProp)
  const count = photos.length
  const showPhoto = (index: number) => {
    if (count === 0) return
    setActivePhoto(((index % count) + count) % count)
  }
  useEffect(() => {
    if (!isLightboxOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsLightboxOpen(false)
      if (e.key === 'ArrowRight') showPhoto(activePhoto + 1)
      if (e.key === 'ArrowLeft') showPhoto(activePhoto - 1)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  })
  const heroSrc =
    photos[activePhoto] ?? 'https://picsum.photos/seed/PropertyImageGallery-1/1200/800'
  const thumbs = photos.length > 1 ? photos.slice(1, 5) : []
  return (
    <section
      className={cm.cn(
        cm.grid({ cols: 12, gap: 'md' }),
        cm.sp('mb', 12),
        cm.h('auto'),
        cm.when({ from: 'md' }).h({ px: 500 }),
      )}
      data-mol-id="gallery-section"
    >
      <div
        className={cm.cn(
          cm.columnSpan(12),
          cm.when({ from: 'md' }).columnSpan(8),
          cm.position('relative'),
          cm.cornerRadius('xl'),
          cm.overflow('hidden'),
          'group',
          cm.h(64),
          cm.when({ from: 'sm' }).h(80),
          cm.when({ from: 'md' }).h('full'),
        )}
      >
        <button
          type="button"
          className={cm.cn(cm.w('full'), cm.h('full'), cm.cursorPointer, cm.display('block'))}
          onClick={() => setIsLightboxOpen(true)}
          aria-label={
            count > 1
              ? t('gallery.openLightbox', { count }, { defaultValue: 'Open all {{count}} photos' })
              : t('gallery.zoomPhoto', {}, { defaultValue: 'View photo full screen' })
          }
        >
          <img
            alt={t('gallery.heroAlt', {}, { defaultValue: 'Hero Image' })}
            className={cm.cn(
              cm.w('full'),
              cm.h('full'),
              cm.objectFit('cover'),
              cm.transition('transform'),
              cm.duration(700),
              cm.when({ group: 'hover' }).scale(105),
            )}
            src={heroSrc}
          />
        </button>
        {price != null && (
          <div
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('top', 6),
              cm.offset('left', 6),
              cm.bgColor('surface', 80),
              cm.backdropBlur('md'),
              cm.shadow('lg'),
            )}
          >
            <span
              className={cm.cn(
                cm.textPrimary,
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.fontFamily('headline'),
              )}
            >
              {fmtPrice(price)}
            </span>
          </div>
        )}
      </div>
      {/* Mobile photo strip — the 2x2 desktop thumb grid is hidden below md, so
          without this strip phones have no way to reach photos 2..n. */}
      {count > 1 && (
        <div
          className={cm.cn(
            cm.columnSpan(12),
            cm.hiddenFrom('md'),
            cm.display('flex'),
            cm.gap(2),
            cm.overflow('auto', 'x'),
            cm.sp('pb', 1),
            cm.sp('mt', -2),
            cm.when({ children: 'button' }).flexShrink(0),
            cm.when({ children: 'button' }).w(20),
            cm.when({ children: 'button' }).h(16),
            cm.when({ children: 'button' }).position('relative'),
            cm.when({ children: 'button' }).cornerRadius('lg'),
            cm.when({ children: 'button' }).overflow('hidden'),
          )}
          data-mol-id="gallery-mobile-strip"
        >
          {photos.map((photo, i) => (
            <button
              disabled={count === 0}
              key={i}
              type="button"
              onClick={() => showPhoto(i)}
              aria-label={t(
                'gallery.showPhotoN',
                { index: i + 1, count },
                { defaultValue: 'Show photo {{index}} of {{count}}' },
              )}
              aria-current={i === activePhoto}
              className={cm.cn(
                cm.display('block'),
                i === activePhoto ? cm.cn(cm.ring(2), cm.ringColor('primary')) : cm.opacity(70),
              )}
            >
              <img
                alt=""
                className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                src={photo}
              />
            </button>
          ))}
        </div>
      )}
      {thumbs.length > 0 && (
        <div
          className={cm.cn(
            cm.grid({ cols: 2, gap: 'md' }),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('grid'),
            cm.columnSpan(4),
            cm.gridRows(2),
          )}
        >
          {thumbs.map((photo, i) => {
            const isLast = i === thumbs.length - 1 && photos.length > 5
            return (
              <div
                key={i}
                className={cm.cn(
                  cm.position('relative'),
                  cm.cornerRadius('xl'),
                  cm.overflow('hidden'),
                )}
              >
                <button
                  type="button"
                  className={cm.cn(
                    cm.w('full'),
                    cm.h('full'),
                    cm.cursorPointer,
                    cm.display('block'),
                  )}
                  onClick={() => setActivePhoto(i + 1)}
                  aria-label={t(
                    'gallery.showPhotoN',
                    { index: i + 2, count },
                    { defaultValue: 'Show photo {{index}} of {{count}}' },
                  )}
                >
                  <img
                    alt={t(
                      'gallery.thumbnailAlt',
                      { title, index: i + 2 },
                      { defaultValue: '{{title}} photo {{index}}' },
                    )}
                    className={cm.cn(
                      cm.w('full'),
                      cm.h('full'),
                      cm.objectFit('cover'),
                      isLast && cm.cn(cm.blur({ px: 2 }), cm.brightness(50)),
                    )}
                    src={photo}
                  />
                </button>
                {isLast && (
                  <button
                    type="button"
                    className={cm.cn(
                      cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
                      cm.fontWeight('semibold'),
                      cm.position('absolute'),
                      cm.inset(0),
                      cm.textColor('white'),
                    )}
                    onClick={() => setIsLightboxOpen(true)}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize('3xl'),
                        cm.sp('mb', 1),
                        'material-symbols-outlined',
                      )}
                    >
                      grid_view
                    </span>
                    <span className={cm.cn(cm.textSize('sm'))}>
                      {t(
                        'gallery.viewAllPhotos',
                        { count: photos.length },
                        { defaultValue: 'View all {{count}} photos' },
                      )}
                    </span>
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
      {isLightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('gallery.lightboxLabel', {}, { defaultValue: 'Photo gallery' })}
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.sp('p', 4),
            cm.position('fixed'),
            cm.inset(0),
            cm.zIndex(50),
            cm.bgColor('foreground', 95),
          )}
        >
          <button
            type="button"
            aria-label={t('gallery.closeLightbox', {}, { defaultValue: 'Close gallery' })}
            className={cm.cn(
              cm.textSize('3xl'),
              cm.sp('p', 2),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('top', 4),
              cm.offset('right', 4),
              cm.textColor('inverse-on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface', 10),
            )}
            onClick={() => setIsLightboxOpen(false)}
          >
            {t('common.close', {}, { defaultValue: '×' })}
          </button>
          {count > 1 && (
            <>
              <button
                disabled={count === 0}
                type="button"
                aria-label={t('gallery.prevPhoto', {}, { defaultValue: 'Previous photo' })}
                className={cm.cn(
                  cm.sp('p', 2),
                  cm.roundedFull,
                  cm.position('absolute'),
                  cm.offset('left', 2),
                  cm.when({ from: 'sm' }).offset('left', 4),
                  cm.offset('top', '1/2'),
                  cm.translateY('-1/2'),
                  cm.textColor('inverse-on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface', 10),
                  cm.minW(11),
                  cm.minH(11),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                )}
                onClick={() => showPhoto(activePhoto - 1)}
              >
                <span className={cm.cn(cm.textSize('3xl'), 'material-symbols-outlined')}>
                  chevron_left
                </span>
              </button>
              <button
                disabled={count === 0}
                type="button"
                aria-label={t('gallery.nextPhoto', {}, { defaultValue: 'Next photo' })}
                className={cm.cn(
                  cm.sp('p', 2),
                  cm.roundedFull,
                  cm.position('absolute'),
                  cm.offset('right', 2),
                  cm.when({ from: 'sm' }).offset('right', 4),
                  cm.offset('top', '1/2'),
                  cm.translateY('-1/2'),
                  cm.textColor('inverse-on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface', 10),
                  cm.minW(11),
                  cm.minH(11),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                )}
                onClick={() => showPhoto(activePhoto + 1)}
              >
                <span className={cm.cn(cm.textSize('3xl'), 'material-symbols-outlined')}>
                  chevron_right
                </span>
              </button>
            </>
          )}
          <img
            alt={t('gallery.lightboxAlt', {}, { defaultValue: 'Full gallery view' })}
            className={cm.cn(
              cm.maxW('full'),
              cm.position('relative'),
              cm.maxH('full'),
              cm.objectFit('contain'),
            )}
            src={heroSrc}
          />
          {count > 1 && (
            <div
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('sm'),
                cm.roundedFull,
                cm.position('absolute'),
                cm.offset('bottom', 4),
                cm.offset('left', '1/2'),
                cm.translateX('-1/2'),
                cm.bgColor('surface', 20),
                cm.textColor('inverse-on-surface'),
              )}
              data-mol-id="gallery-counter"
            >
              {t(
                'gallery.photoPosition',
                { index: activePhoto + 1, count },
                { defaultValue: '{{index}} / {{count}}' },
              )}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
export default PropertyImageGallery
export { PropertyImageGallery }
