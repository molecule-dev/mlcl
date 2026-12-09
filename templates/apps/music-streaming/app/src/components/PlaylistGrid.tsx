import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface Playlist {
  id: string
  title: string
  description: string
  cover_index: number
  track_count: number
  duration_minutes?: number
  category?: string
  created_by?: string
}

interface PlaylistGridProps {
  playlists: Playlist[]
  /** Limit number of cards rendered. */
  limit?: number
  /** Optional pinned trending highlight on the first card. */
  trendingId?: string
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

const CATEGORY_DEFAULT_LABEL: Record<string, string> = {
  made_for_you: 'Made for you',
  recently_played: 'Recently played',
  featured: 'Featured',
  mood: 'Mood',
}

/**
 * Cover-art grid with editorial cards — gradient cover with the
 * `library_music` glyph, title in tight tracking, byline, track count
 * meta strip, and a hover play overlay disk.
 *
 * Translated from podcast's ShowGrid.tsx, swapping the `graphic_eq`
 * cover glyph for `library_music` and using playlist-specific
 * metadata (creator, track count).
 */
export function PlaylistGrid({ playlists, limit, trendingId }: PlaylistGridProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const visible = typeof limit === 'number' ? playlists.slice(0, limit) : playlists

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
        {t('playlistGrid.empty', {}, { defaultValue: 'No playlists in this section yet.' })}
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
      {visible.map((p) => {
        const gradient = COVER_GRADIENTS[p.cover_index % COVER_GRADIENTS.length]
        const isTrending = trendingId === p.id
        return (
          <Link
            key={p.id}
            to={`/playlists/${p.id}`}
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
                    cm.textSize({ px: 64 }),
                    cm.textColor('white', 40),
                    cm.when({ group: 'hover' }).scale(110),
                    cm.transition('transform'),
                  )}
                >
                  library_music
                </span>
                {isTrending && (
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
                    {t('playlistGrid.trendingBadge', {}, { defaultValue: 'Trending' })}
                  </span>
                )}
                {p.category && CATEGORY_DEFAULT_LABEL[p.category] && (
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('top', 2),
                      cm.offset('right', 2),
                      cm.sp('px', 2),
                      cm.sp('py', 0.5),
                      cm.cornerRadius('full'),
                      cm.textSize({ px: 9 }),
                      cm.fontWeight('black'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.bgColor('surface', 85),
                      cm.textColor('on-surface'),
                      cm.shadow(),
                    )}
                  >
                    {t(
                      `playlistGrid.category.${p.category}`,
                      {},
                      { defaultValue: CATEGORY_DEFAULT_LABEL[p.category] },
                    )}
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
                    cm.justifyContent('end'),
                    cm.sp('pb', 3),
                    cm.sp('pr', 3),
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
            <div className={cm.cn(cm.sp('mt', 3))}>
              {p.created_by && (
                <p
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {p.created_by}
                </p>
              )}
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
                {p.title}
              </h3>
              {p.description && (
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.lineClamp(2),
                    cm.sp('mt', 1),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {p.description}
                </p>
              )}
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
                <span className={cm.tabularNumbers}>
                  {t(
                    'playlistGrid.tracksCount',
                    { count: p.track_count },
                    { defaultValue: '{{count}} tracks' },
                  )}
                </span>
                {typeof p.duration_minutes === 'number' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className={cm.tabularNumbers}>
                      {t(
                        'playlistGrid.minutesCount',
                        { mins: p.duration_minutes },
                        { defaultValue: '{{mins}} min' },
                      )}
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
