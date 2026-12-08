import { useCallback, useState } from 'react'
import { Link } from 'react-router'

import { error as logError } from '@molecule/app-logger'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { useExplorePosts, useSuggestions, useTrendingHashtags } from '../lib/api.js'
import { fmtCount, vividGradient } from '../lib/sample-feed.js'

const ASPECT_CLASSES = {
  get tall() {
    return getClassMap().cn(getClassMap().rowSpan(2), getClassMap().aspectRatio([3, 4]))
  },
  get wide() {
    return getClassMap().cn(getClassMap().columnSpan(2), getClassMap().aspectRatio([16, 10]))
  },
  get square() {
    return getClassMap().aspectRatio('square')
  },
} as const

export function Explore() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { data: posts, loading, error } = useExplorePosts()
  const { data: suggestionsData, refetch: refetchSuggestions } = useSuggestions()
  const { data: hashtags } = useTrendingHashtags()
  const [followed, setFollowed] = useState<Set<string>>(new Set())

  const handleFollow = useCallback(
    async (userId: string) => {
      if (followed.has(userId)) return
      setFollowed((prev) => new Set(prev).add(userId))
      try {
        await http.post(`/follows/users/${userId}`)
        await refetchSuggestions()
      } catch (err) {
        logError('explore.handleFollow', err)
        setFollowed((prev) => {
          const next = new Set(prev)
          next.delete(userId)
          return next
        })
      }
    },
    [followed, http, refetchSuggestions],
  )

  const trending = hashtags ?? []

  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.sp('py', 8),
        cm.when({ from: 'lg' }).sp('px', 10),
        cm.sp('mx', 'auto'),
        cm.w('full'),
        cm.maxW('7xl'),
      )}
    >
      <header className={cm.cn(cm.sp('mb', 6))}>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('explore.eyebrow', {}, { defaultValue: 'Trending today' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.when({ from: 'md' }).textSize('4xl'),
            cm.sp('mt', 1),
          )}
        >
          {t('explore.heading', {}, { defaultValue: 'Explore' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 1))}>
          {loading
            ? t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })
            : t(
                'explore.subheading',
                {},
                {
                  defaultValue:
                    'Curated by the editors and the algorithm — but mostly the editors.',
                },
              )}
        </p>
      </header>

      {error && (
        <div
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('red-300'),
            cm.bgColor('error-light'),
            cm.textColor('error'),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.sp('mb', 4),
            cm.textSize('sm'),
          )}
        >
          {t('explore.error', {}, { defaultValue: 'Could not load explore feed.' })} {error.message}
        </div>
      )}

      {trending.length > 0 && (
        <ul className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'sm' }), cm.sp('mb', 8))}>
          {trending.map((h) => (
            <li key={h.tag}>
              <Link
                to={`/search?q=%23${h.tag}`}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 4),
                  cm.h(9),
                  cm.cornerRadius('full'),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.bgColor('surface-container-low'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).borderColor('primary'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                  aria-hidden="true"
                >
                  trending_up
                </span>
                <span>#{h.tag}</span>
                <span className={cm.cn(cm.textColor('on-surface-variant'), cm.tabularNumbers)}>
                  {fmtCount(h.post_count)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {!loading && (posts?.length ?? 0) === 0 && (
        <div
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant'),
            cm.sp('px', 6),
            cm.sp('py', 12),
            cm.textAlign('center'),
          )}
          data-testid="explore-empty"
        >
          <p className={cm.cn(cm.fontWeight('semibold'), cm.textSize('lg'))}>
            {t('explore.emptyTitle', {}, { defaultValue: 'Nothing trending yet.' })}
          </p>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 2))}
          >
            {t(
              'explore.emptyBody',
              {},
              {
                defaultValue:
                  'Be the first to post — the explore grid fills as the community shares.',
              },
            )}
          </p>
        </div>
      )}

      {loading && (
        <ul
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(3),
            cm.when({ from: 'lg' }).gridColumns(4),
            cm.gap(3),
            cm.gridAutoTracks({ px: 180 }),
          )}
          aria-hidden="true"
          data-testid="explore-loading"
        >
          {Array.from({ length: 8 }, (_, i) => (
            <li
              key={i}
              className={cm.cn(
                cm.cornerRadius('md'),
                cm.bgColor('surface-container'),
                cm.animation('pulse'),
              )}
            />
          ))}
        </ul>
      )}

      {!loading && (
        <ul
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(3),
            cm.when({ from: 'lg' }).gridColumns(4),
            cm.gap(3),
            cm.gridAutoTracks({ px: 180 }),
          )}
        >
          {(suggestionsData?.length ?? 0) > 0 && (
            <li
              className={cm.cn(
                cm.columnSpan(2),
                cm.when({ from: 'md' }).columnSpan(2),
                cm.rowSpan(2),
                cm.aspectRatio([16, 10]),
              )}
            >
              <section
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.h('full'),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('md'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 40),
                  cm.shadow('sm'),
                  cm.display('flex'),
                  cm.flexDirection('col'),
                  cm.justifyContent('between'),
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
                    {t('explore.suggestionsEyebrow', {}, { defaultValue: 'For you' })}
                  </p>
                  <h2
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.sp('mt', 1),
                    )}
                  >
                    {t(
                      'explore.suggestionsHeading',
                      {},
                      { defaultValue: 'Creators worth following' },
                    )}
                  </h2>
                </div>
                <ul className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(2))}>
                  {(suggestionsData ?? []).map((s) => (
                    <li
                      key={s.id}
                      className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 'sm' }))}
                    >
                      <Link
                        to={`/profile/${s.handle}`}
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 'sm' }),
                          cm.minW(0),
                          'group',
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.display('inline-flex'),
                            cm.flexShrink(0),
                            cm.w(9),
                            cm.h(9),
                            cm.cornerRadius('full'),
                            cm.alignItems('center'),
                            cm.justifyContent('center'),
                            cm.textColor('white'),
                            cm.fontWeight('extrabold'),
                            cm.textSize('sm'),
                            cm.shadow('sm'),
                          )}
                          style={{ background: vividGradient(s.cover_index) }}
                          aria-hidden="true"
                        >
                          {s.display_name.charAt(0)}
                        </span>
                        <span className={cm.cn(cm.minW(0))}>
                          <span
                            className={cm.cn(
                              cm.textSize('sm'),
                              cm.fontWeight('semibold'),
                              cm.display('block'),
                              cm.textTruncate,
                              cm.when({ group: 'hover' }).textColor('primary'),
                              cm.transition('colors'),
                            )}
                          >
                            @{s.handle}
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
                      <button
                        type="button"
                        onClick={() => handleFollow(s.id)}
                        disabled={followed.has(s.id)}
                        data-testid={`follow-${s.handle}`}
                        className={cm.cn(
                          cm.sp('px', 3),
                          cm.h(7),
                          cm.cornerRadius('full'),
                          cm.textSize({ px: 10 }),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.bgColor('primary'),
                          cm.textColor('on-primary'),
                          cm.when({ on: 'hover' }).bgColor('primary', 90),
                          cm.when({ on: 'disabled' }).bgColor('surface-container-high'),
                          cm.when({ on: 'disabled' }).textColor('on-surface-variant'),
                          cm.transition('colors'),
                          cm.flexShrink(0),
                        )}
                      >
                        {followed.has(s.id)
                          ? t('common.following', {}, { defaultValue: 'Following' })
                          : t('common.follow', {}, { defaultValue: 'Follow' })}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            </li>
          )}

          {(posts ?? []).map((post) => {
            const cover = vividGradient(post.cover_index)
            const aspectClass = ASPECT_CLASSES[post.aspect] ?? ASPECT_CLASSES.square
            return (
              <li key={post.id} className={cm.cn(aspectClass, cm.minH(0))}>
                <Link
                  to={`/posts/${post.id}`}
                  className={cm.cn(
                    cm.position('relative'),
                    cm.display('block'),
                    cm.w('full'),
                    cm.h('full'),
                    cm.overflow('hidden'),
                    cm.cornerRadius('md'),
                    'group',
                    cm.transition('shadow'),
                    cm.when({ on: 'hover' }).shadow('lg'),
                  )}
                  style={{ background: cover }}
                >
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.inset(0),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.pointerEvents('none'),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textColor('white', 30),
                        cm.textSize({ px: 64 }),
                        cm.when({ group: 'hover' }).scale(105),
                        cm.transition('transform'),
                        cm.duration(300),
                      )}
                    >
                      photo
                    </span>
                  </span>
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.inset(0, 'x'),
                      cm.offset('bottom', 0),
                      cm.h('2/3'),
                      cm.gradientDirection('t'),
                      cm.gradientFrom('black', 70),
                      cm.gradientVia('black', 20),
                      cm.gradientTo('transparent'),
                      cm.opacity(0),
                      cm.when({ group: 'hover' }).opacity(100),
                      cm.transition('opacity'),
                      cm.duration(300),
                    )}
                  />
                  <div
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.inset(0, 'x'),
                      cm.offset('bottom', 0),
                      cm.sp('p', 3),
                      cm.opacity(0),
                      cm.when({ group: 'hover' }).opacity(100),
                      cm.transition('opacity'),
                      cm.duration(300),
                    )}
                  >
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('white'),
                        cm.lineClamp(1),
                      )}
                    >
                      @{post.author.handle}
                    </p>
                    <div
                      className={cm.cn(
                        cm.display('flex'),
                        cm.alignItems('center'),
                        cm.gap(3),
                        cm.textSize({ px: 11 }),
                        cm.textColor('white', 85),
                        cm.tabularNumbers,
                        cm.sp('mt', 0.5),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.gap(1),
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                          style={{ fontVariationSettings: "'FILL' 1" }}
                          aria-hidden="true"
                        >
                          favorite
                        </span>
                        {fmtCount(post.like_count)}
                      </span>
                      <span
                        className={cm.cn(
                          cm.display('inline-flex'),
                          cm.alignItems('center'),
                          cm.gap(1),
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                          aria-hidden="true"
                        >
                          chat_bubble
                        </span>
                        {fmtCount(post.comment_count)}
                      </span>
                    </div>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
