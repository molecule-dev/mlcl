import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { requireProvider } from '@molecule/app-gallery'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { GalleryFeatureRow } from '../components/GalleryFeatureRow.js'
import { PhotoMasonry } from '../components/PhotoMasonry.js'
import { type Gallery, listGalleries, type Photo } from '../lib/api.js'
import { SAMPLE_GALLERIES, SAMPLE_PHOTOS } from '../lib/sample-photos.js'

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #c8872e 0%, #855615 100%)',
  'linear-gradient(135deg, #1e293b 0%, #0c4a6e 100%)',
  'linear-gradient(135deg, #0e7490 0%, #134e4a 100%)',
  'linear-gradient(135deg, #1c1917 0%, #44403c 100%)',
]

/**
 * Editorial-style galleries view backed by `/api/galleries` (which
 * surfaces public albums sorted by photo_count + recent activity).
 *
 * When no real galleries exist yet (e.g. first-time signup, fresh DB)
 * we fall back to the SAMPLE_GALLERIES marketing data so the page
 * still teaches what galleries look like — but the CTAs always go to
 * real, working destinations.
 */
export function Galleries() {
  const navigate = useNavigate()
  const cm = getClassMap()
  const { t } = useTranslation()
  const [galleries, setGalleries] = useState<Gallery[] | null>(null)
  const [featured, setFeatured] = useState<Gallery | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    listGalleries()
      .then((res) => {
        if (cancelled) return
        setGalleries(res.data)
        setFeatured(res.featured ?? res.data[0] ?? null)
      })
      .catch((err) => {
        if (cancelled) return
        setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
    }
  }, [])

  // Live data branch — real public albums.
  if (galleries && galleries.length > 0 && featured) {
    const featuredCover =
      featured.cover_photos[0]?.large_url ?? featured.cover_photos[0]?.thumbnail_url ?? null
    const featuredPhotos: Photo[] = featured.sample_photos.map((p) => ({
      id: p.id,
      owner_id: featured.curator_id,
      album_id: featured.id,
      title: null,
      caption: null,
      description: null,
      original_url: p.large_url,
      large_url: p.large_url,
      thumbnail_url: p.thumbnail_url,
      width: p.width,
      height: p.height,
      exif_data: null,
      tags: [],
      visibility: 'public',
      view_count: 0,
      favorite_count: 0,
      comment_count: 0,
      uploaded_at: featured.updated_at,
    }))
    const otherGalleries = galleries.filter((g) => g.id !== featured.id)
    // "Selected frames" tiles open the bonded PhotoSwipe lightbox (full-screen,
    // swipeable, zoomable) instead of navigating away — the editorial viewing
    // surface this page exists for. The masonry's onSelect contract turns each
    // tile into a button carrying an accessible label.
    const openLightbox = (photoId: string): void => {
      const index = featuredPhotos.findIndex((p) => p.id === photoId)
      if (index < 0) return
      const p = featuredPhotos[index]
      try {
        requireProvider()
          .createGallery({
            items: featuredPhotos.map((ph) => ({
              src: ph.large_url || ph.original_url,
              thumbnail: ph.thumbnail_url,
              width: ph.width ?? 1600,
              height: ph.height ?? 1000,
              alt:
                ph.title ??
                t('galleries.lightboxAlt', {}, { defaultValue: 'Photograph from the gallery' }),
              caption: ph.title ?? undefined,
            })),
            startIndex: index,
            zoomable: true,
          })
          .open(index)
      } catch (_error) {
        // No gallery provider bonded (should not happen — the bond is wired in
        // bonds/index.ts) — fall back to the photo detail page.
        void navigate(`/photos/${p.id}`)
      }
    }
    return (
      <div
        className={cm.cn(
          cm.sp('px', 8),
          cm.sp('py', 8),
          cm.maxW('7xl'),
          cm.mxAuto,
          cm.spaceBetween(12, 'vertical'),
        )}
      >
        <header className={cm.spaceBetween(2, 'vertical')}>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('galleries.eyebrow', {}, { defaultValue: 'Editor-curated · weekly' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.lineHeight({ ratio: 1.05 }),
              cm.when({ from: 'md' }).textSize('5xl'),
            )}
            style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
          >
            {t('galleries.heading', {}, { defaultValue: 'Galleries' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.textColor('on-surface-variant'),
              cm.maxW('2xl'),
            )}
          >
            {t(
              'galleries.subheading',
              {},
              {
                defaultValue:
                  'Themed collections curated by photographers and editors. Long-form, slow-paced, and made to be looked at.',
              },
            )}
          </p>
        </header>

        <section
          className={cm.cn(
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.cornerRadius({ rem: 2 }),
            cm.textColor('white'),
            cm.shadow('2xl'),
            cm.shadowColor('on-surface', 10),
          )}
          style={{ background: COVER_GRADIENTS[0], minHeight: '320px' }}
          data-testid="galleries-featured"
        >
          {featuredCover && (
            <div className={cm.cn(cm.position('absolute'), cm.inset(0))} aria-hidden="true">
              <img
                src={featuredCover}
                alt=""
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.w('full'),
                  cm.h('full'),
                  cm.objectFit('cover'),
                  cm.opacity(50),
                )}
              />
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0),
                  cm.gradientDirection('t'),
                  cm.gradientFrom('black', 70),
                  cm.gradientVia('black', 30),
                  cm.gradientTo('transparent'),
                )}
              />
            </div>
          )}
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.zIndex(10),
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(12),
              cm.gap(8),
              cm.alignItems('center'),
              cm.sp('p', 8),
              cm.when({ from: 'md' }).sp('p', 12),
              cm.minH({ px: 320 }),
            )}
          >
            <div
              className={cm.cn(
                cm.when({ from: 'lg' }).columnSpan(7),
                cm.spaceBetween(5, 'vertical'),
              )}
            >
              <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
                <span
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1),
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.bgColor('surface', 20),
                    cm.backdropBlur('md'),
                  )}
                >
                  {t('galleries.featuredPill', {}, { defaultValue: "Editor's gallery" })}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('white', 80),
                  )}
                >
                  {t(
                    'galleries.featuredCurator',
                    { curator: featured.curator },
                    { defaultValue: 'curated by {{curator}}' },
                  )}
                </span>
              </div>
              <h2
                className={cm.cn(
                  cm.textSize('4xl'),
                  cm.when({ from: 'md' }).textSize('5xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.lineHeight({ ratio: 1.05 }),
                )}
                style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
              >
                {featured.title}
              </h2>
              {featured.description && (
                <p
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.when({ from: 'md' }).textSize('lg'),
                    cm.textColor('white', 85),
                    cm.lineHeight('relaxed'),
                    cm.maxW('xl'),
                  )}
                >
                  {featured.description}
                </p>
              )}
              <div className={cm.cn(cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }))}>
                <Link
                  to={`/albums/${featured.id}`}
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('px', 7),
                    cm.sp('py', 3.5),
                    cm.fontWeight('semibold'),
                    cm.textSize({ px: 15 }),
                    cm.bgColor('surface'),
                    cm.textColor('on-surface'),
                    cm.cornerRadius('full'),
                    cm.when({ on: 'hover' }).bgColor('surface', 90),
                    cm.transition('colors'),
                    cm.shadow('lg'),
                    cm.shadowColor('black', 10),
                  )}
                  data-testid="galleries-featured-open"
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                    collections
                  </span>
                  {t('galleries.openGalleryCta', {}, { defaultValue: 'Open the gallery' })}
                </Link>
                <span
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.fontFamily('mono'),
                    cm.tabularNumbers,
                    cm.textColor('white', 80),
                  )}
                >
                  {t(
                    'galleries.featuredCount',
                    { count: featured.photo_count },
                    { defaultValue: '{{count}} frames inside' },
                  )}
                </span>
              </div>
            </div>
            <div className={cm.when({ from: 'lg' }).columnSpan(5)}>
              <div
                className={cm.cn(
                  cm.display('grid'),
                  cm.gridColumns(2),
                  cm.gap(2),
                  cm.sp('p', 3),
                  cm.cornerRadius('3xl'),
                  cm.bgColor('surface', 10),
                  cm.backdropBlur('sm'),
                )}
              >
                {featured.cover_photos.slice(0, 4).map((p) => (
                  <div
                    key={p.id}
                    className={cm.cn(
                      cm.aspectRatio('square'),
                      cm.cornerRadius('xl'),
                      cm.overflow('hidden'),
                    )}
                  >
                    <img
                      src={p.thumbnail_url || p.large_url}
                      alt=""
                      className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                    />
                  </div>
                ))}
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
              {t('galleries.featuredFramesEyebrow', {}, { defaultValue: 'A taste from inside' })}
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
              {t(
                'galleries.featuredFramesHeading',
                { title: featured.title },
                { defaultValue: 'Selected frames from "{{title}}"' },
              )}
            </h2>
          </header>
          <PhotoMasonry photos={featuredPhotos} onSelect={openLightbox} />
        </section>

        {otherGalleries.length > 0 && (
          <section data-testid="galleries-more" className={cm.spaceBetween(4, 'vertical')}>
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
                {t('galleries.moreEyebrow', {}, { defaultValue: 'More from the curators' })}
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
                {t('galleries.moreHeading', {}, { defaultValue: 'Recent galleries' })}
              </h2>
            </header>
            <div className={cm.cn(cm.grid({ cols: 12, gap: 'md' }))}>
              {otherGalleries.map((g) => (
                <Link
                  key={g.id}
                  to={`/albums/${g.id}`}
                  className={cm.cn(
                    cm.columnSpan(12),
                    cm.when({ from: 'md' }).columnSpan(6),
                    cm.when({ from: 'lg' }).columnSpan(4),
                    'group',
                    cm.cornerRadius('2xl'),
                    cm.overflow('hidden'),
                    cm.bgColor('surface-container-lowest'),
                    cm.shadow('sm'),
                    cm.when({ on: 'hover' }).shadow('lg'),
                    cm.transition('shadow'),
                  )}
                  data-testid={`galleries-card-${g.id}`}
                >
                  <div
                    className={cm.cn(
                      cm.position('relative'),
                      cm.aspectRatio([16, 9]),
                      cm.bgColor('surface-container'),
                    )}
                  >
                    {g.cover_photos[0] && (
                      <img
                        src={g.cover_photos[0].thumbnail_url || g.cover_photos[0].large_url}
                        alt=""
                        className={cm.cn(
                          cm.position('absolute'),
                          cm.inset(0),
                          cm.w('full'),
                          cm.h('full'),
                          cm.objectFit('cover'),
                          cm.when({ group: 'hover' }).scale(105),
                          cm.transition('transform'),
                        )}
                      />
                    )}
                  </div>
                  <div className={cm.cn(cm.sp('p', 5), cm.spaceBetween(2, 'vertical'))}>
                    <p
                      className={cm.cn(
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('primary'),
                      )}
                    >
                      {t(
                        'galleries.curatedBy',
                        { curator: g.curator },
                        { defaultValue: 'curated by {{curator}}' },
                      )}
                    </p>
                    <h3
                      className={cm.cn(
                        cm.textSize('lg'),
                        cm.fontWeight('extrabold'),
                        cm.letterSpacing('tight'),
                      )}
                      style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
                    >
                      {g.title}
                    </h3>
                    {g.description && (
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.textColor('on-surface-variant'),
                          cm.lineClamp(2),
                        )}
                      >
                        {g.description}
                      </p>
                    )}
                    <p
                      className={cm.cn(
                        cm.textSize({ px: 11 }),
                        cm.fontFamily('mono'),
                        cm.tabularNumbers,
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(
                        'galleries.frameCount',
                        { count: g.photo_count },
                        { defaultValue: '{{count}} photographs' },
                      )}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    )
  }

  // Empty / error / loading branch — fall back to sample marketing data
  // so the page still demonstrates the gallery concept. CTAs link to
  // /albums (the real index of public albums) so a click always goes
  // somewhere useful.
  const featuredSample = SAMPLE_GALLERIES.find((g) => g.is_featured) ?? SAMPLE_GALLERIES[0]
  const featuredSamplePhotos = SAMPLE_PHOTOS.slice(0, 6)
  const otherSamples = SAMPLE_GALLERIES.filter((g) => g.id !== featuredSample.id)

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('7xl'),
        cm.mxAuto,
        cm.spaceBetween(12, 'vertical'),
      )}
    >
      <header className={cm.spaceBetween(2, 'vertical')}>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('galleries.eyebrow', {}, { defaultValue: 'Editor-curated · weekly' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.lineHeight({ ratio: 1.05 }),
            cm.when({ from: 'md' }).textSize('5xl'),
          )}
          style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
        >
          {t('galleries.heading', {}, { defaultValue: 'Galleries' })}
        </h1>
        <p
          className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'), cm.maxW('2xl'))}
        >
          {t(
            'galleries.subheading',
            {},
            {
              defaultValue:
                'Themed collections curated by photographers and editors. Long-form, slow-paced, and made to be looked at.',
            },
          )}
        </p>
      </header>

      {error && (
        <p
          className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
          role="alert"
          data-testid="galleries-error"
        >
          {error}
        </p>
      )}
      {!error && galleries === null && (
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.italic,
            cm.sp('py', 12),
            cm.textAlign('center'),
          )}
          data-testid="galleries-loading"
        >
          {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
        </p>
      )}
      {galleries !== null && galleries.length === 0 && (
        <div
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.bgColor('surface-container-lowest'),
            cm.sp('p', 6),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
          data-testid="galleries-empty"
        >
          {t(
            'galleries.emptyNotice',
            {},
            {
              defaultValue:
                "No public album galleries yet. Make one of your own albums public from /albums and it'll appear here as a gallery.",
            },
          )}{' '}
          <Link
            to="/albums"
            className={cm.cn(
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('galleries.emptyCta', {}, { defaultValue: 'Open Albums' })}
          </Link>
        </div>
      )}

      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textColor('white'),
          cm.shadow('2xl'),
          cm.shadowColor('on-surface', 10),
        )}
        style={{ background: COVER_GRADIENTS[0], minHeight: '320px' }}
        data-testid="galleries-marketing-featured"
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
            cm.position('relative'),
            cm.zIndex(10),
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(12),
            cm.gap(8),
            cm.alignItems('center'),
            cm.sp('p', 8),
            cm.when({ from: 'md' }).sp('p', 12),
            cm.minH({ px: 320 }),
          )}
        >
          <div
            className={cm.cn(cm.when({ from: 'lg' }).columnSpan(7), cm.spaceBetween(5, 'vertical'))}
          >
            <div className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
              <span
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('surface', 20),
                  cm.backdropBlur('md'),
                )}
              >
                {t('galleries.samplePill', {}, { defaultValue: 'Sample · how galleries look' })}
              </span>
              <span
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('white', 80),
                )}
              >
                {t(
                  'galleries.featuredCurator',
                  { curator: featuredSample.curator },
                  { defaultValue: 'curated by {{curator}}' },
                )}
              </span>
            </div>
            <h2
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.lineHeight({ ratio: 1.05 }),
              )}
              style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
            >
              {featuredSample.title}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('base'),
                cm.when({ from: 'md' }).textSize('lg'),
                cm.textColor('white', 85),
                cm.lineHeight('relaxed'),
                cm.maxW('xl'),
              )}
            >
              {featuredSample.description}
            </p>
            <div className={cm.cn(cm.flex({ align: 'center', gap: 'md', wrap: 'wrap' }))}>
              <Link
                to="/albums"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('px', 7),
                  cm.sp('py', 3.5),
                  cm.fontWeight('semibold'),
                  cm.textSize({ px: 15 }),
                  cm.bgColor('surface'),
                  cm.textColor('on-surface'),
                  cm.cornerRadius('full'),
                  cm.when({ on: 'hover' }).bgColor('surface', 90),
                  cm.transition('colors'),
                  cm.shadow('lg'),
                  cm.shadowColor('black', 10),
                )}
                data-testid="galleries-marketing-cta"
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  collections
                </span>
                {t('galleries.startYourGallery', {}, { defaultValue: 'Start your own album' })}
              </Link>
              <span
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontFamily('mono'),
                  cm.tabularNumbers,
                  cm.textColor('white', 80),
                )}
              >
                {t(
                  'galleries.featuredCount',
                  { count: featuredSample.photo_count },
                  { defaultValue: '{{count}} frames inside' },
                )}
              </span>
            </div>
          </div>
          <div className={cm.when({ from: 'lg' }).columnSpan(5)}>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(2),
                cm.gap(2),
                cm.sp('p', 3),
                cm.cornerRadius('3xl'),
                cm.bgColor('surface', 10),
                cm.backdropBlur('sm'),
              )}
            >
              {featuredSample.cover_indices.map((idx, i) => (
                <div
                  key={i}
                  className={cm.cn(
                    cm.aspectRatio('square'),
                    cm.cornerRadius('xl'),
                    cm.overflow('hidden'),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                  )}
                  style={{ background: COVER_GRADIENTS[idx % COVER_GRADIENTS.length] }}
                  aria-hidden="true"
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize({ px: 40 }),
                      cm.textColor('white', 40),
                    )}
                  >
                    image
                  </span>
                </div>
              ))}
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
            {t('galleries.featuredFramesEyebrow', {}, { defaultValue: 'A taste from inside' })}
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
            {t(
              'galleries.featuredFramesHeading',
              { title: featuredSample.title },
              { defaultValue: 'Selected frames from "{{title}}"' },
            )}
          </h2>
        </header>
        {/* Sample photo ids don't exist in the real catalog — route tile
            clicks to the real Albums index instead of a 404ing detail page. */}
        <PhotoMasonry photos={featuredSamplePhotos} buildHref={() => '/albums'} />
      </section>

      <GalleryFeatureRow
        galleries={otherSamples}
        eyebrow={t('galleries.moreEyebrow', {}, { defaultValue: 'More from the curators' })}
        title={t('galleries.moreHeading', {}, { defaultValue: 'Recent galleries' })}
        seeAllHref="/albums"
        buildCardHref={() => '/albums'}
      />
    </div>
  )
}
