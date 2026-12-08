import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Show {
  id: string
  title: string
  publisher?: string
  description?: string
  cover_index: number
  category: string
  episodes_count?: number
  episode_count?: number
  rating?: number
  featured?: boolean
  trending?: boolean
  subscribed?: boolean
}

interface FeaturedShowsRowProps {
  shows: Show[]
  /** Section heading. */
  title: string
  /** Optional href for the "See all" anchor. */
  seeAllHref?: string
  /** Limit cards rendered. Defaults to 4. */
  limit?: number
}

/** Cover-art gradient token (defined in theme.css, `cover_index` is 0..11). */
const coverBackground = (index: number): string => `var(--color-cover-${index % 12})`

/**
 * Wide editorial row with horizontal cover-art tiles + 2-line
 * description, used for "Featured" and "Trending" sections on Discover
 * and Landing. Translated from blog's FeaturedPostsSection / online-store
 * StorefrontTrendingSection.
 */
export function FeaturedShowsRow({ shows, title, seeAllHref, limit = 4 }: FeaturedShowsRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const visible = shows.slice(0, limit)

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
              cm.display('inline-block'),
              cm.sp('py', 1.5),
            )}
          >
            {t('featuredShowsRow.seeAll', {}, { defaultValue: 'See all →' })}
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
        {visible.map((show) => {
          const gradient = coverBackground(show.cover_index)
          return (
            <Link
              key={show.id}
              to={`/shows/${show.id}`}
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
                  graphic_eq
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
                  {show.publisher ?? ''}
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
                  {show.title}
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
                  {show.description ?? ''}
                </p>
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
                  {typeof show.rating === 'number' && (
                    <>
                      <span
                        className={cm.cn(
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.gap(0.5),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textSize({ px: 12 }),
                            cm.textColor('warning'),
                          )}
                          aria-hidden="true"
                        >
                          star
                        </span>
                        <span className={cm.cn(cm.fontWeight('semibold'), cm.tabularNumbers)}>
                          {show.rating.toFixed(1)}
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span className={cm.tabularNumbers}>
                    {t(
                      'showGrid.episodesCount',
                      { count: show.episodes_count ?? show.episode_count ?? 0 },
                      { defaultValue: '{{count}} eps' },
                    )}
                  </span>
                </div>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
