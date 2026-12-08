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
  unplayed_count?: number
}

interface ShowGridProps {
  shows: Show[]
  /** Limit number of cards rendered. */
  limit?: number
}

/** Cover-art gradient token (defined in theme.css, `cover_index` is 0..11). */
const coverBackground = (index: number): string => `var(--color-cover-${index % 12})`

const CATEGORY_LABEL: Record<string, string> = {
  news: 'News',
  tech: 'Tech',
  business: 'Business',
  comedy: 'Comedy',
  culture: 'Culture',
  science: 'Science',
  health: 'Health',
  true_crime: 'True Crime',
}

/**
 * Cover-art grid with editorial cards — large gradient cover, title in
 * tight tracking, publisher byline, episode count + rating + subscribed
 * pill in the meta strip. Hover lift + shadow. Translated from blog's
 * FeaturedPostsSection / online-store ProductCard pattern.
 */
export function ShowGrid({ shows, limit }: ShowGridProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const visible = typeof limit === 'number' ? shows.slice(0, limit) : shows

  if (visible.length === 0) {
    return (
      <p
        className={cm.cn(
          cm.sp('py', 12),
          cm.textCenter,
          cm.textColor('on-surface-variant'),
          cm.textSize('sm'),
        )}
      >
        {t('showGrid.empty', {}, { defaultValue: 'No shows in this category yet.' })}
      </p>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.grid({ gap: 'lg' }),
        cm.gridColumns(2),
        cm.when({ from: 'sm' }).gridColumns(3),
        cm.when({ from: 'lg' }).gridColumns(4),
        cm.when({ from: 'xl' }).gridColumns(5),
      )}
    >
      {visible.map((show) => {
        const gradient = coverBackground(show.cover_index)
        return (
          <Link
            key={show.id}
            to={`/shows/${show.id}`}
            className={cm.cn('group', cm.display('block'))}
          >
            <div className={cm.position('relative')}>
              <div
                className={cm.cn(
                  cm.aspectRatio('square'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('md'),
                  cm.when({ group: 'hover' }).shadow('2xl'),
                  cm.when({ group: 'hover' }).shadowColor('on-surface', 15),
                  cm.transition('all'),
                  cm.overflow('hidden'),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.position('relative'),
                )}
                style={{ background: gradient }}
                aria-hidden="true"
              >
                <span
                  className={cm.cn(
                    cm.iconGlyphFont,
                    cm.textSize({ px: 72 }),
                    cm.textColor('white', 40),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                  )}
                >
                  graphic_eq
                </span>
                {show.subscribed && (show.unplayed_count ?? 0) > 0 && (
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 2),
                      cm.offset('right', 2),
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('full'),
                      cm.textSize({ px: 10 }),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                      cm.bgColor('surface'),
                      cm.textColor('on-surface'),
                      cm.shadow('md'),
                    )}
                  >
                    {t(
                      'common.countNew',
                      { count: show.unplayed_count ?? 0 },
                      { defaultValue: '{{count}} new' },
                    )}
                  </span>
                )}
                {show.trending && (
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 2),
                      cm.offset('left', 2),
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('full'),
                      cm.textSize({ px: 9 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.bgColor('foreground', 40),
                      cm.backdropBlur('md'),
                      cm.textColor('white'),
                    )}
                  >
                    {t('showGrid.trendingBadge', {}, { defaultValue: 'Trending' })}
                  </span>
                )}
                <div
                  className={cm.cn(
                    cm.position('absolute'),
                    cm.inset(0, 'x'),
                    cm.offset('bottom', 0),
                    cm.h(16),
                    cm.gradientDirection('t'),
                    cm.gradientFrom('black', 40),
                    cm.gradientTo('transparent'),
                    cm.opacity(0),
                    cm.when({ group: 'hover' }).opacity(100),
                    cm.transition('opacity'),
                    cm.display('flex'),
                    cm.alignItems('end'),
                    cm.justifyContent('center'),
                    cm.sp('pb', 3),
                  )}
                >
                  <div
                    className={cm.cn(
                      cm.w(12),
                      cm.h(12),
                      cm.cornerRadius('full'),
                      cm.bgColor('surface'),
                      cm.shadow('lg'),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize({ px: 28 }),
                        cm.textColor('on-surface'),
                      )}
                    >
                      play_arrow
                    </span>
                  </div>
                </div>
              </div>
            </div>
            <div className={cm.sp('mt', 3)}>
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
                  `discover.category.${show.category}`,
                  {},
                  { defaultValue: CATEGORY_LABEL[show.category] ?? show.category },
                )}
              </p>
              <h3
                className={cm.cn(
                  cm.textSize('sm'),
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
                  cm.textTruncate,
                  cm.sp('mt', 0.5),
                )}
              >
                {show.publisher ?? ''}
              </p>
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.sp('mt', 1.5),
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
                {show.subscribed && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className={cm.cn(cm.textColor('primary'), cm.fontWeight('bold'))}>
                      {t('showGrid.subscribedLabel', {}, { defaultValue: 'Subscribed' })}
                    </span>
                  </>
                )}
              </div>
            </div>
          </Link>
        )
      })}
    </div>
  )
}
