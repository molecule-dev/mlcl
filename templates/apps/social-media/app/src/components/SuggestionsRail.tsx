import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import {
  fmtCount,
  type SampleHashtag,
  type SampleSuggestion,
  vividGradient,
} from '../lib/sample-feed.js'

interface SuggestionsRailProps {
  suggestions: SampleSuggestion[]
  hashtags: SampleHashtag[]
  /** Optional: extra className applied to the outer aside (e.g. sticky offsets). */
  className?: string
  /** Optional follow handler — called with the suggested author's id. */
  onFollow?: (userId: string) => void
  /** Set of author ids already followed by the viewer (renders as "Following"). */
  followingIds?: ReadonlySet<string>
}

/**
 * Right-rail companion column — Suggestions for you (avatar, handle,
 * mutual count, Follow chip) + Trending hashtags (uppercase eyebrow,
 * 5xl post count, delta percentage). Used by Feed + Explore.
 *
 * Translated from photo-sharing's GalleryFeatureRow.tsx — kept the
 * editorial typography and inset accent bar treatment but
 * collapsed into a single sticky column suited to the 320px sidebar
 * width DESIGN.md spec'd.
 */
export function SuggestionsRail({
  suggestions,
  hashtags,
  className,
  onFollow,
  followingIds,
}: SuggestionsRailProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <aside className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }), className)}>
      <section
        className={cm.cn(
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.shadow('sm'),
          cm.overflow('hidden'),
        )}
      >
        <header
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('pt', 5),
            cm.sp('pb', 3),
            cm.flex({ align: 'center', justify: 'between' }),
          )}
        >
          <div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {t('suggestionsRail.eyebrow', {}, { defaultValue: 'For you' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.sp('mt', 0.5),
              )}
            >
              {t('suggestionsRail.heading', {}, { defaultValue: 'Creators to follow' })}
            </h2>
          </div>
          <Link
            to="/explore"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            {t('suggestionsRail.seeAll', {}, { defaultValue: 'See all' })}
          </Link>
        </header>
        <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
          {suggestions.map((s) => (
            <li
              key={s.author.id}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
              )}
            >
              <Link
                to={`/profile/${s.author.handle}`}
                className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0), 'group')}
              >
                <span
                  className={cm.cn(
                    cm.display('inline-flex'),
                    cm.flexShrink(0),
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('full'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.textColor('white'),
                    cm.fontWeight('extrabold'),
                    cm.textSize('base'),
                    cm.shadow('sm'),
                  )}
                  style={{ background: vividGradient(s.author.cover_index) }}
                  aria-hidden="true"
                >
                  {s.author.display_name.charAt(0)}
                </span>
                <span className={cm.cn(cm.minW(0))}>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                      cm.when({ group: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    <span className={cm.cn(cm.textTruncate)}>@{s.author.handle}</span>
                    {s.author.is_verified && (
                      <span
                        className={cm.cn(
                          cm.iconGlyphFont,
                          cm.textSize({ px: 14 }),
                          cm.textColor('blue-500'),
                        )}
                        style={{ fontVariationSettings: "'FILL' 1" }}
                        aria-hidden="true"
                      >
                        verified
                      </span>
                    )}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.textTruncate,
                      cm.display('block'),
                    )}
                  >
                    {s.reason}
                  </span>
                </span>
              </Link>
              {(() => {
                const isFollowing = followingIds?.has(s.author.id) ?? false
                return (
                  <button
                    type="button"
                    onClick={() => onFollow?.(s.author.id)}
                    disabled={!onFollow || isFollowing}
                    data-testid={`suggestion-follow-${s.author.handle}`}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.h(8),
                      cm.cornerRadius('full'),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.transition('colors'),
                      cm.flexShrink(0),
                      isFollowing
                        ? cm.cn(
                            cm.bgColor('surface-container'),
                            cm.borderWidth(),
                            cm.borderColor('outline-variant'),
                            cm.textColor('on-surface-variant'),
                          )
                        : cm.cn(
                            cm.bgColor('primary'),
                            cm.textColor('on-primary'),
                            cm.when({ on: 'hover' }).bgColor('primary', 90),
                            cm.when({ on: 'disabled' }).opacity(50),
                          ),
                    )}
                  >
                    {isFollowing
                      ? t('common.following', {}, { defaultValue: 'Following' })
                      : t('common.follow', {}, { defaultValue: 'Follow' })}
                  </button>
                )
              })()}
            </li>
          ))}
        </ul>
      </section>

      <section
        className={cm.cn(
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.shadow('sm'),
          cm.overflow('hidden'),
        )}
      >
        <header className={cm.cn(cm.sp('px', 5), cm.sp('pt', 5), cm.sp('pb', 3))}>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('suggestionsRail.trendingEyebrow', {}, { defaultValue: 'Trending' })}
          </p>
          <h2
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.sp('mt', 0.5),
            )}
          >
            {t('suggestionsRail.trendingHeading', {}, { defaultValue: 'Hashtags surging now' })}
          </h2>
        </header>
        <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
          {hashtags.map((h) => (
            <li
              key={h.tag}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 3),
                cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
              )}
            >
              <Link to={`/search?q=%23${h.tag}`} className={cm.cn(cm.minW(0), 'group')}>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('extrabold'),
                    cm.textColor('on-surface'),
                    cm.when({ group: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                    cm.display('block'),
                    cm.textTruncate,
                  )}
                >
                  #{h.tag}
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.tabularNumbers,
                  )}
                >
                  {t(
                    'suggestionsRail.postCount',
                    { count: fmtCount(h.post_count) },
                    {
                      defaultValue: '{{count}} posts',
                    },
                  )}
                </span>
              </Link>
              <span
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.sp('px', 2),
                  cm.sp('py', 0.5),
                  cm.cornerRadius('full'),
                  cm.textSize({ px: 10 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('primary', 10),
                  cm.textColor('primary'),
                  cm.tabularNumbers,
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))}
                  aria-hidden="true"
                >
                  trending_up
                </span>
                +{h.delta_pct}%
              </span>
            </li>
          ))}
        </ul>
      </section>
    </aside>
  )
}
