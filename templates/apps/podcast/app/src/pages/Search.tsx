import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapList } from '../lib/unwrap.js'

interface Show {
  id: string
  title: string
  publisher?: string
  category?: string
  cover_index: number
}

interface Episode {
  id: string
  show_id: string
  show_title: string
  title: string
  duration_seconds: number
  cover_index: number
}

const SEGMENTS = ['all', 'shows', 'episodes'] as const
type Segment = (typeof SEGMENTS)[number]

export function Search() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [query, setQuery] = useState('')
  const [segment, setSegment] = useState<Segment>('all')
  const [shows, setShows] = useState<Show[]>([])
  const [episodes, setEpisodes] = useState<Episode[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    Promise.all([http.get('/api/shows'), http.get('/api/episodes')])
      .then(([s, e]) => {
        if (cancelled) return
        setShows(unwrapList<Show>(s))
        setEpisodes(unwrapList<Episode>(e))
      })
      .catch(() => {
        if (!cancelled)
          setError(t('search.loadError', {}, { defaultValue: 'Failed to load the catalog.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return {
      shows: shows.filter(
        (s) =>
          !q || s.title.toLowerCase().includes(q) || (s.publisher ?? '').toLowerCase().includes(q),
      ),
      episodes: episodes.filter(
        (e) =>
          !q || e.title.toLowerCase().includes(q) || (e.show_title ?? '').toLowerCase().includes(q),
      ),
    }
  }, [query, shows, episodes])

  return (
    <div
      className={cm.cn(
        cm.sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
        cm.sp('px', 4),
        cm.when({ from: 'sm' }).sp('px', 8),
      )}
    >
      <header className={cm.spaceBetween(3, 'vertical')}>
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.sp('mb', 2),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t('search.eyebrow', {}, { defaultValue: 'Find anything' })}
          </p>
          <h1
            className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}
          >
            {t('common.search', {}, { defaultValue: 'Search' })}
          </h1>
        </div>
        <div className={cm.cn(cm.position('relative'))}>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 4),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('on-surface-variant'),
              cm.pointerEvents('none'),
            )}
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('search.placeholder', {}, { defaultValue: 'Show, episode, or topic…' })}
            className={cm.cn(
              cm.sp('pl', 12),
              cm.sp('pr', 4),
              cm.sp('py', 3),
              cm.textSize('base'),
              cm.w('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.cornerRadius('md'),
            )}
          />
        </div>
        <nav
          aria-label={t('search.segmentLabel', {}, { defaultValue: 'Filter results' })}
          className={cm.flex({ gap: 'xs', align: 'center' })}
        >
          {SEGMENTS.map((s) => {
            const active = segment === s
            return (
              <button
                key={s}
                type="button"
                onClick={() => setSegment(s)}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('xs'),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('full'),
                  active
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                    : cm.cn(
                        cm.bgColor('surface'),
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.textColor('on-surface-variant'),
                      ),
                )}
                aria-pressed={active}
              >
                {t(
                  `search.segment.${s}`,
                  {},
                  { defaultValue: s.charAt(0).toUpperCase() + s.slice(1) },
                )}
              </button>
            )
          })}
        </nav>
      </header>

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))} role="alert">
          {error}
        </p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('search.loading', {}, { defaultValue: 'Loading…' })}
        </p>
      ) : (segment === 'all' && filtered.shows.length === 0 && filtered.episodes.length === 0) ||
        (segment === 'shows' && filtered.shows.length === 0) ||
        (segment === 'episodes' && filtered.episodes.length === 0) ? (
        <p
          className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}
          data-testid="search-no-results"
        >
          {t('search.noResults', {}, { defaultValue: 'No results. Try a different search.' })}
        </p>
      ) : (
        <div className={cm.spaceBetween(8, 'vertical')}>
          {(segment === 'all' || segment === 'shows') && filtered.shows.length > 0 && (
            <section>
              <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 3))}>
                {t(
                  'search.showsHeading',
                  { count: filtered.shows.length },
                  { defaultValue: 'Shows ({{count}})' },
                )}
              </h2>
              <ul
                className={
                  cm.grid({ gap: 'md' }) +
                  ' ' +
                  cm.cn(
                    cm.gridColumns(2),
                    cm.when({ from: 'sm' }).gridColumns(3),
                    cm.when({ from: 'lg' }).gridColumns(4),
                  )
                }
              >
                {filtered.shows.map((s) => (
                  <li key={s.id}>
                    <Link
                      to={`/shows/${s.id}`}
                      className={cm.cn(
                        cm.card(),
                        cm.sp('p', 4),
                        cm.display('block'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                        cm.spaceBetween(2, 'vertical'),
                      )}
                    >
                      <div
                        className={cm.cn(cm.aspectRatio('square'), cm.cornerRadius('default'))}
                        style={{ background: `var(--color-cover-${s.cover_index})` }}
                        aria-hidden="true"
                      />
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('semibold'),
                          cm.textTruncate,
                        )}
                      >
                        {s.title}
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.textTruncate,
                        )}
                      >
                        {s.publisher ?? s.category ?? ''}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(segment === 'all' || segment === 'episodes') && filtered.episodes.length > 0 && (
            <section>
              <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.sp('mb', 3))}>
                {t(
                  'search.episodesHeading',
                  { count: filtered.episodes.length },
                  { defaultValue: 'Episodes ({{count}})' },
                )}
              </h2>
              <ul className={cm.spaceBetween(1, 'vertical')}>
                {filtered.episodes.map((e) => (
                  <li key={e.id}>
                    <Link
                      to={`/episodes/${e.id}`}
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.flex({ align: 'center', gap: 'md' }),
                        cm.cornerRadius('default'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.h(10),
                          cm.w(10),
                          cm.cornerRadius('default'),
                          cm.flexShrink(0),
                        )}
                        style={{ background: `var(--color-cover-${e.cover_index})` }}
                        aria-hidden="true"
                      />
                      <div className={cm.cn(cm.flex1, cm.minW(0))}>
                        <p
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('medium'),
                            cm.textTruncate,
                          )}
                        >
                          {e.title}
                        </p>
                        <p
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.textColor('on-surface-variant'),
                            cm.textTruncate,
                          )}
                        >
                          {e.show_title}
                        </p>
                      </div>
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textColor('on-surface-variant'),
                          cm.flexShrink(0),
                          cm.fontFamily('mono'),
                        )}
                      >
                        {Math.floor(e.duration_seconds / 60)}:
                        {(e.duration_seconds % 60).toString().padStart(2, '0')}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
