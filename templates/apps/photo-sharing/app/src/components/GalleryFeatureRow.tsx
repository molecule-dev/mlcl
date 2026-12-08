import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import type { SampleGallery } from '../lib/sample-photos.js'

interface GalleryFeatureRowProps {
  galleries: SampleGallery[]
  /** Section heading. */
  title: string
  /** Section eyebrow (small uppercase label above the heading). */
  eyebrow?: string
  /** Optional href for the "See all" anchor. */
  seeAllHref?: string
  /** Cards to render. Defaults to 3. */
  limit?: number
  /**
   * Per-card href builder. Lets callers route clicks to a real
   * destination instead of the default (/galleries#<sampleId>) hash
   * anchor that doesn't actually point anywhere. Landing page passes
   * `() => '/signup'`; the empty-galleries fallback uses `/albums`.
   */
  buildCardHref?: (gallery: SampleGallery) => string
}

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
 * Editorial gallery row — each card has a 2×2 mini-grid of gradient
 * thumbnails, curator byline, photo count, and a "Featured" pill on
 * editorial picks. Per DESIGN.md "Gallery Card" §.
 *
 * Translated from music-streaming's FeaturedAlbumsRow.tsx (kept the
 * row-rhythm with see-all link) but switched the visual to the 2×2
 * thumbnail mosaic the gallery section calls for.
 */
export function GalleryFeatureRow({
  galleries,
  title,
  eyebrow,
  seeAllHref,
  limit = 3,
  buildCardHref = (g) => `/galleries#${g.id}`,
}: GalleryFeatureRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const visible = galleries.slice(0, limit)

  if (visible.length === 0) return null

  return (
    <section>
      <header className={cm.cn(cm.flex({ align: 'baseline', justify: 'between' }))}>
        <div>
          {eyebrow && (
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
                cm.sp('mb', 1),
              )}
            >
              {eyebrow}
            </p>
          )}
          <h2
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
            style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
          >
            {title}
          </h2>
        </div>
        {seeAllHref && (
          <Link
            to={seeAllHref}
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('galleryFeatureRow.seeAll', {}, { defaultValue: 'See all →' })}
          </Link>
        )}
      </header>
      <div
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'md' }).gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(3),
          cm.sp('mt', 5),
        )}
      >
        {visible.map((gallery) => (
          <Link
            key={gallery.id}
            to={buildCardHref(gallery)}
            className={cm.cn(
              'group',
              cm.display('block'),
              cm.bgColor('surface-container-lowest'),
              cm.cornerRadius('2xl'),
              cm.overflow('hidden'),
              cm.shadow('sm'),
              cm.when({ on: 'hover' }).shadow('lg'),
              cm.transition('all'),
              cm.duration(300),
            )}
          >
            <div
              className={cm.cn(
                cm.aspectRatio([16, 10]),
                cm.display('grid'),
                cm.gridColumns(2),
                cm.gridRows(2),
                cm.gap(1),
                cm.sp('p', 2),
              )}
            >
              {gallery.cover_indices.map((idx, i) => {
                const gradient = COVER_GRADIENTS[idx % COVER_GRADIENTS.length]
                return (
                  <div
                    key={i}
                    className={cm.cn(
                      cm.cornerRadius('md'),
                      cm.overflow('hidden'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                    style={{ background: gradient }}
                    aria-hidden="true"
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 32 }),
                        cm.textColor('white', 30),
                        cm.when({ group: 'hover' }).scale(110),
                        cm.transition('transform'),
                        cm.duration(300),
                      )}
                    >
                      image
                    </span>
                  </div>
                )
              })}
            </div>
            <div className={cm.cn(cm.sp('p', 4))}>
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {t(
                    'galleryFeatureRow.curatedBy',
                    { curator: gallery.curator },
                    { defaultValue: 'curated by {{curator}}' },
                  )}
                </p>
                {gallery.is_featured && (
                  <span
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('full'),
                      cm.textSize({ px: 9 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                    )}
                    style={{ background: 'var(--color-primary)', color: 'var(--color-surface)' }}
                  >
                    {t('galleryFeatureRow.featuredPill', {}, { defaultValue: 'Featured' })}
                  </span>
                )}
              </div>
              <h3
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.sp('mt', 1),
                  cm.lineClamp(1),
                  cm.when({ group: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
                style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
              >
                {gallery.title}
              </h3>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.lineClamp(2),
                  cm.sp('mt', 1),
                  cm.lineHeight('relaxed'),
                )}
              >
                {gallery.description}
              </p>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.textColor('on-surface-variant'),
                  cm.tabularNumbers,
                  cm.sp('mt', 2),
                )}
              >
                {t(
                  'galleryFeatureRow.photoCount',
                  { count: gallery.photo_count },
                  { defaultValue: '{{count}} photographs' },
                )}
              </p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
