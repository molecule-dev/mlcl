import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { useSearchPosts, useSearchUsers, useTrendingHashtags } from '../lib/api.js'
import { fmtCount, vividGradient } from '../lib/sample-feed.js'

type Tab = 'top' | 'people' | 'tags' | 'posts'

const TABS: { key: Tab; defaultLabel: string; icon: string }[] = [
  { key: 'top', defaultLabel: 'Top', icon: 'auto_awesome' },
  { key: 'people', defaultLabel: 'People', icon: 'group' },
  { key: 'tags', defaultLabel: 'Tags', icon: 'tag' },
  { key: 'posts', defaultLabel: 'Posts', icon: 'photo' },
]

function useDebounced<T>(value: T, delay = 250): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setV(value), delay)
    return () => clearTimeout(id)
  }, [value, delay])
  return v
}

export function Search() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [, setParams] = useSearchParams()

  const listRoute = useListRoute({ filters: { q: {} } })
  const initial = listRoute.filters.q ?? ''
  const [query, setQuery] = useState(initial)
  const [tab, setTab] = useState<Tab>('top')
  const debounced = useDebounced(query, 250)
  const stripped = debounced.trim().replace(/^#/, '')

  useEffect(() => {
    if (debounced) {
      setParams({ q: debounced })
    } else if (listRoute.filters.q ?? null) {
      setParams({})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced])

  const { data: people, loading: peopleLoading, error: peopleError } = useSearchUsers(stripped)
  const { data: posts, loading: postsLoading, error: postsError } = useSearchPosts(stripped)
  const { data: hashtags } = useTrendingHashtags()

  const searchError = peopleError ?? postsError

  const matchingTags = useMemo(() => {
    const all = hashtags ?? []
    if (!stripped) return all
    return all.filter((h) => h.tag.toLowerCase().includes(stripped.toLowerCase()))
  }, [hashtags, stripped])

  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.sp('py', 8),
        cm.when({ from: 'lg' }).sp('px', 10),
        cm.sp('mx', 'auto'),
        cm.w('full'),
        cm.maxW('5xl'),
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
          {t('nav.discover', {}, { defaultValue: 'Discover' })}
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
          {t('common.search', {}, { defaultValue: 'Search' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 1))}>
          {t(
            'search.subheading',
            { appName: APP_NAME },
            {
              defaultValue: 'People, hashtags, captions — anything across {{appName}}.',
            },
          )}
        </p>
      </header>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('p', 3),
          cm.sp('mb', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('full'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.shadow('sm'),
          cm.when({ on: 'focus-within' }).ring(2),
          cm.when({ on: 'focus-within' }).ringColor('primary'),
        )}
      >
        <span
          className={cm.cn(
            cm.iconGlyphFont,
            cm.textColor('on-surface-variant'),
            cm.textSize({ px: 24 }),
            cm.sp('ml', 3),
          )}
        >
          search
        </span>
        <input
          type="search"
          data-testid="search-input"
          placeholder={t(
            'search.placeholder',
            {},
            { defaultValue: 'Search people, hashtags, captions…' },
          )}
          className={cm.cn(
            cm.flex1,
            cm.sp('py', 2),
            cm.fontWeight('medium'),
            cm.bgColor('transparent'),
            cm.borderStyle('none'),
            cm.when({ on: 'focus' }).ring(0),
            cm.outline('none'),
            cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
            cm.textSize('base'),
          )}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.h(10),
              cm.w(10),
              cm.flexShrink(0),
              cm.cornerRadius('full'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.transition('colors'),
              cm.sp('mr', 2),
            )}
            aria-label={t('search.clearAria', {}, { defaultValue: 'Clear' })}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>close</span>
          </button>
        )}
      </div>

      {searchError && (
        <div
          role="alert"
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.borderWidth(),
            cm.borderColor('red-300'),
            cm.bgColor('error-light'),
            cm.textColor('error'),
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.sp('mb', 6),
            cm.textSize('sm'),
          )}
        >
          {t('search.error', {}, { defaultValue: 'Search failed. Try again.' })}{' '}
          {searchError.message}
        </div>
      )}

      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.sp('mb', 6),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.overflow('auto', 'x'),
        )}
      >
        {TABS.map((tabDef) => {
          const isActive = tab === tabDef.key
          return (
            <button
              key={tabDef.key}
              type="button"
              onClick={() => setTab(tabDef.key)}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.transition('colors'),
                cm.borderWidth(2, 'bottom'),
                cm.sp('mb', { px: -1 }),
                isActive
                  ? cm.cn(cm.borderColor('primary'), cm.textColor('primary'))
                  : cm.cn(
                      cm.borderColor('transparent'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                    ),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
                {tabDef.icon}
              </span>
              {t(`search.tab.${tabDef.key}`, {}, { defaultValue: tabDef.defaultLabel })}
            </button>
          )
        })}
      </div>

      {(tab === 'top' || tab === 'people') && (
        <section className={cm.cn(cm.sp('mb', 8))} data-testid="search-people">
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.sp('mb', 3),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('search.peopleHeading', {}, { defaultValue: 'People' })}
          </h2>
          <ul
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {(people ?? []).map((a) => (
              <li key={a.id}>
                <Link
                  to={`/profile/${a.handle}`}
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.display('block'),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.when({ on: 'hover' }).shadow('md'),
                    cm.transition('shadow'),
                    'group',
                  )}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                    <span
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.w(12),
                        cm.h(12),
                        cm.cornerRadius('full'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.textColor('white'),
                        cm.fontWeight('extrabold'),
                        cm.shadow('sm'),
                      )}
                      style={{ background: vividGradient(a.cover_index) }}
                      aria-hidden="true"
                    >
                      {a.display_name.charAt(0)}
                    </span>
                    <div className={cm.cn(cm.minW(0))}>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('bold'),
                          cm.when({ group: 'hover' }).textColor('primary'),
                          cm.transition('colors'),
                        )}
                      >
                        {a.display_name}
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.textTruncate,
                        )}
                      >
                        @{a.handle}
                      </p>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
            {stripped && peopleLoading && (
              <li
                className={cm.cn(
                  cm.sp('py', 8),
                  cm.textCenter,
                  cm.textColor('on-surface-variant'),
                  cm.textSize('sm'),
                  cm.italic,
                  cm.columnSpan('full'),
                )}
              >
                {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
              </li>
            )}
            {!peopleLoading && stripped && (people ?? []).length === 0 && (
              <li
                className={cm.cn(
                  cm.sp('py', 8),
                  cm.textCenter,
                  cm.textColor('on-surface-variant'),
                  cm.textSize('sm'),
                  cm.italic,
                  cm.columnSpan('full'),
                )}
              >
                {t('search.noPeople', { q: query }, { defaultValue: 'No creators match "{{q}}".' })}
              </li>
            )}
            {!stripped && (
              <li
                className={cm.cn(
                  cm.sp('py', 4),
                  cm.textCenter,
                  cm.textColor('on-surface-variant'),
                  cm.textSize('sm'),
                  cm.columnSpan('full'),
                )}
              >
                {t(
                  'search.peoplePrompt',
                  {},
                  { defaultValue: 'Type a name, handle, or email to find creators.' },
                )}
              </li>
            )}
          </ul>
        </section>
      )}

      {(tab === 'top' || tab === 'tags') && (
        <section className={cm.cn(cm.sp('mb', 8))} data-testid="search-hashtags">
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.sp('mb', 3),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('search.tagsHeading', {}, { defaultValue: 'Hashtags' })}
          </h2>
          <ul
            className={cm.cn(
              cm.grid({ gap: 'md' }),
              cm.gridColumns(1),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {matchingTags.map((h) => (
              <li key={h.tag}>
                <Link
                  to={`/search?q=%23${h.tag}`}
                  className={cm.cn(
                    cm.sp('p', 5),
                    cm.accentCard({ tone: 'primary' }),
                    cm.display('block'),
                    cm.bgColor('surface-container-lowest'),
                    cm.cornerRadius('2xl'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.when({ on: 'hover' }).shadow('md'),
                    cm.transition('shadow'),
                  )}
                >
                  <p className={cm.accentCardLabel({ tone: 'primary' })}>#{h.tag}</p>
                  <p
                    className={cm.cn(
                      cm.textSize('2xl'),
                      cm.fontWeight('extrabold'),
                      cm.letterSpacing('tight'),
                      cm.textColor('primary'),
                      cm.sp('mt', 1),
                      cm.tabularNumbers,
                    )}
                  >
                    {fmtCount(h.post_count)}
                  </p>
                </Link>
              </li>
            ))}
            {matchingTags.length === 0 && (
              <li
                className={cm.cn(
                  cm.sp('py', 4),
                  cm.textCenter,
                  cm.textColor('on-surface-variant'),
                  cm.textSize('sm'),
                  cm.columnSpan('full'),
                )}
              >
                {t('search.noTags', {}, { defaultValue: 'No trending hashtags yet.' })}
              </li>
            )}
          </ul>
        </section>
      )}

      {(tab === 'top' || tab === 'posts') && (
        <section data-testid="search-posts">
          <h2
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.sp('mb', 3),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('search.postsHeading', {}, { defaultValue: 'Posts' })}
          </h2>
          <ul
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(2),
              cm.when({ from: 'md' }).gridColumns(3),
              cm.when({ from: 'lg' }).gridColumns(4),
              cm.gap(3),
            )}
          >
            {(posts ?? []).map((p) => {
              const cover = vividGradient(p.cover_index)
              return (
                <li key={p.id}>
                  <Link
                    to={`/posts/${p.id}`}
                    className={cm.cn(
                      cm.position('relative'),
                      cm.display('block'),
                      cm.aspectRatio('square'),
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
                        cm.sp('p', 3),
                        cm.textSize({ px: 11 }),
                        cm.textColor('white'),
                        cm.opacity(0),
                        cm.when({ group: 'hover' }).opacity(100),
                        cm.transition('opacity'),
                        cm.gradientDirection('t'),
                        cm.gradientFrom('black', 70),
                        cm.gradientTo('transparent'),
                      )}
                    >
                      <span
                        className={cm.cn(
                          cm.display('block'),
                          cm.fontWeight('bold'),
                          cm.textTruncate,
                        )}
                      >
                        @{p.author.handle}
                      </span>
                      <span
                        className={cm.cn(
                          cm.display('block'),
                          cm.textColor('white', 85),
                          cm.lineClamp(1),
                        )}
                      >
                        {p.caption}
                      </span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
          {stripped && postsLoading && (
            <p
              className={cm.cn(
                cm.sp('py', 4),
                cm.textCenter,
                cm.textColor('on-surface-variant'),
                cm.textSize('sm'),
              )}
            >
              {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
            </p>
          )}
          {!postsLoading && stripped && (posts ?? []).length === 0 && (
            <p
              className={cm.cn(
                cm.sp('py', 4),
                cm.textCenter,
                cm.textColor('on-surface-variant'),
                cm.textSize('sm'),
              )}
            >
              {t('search.noPosts', { q: query }, { defaultValue: 'No posts match "{{q}}".' })}
            </p>
          )}
        </section>
      )}
    </div>
  )
}
