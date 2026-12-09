import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Album {
  id: string
  title: string
  artist: string
  artist_id: string
  year: number
  cover_index: number
  track_count: number
  duration_minutes?: number
  description?: string
  label?: string
}

interface FeaturedAlbumsRowProps {
  albums: Album[]
  /** Section heading. */
  title: string
  /** Optional href for the "See all" anchor. */
  seeAllHref?: string
  /** Limit cards rendered. Defaults to 4. */
  limit?: number
}

const COVER_GRADIENTS = [
  'linear-gradient(135deg, #10b981 0%, #059669 100%)',
  'linear-gradient(135deg, #f59e0b 0%, #ea580c 100%)',
  'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
  'linear-gradient(135deg, #ec4899 0%, #be185d 100%)',
  'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)',
  'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
  'linear-gradient(135deg, #1e1b4b 0%, #c026d3 100%)',
]

/**
 * Wide editorial row with horizontal cover-art tiles + 2-line album
 * description, used for "Featured albums" / "New releases" sections on
 * Home and Library. Translated from podcast's FeaturedShowsRow.tsx.
 */
export function FeaturedAlbumsRow({
  albums,
  title,
  seeAllHref,
  limit = 4,
}: FeaturedAlbumsRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const visible = albums.slice(0, limit)

  if (visible.length === 0) return null

  return (
    <section>
      <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
        <h2
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {title}
        </h2>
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
            {t('featuredAlbumsRow.seeAll', {}, { defaultValue: 'See all →' })}
          </Link>
        )}
      </div>
      <div
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'md' }).gridColumns(2),
          cm.sp('mt', 4),
        )}
      >
        {visible.map((album) => {
          const gradient = COVER_GRADIENTS[album.cover_index % COVER_GRADIENTS.length]
          return (
            <Link
              key={album.id}
              to={`/albums/${album.id}`}
              className={cm.cn(
                'group',
                cm.display('flex'),
                cm.gap(4),
                cm.sp('p', 4),
                cm.cornerRadius('2xl'),
                cm.bgColor('surface-container-lowest'),
                cm.when({ on: 'hover' }).shadow('2xl'),
                cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
                cm.transition('all'),
              )}
            >
              <div
                className={cm.cn(
                  cm.w(28),
                  cm.h(28),
                  cm.cornerRadius('xl'),
                  cm.flexShrink(0),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.position('relative'),
                  cm.overflow('hidden'),
                )}
                style={{ background: gradient }}
                aria-hidden="true"
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 44 }),
                    cm.textColor('white', 40),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                  )}
                >
                  album
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.flex1,
                  cm.minW(0),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.justifyContent('center'),
                )}
              >
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {album.artist}
                </p>
                <h3
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('extrabold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                    cm.lineClamp(1),
                    cm.sp('mt', 0.5),
                    cm.when({ group: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {album.title}
                </h3>
                {album.description && (
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.lineClamp(2),
                      cm.sp('mt', 1),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {album.description}
                  </p>
                )}
                <div
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.sp('mt', 2),
                    cm.textSize({ px: 11 }),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span className={cm.tabularNumbers}>{album.year}</span>
                  <span aria-hidden="true">·</span>
                  <span className={cm.tabularNumbers}>
                    {t(
                      'featuredAlbumsRow.tracksCount',
                      { count: album.track_count },
                      { defaultValue: '{{count}} tracks' },
                    )}
                  </span>
                  {album.label && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className={cm.textTruncate}>{album.label}</span>
                    </>
                  )}
                </div>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
