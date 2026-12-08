import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { PhotoMasonry } from '../components/PhotoMasonry.js'
import { listPhotos, type Photo } from '../lib/api.js'

const TAG_FILTERS = [
  { key: 'all', defaultLabel: 'All', match: null },
  { key: 'landscape', defaultLabel: 'Landscape', match: 'landscape' },
  { key: 'portrait', defaultLabel: 'Portrait', match: 'portrait' },
  { key: 'street', defaultLabel: 'Street', match: 'street' },
  { key: 'nature', defaultLabel: 'Nature', match: 'nature' },
  { key: 'documentary', defaultLabel: 'Documentary', match: 'documentary' },
  { key: 'cityscape', defaultLabel: 'Cityscape', match: 'cityscape' },
] as const

type TagKey = (typeof TAG_FILTERS)[number]['key']

export function Explore() {
  const cm = getClassMap()
  const { t } = useTranslation()

  const listRoute = useListRoute({ filters: { tag: {} } })
  const tagParam = listRoute.filters.tag
  const activeTag: TagKey = TAG_FILTERS.some((filter) => filter.key === tagParam)
    ? (tagParam as TagKey)
    : 'all'
  const [photos, setPhotos] = useState<Photo[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setError(null)
    setPhotos(null)
    const tag = TAG_FILTERS.find((f) => f.key === activeTag)?.match ?? undefined
    listPhotos({ tag, limit: 60 })
      .then((data) => {
        if (!cancelled) setPhotos(data)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err))
      })
    return () => {
      cancelled = true
    }
  }, [activeTag])

  const heroPhoto = useMemo(() => {
    if (!photos || photos.length === 0) return null
    return [...photos].sort((a, b) => (b.favorite_count ?? 0) - (a.favorite_count ?? 0))[0]
  }, [photos])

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
          {t('explore.eyebrow', { app: APP_NAME }, { defaultValue: 'Today on {{app}}' })}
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
          {t('explore.heading', {}, { defaultValue: 'Explore' })}
        </h1>
        <p
          className={cm.cn(cm.textSize('base'), cm.textColor('on-surface-variant'), cm.maxW('xl'))}
        >
          {t(
            'explore.subheading',
            {},
            {
              defaultValue: 'A masonry of new public photographs from the community.',
            },
          )}
        </p>
      </header>

      {heroPhoto && (
        <Link
          to={`/photos/${heroPhoto.id}`}
          className={cm.cn(
            cm.display('block'),
            cm.position('relative'),
            cm.overflow('hidden'),
            cm.cornerRadius('3xl'),
            cm.shadow('xl'),
            cm.shadowColor('on-surface', 10),
          )}
          data-testid="explore-hero"
        >
          <div className={cm.cn(cm.aspectRatio([16, 8]), cm.bgColor('surface-container-low'))}>
            <img
              src={heroPhoto.large_url || heroPhoto.thumbnail_url}
              alt={
                heroPhoto.title ?? t('explore.heroAlt', {}, { defaultValue: 'Featured photograph' })
              }
              className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
            />
          </div>
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.gradientDirection('t'),
              cm.gradientFrom('black', 70),
              cm.gradientVia('black', 20),
              cm.gradientTo('transparent'),
            )}
          />
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('bottom', 0),
              cm.offset('left', 0),
              cm.offset('right', 0),
              cm.sp('p', 6),
              cm.when({ from: 'md' }).sp('p', 10),
              cm.textColor('white'),
              cm.spaceBetween(2, 'vertical'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 80),
              )}
            >
              {t('explore.heroEyebrow', {}, { defaultValue: 'Most loved right now' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('2xl'),
                cm.when({ from: 'md' }).textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
              style={{ fontFamily: 'Playfair Display, Georgia, serif' }}
            >
              {heroPhoto.title || t('status.untitled', {}, { defaultValue: 'Untitled' })}
            </h2>
            {heroPhoto.caption && (
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.when({ from: 'md' }).textSize('base'),
                  cm.textColor('white', 85),
                  cm.maxW('2xl'),
                )}
              >
                {heroPhoto.caption}
              </p>
            )}
          </div>
        </Link>
      )}

      <section className={cm.spaceBetween(5, 'vertical')}>
        <header
          className={cm.cn(
            cm.flex({ align: 'baseline', justify: 'between', wrap: 'wrap', gap: 'md' }),
          )}
        >
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('explore.streamEyebrow', {}, { defaultValue: 'Latest frames' })}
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
              {t('explore.streamHeading', {}, { defaultValue: 'In the stream' })}
            </h2>
          </div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.tabularNumbers,
            )}
            data-testid="explore-count"
          >
            {t(
              'explore.totalCount',
              { count: photos?.length ?? 0 },
              { defaultValue: '{{count}} photographs' },
            )}
          </p>
        </header>

        <ul className={cm.cn(cm.display('flex'), cm.flexWrap('wrap'), cm.gap(2))}>
          {TAG_FILTERS.map((tag) => {
            const isActive = activeTag === tag.key
            return (
              <li key={tag.key}>
                <button
                  type="button"
                  onClick={() => listRoute.setFilters({ tag: tag.match ?? undefined })}
                  aria-pressed={isActive}
                  data-testid={`explore-tag-${tag.key}`}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 1.5),
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('black'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.transition('colors'),
                    isActive
                      ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.shadow())
                      : cm.cn(
                          cm.bgColor('surface-container-lowest'),
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                          cm.when({ on: 'hover' }).textColor('on-surface'),
                        ),
                  )}
                >
                  {t(`explore.tag.${tag.key}`, {}, { defaultValue: tag.defaultLabel })}
                </button>
              </li>
            )
          })}
        </ul>

        {error && (
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}
            role="alert"
            data-testid="explore-error"
          >
            {error}
          </p>
        )}
        {photos === null ? (
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.italic,
              cm.sp('py', 12),
              cm.textAlign('center'),
            )}
            data-testid="explore-loading"
          >
            {t('common.loading', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : (
          <PhotoMasonry
            photos={photos}
            emptyMessage={t(
              'explore.empty',
              {},
              {
                defaultValue: 'No public photographs yet — upload one to get started.',
              },
            )}
          />
        )}
      </section>
    </div>
  )
}
