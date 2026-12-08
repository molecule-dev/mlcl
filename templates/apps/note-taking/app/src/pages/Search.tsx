import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

interface Workspace {
  id: string
  name: string
  icon: string | null
}

interface PageHit {
  id: string
  workspace_id: string
  title: string
  icon: string | null
  updated_at: string
}

const FILTERS: ReadonlyArray<{ key: 'all' | 'pages'; icon: string; label: string }> = [
  { key: 'all', icon: 'all_inclusive', label: 'All' },
  { key: 'pages', icon: 'description', label: 'Pages' },
]

const RECENT_KEY = 'verso.recentSearches'

const formatRelative = (iso: string): string => {
  const d = new Date(iso)
  const day = 24 * 60 * 60 * 1000
  const diff = Date.now() - d.getTime()
  if (diff < day) return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  if (diff < 7 * day) return `${Math.floor(diff / day)}d ago`
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' })
}

export function Search() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'pages'>('all')
  const [hits, setHits] = useState<PageHit[]>([])
  const [workspaces, setWorkspaces] = useState<Workspace[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [recent, setRecent] = useState<string[]>([])
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_KEY)
      if (raw) setRecent(JSON.parse(raw))
    } catch (_error) {
      // localStorage may be unavailable (private browsing); fail open.
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    http
      .get<Workspace[]>('/workspaces')
      .then((res) => {
        if (!cancelled) setWorkspaces(res.data)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load workspaces')
      })
    return () => {
      cancelled = true
    }
  }, [http])

  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current)
    if (!query.trim() || workspaces.length === 0) {
      setHits([])
      return
    }
    debounce.current = setTimeout(async () => {
      setLoading(true)
      setError(null)
      try {
        const all: PageHit[] = []
        for (const ws of workspaces) {
          const res = await http.get<PageHit[]>(
            `/pages/search?workspace_id=${ws.id}&q=${encodeURIComponent(query.trim())}`,
          )
          all.push(...res.data)
        }
        setHits(all)
        void track({
          name: 'search.performed',
          properties: { query: query.trim(), results: all.length },
        })
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Search failed')
      } finally {
        setLoading(false)
      }
    }, 300)
  }, [http, query, workspaces])

  const recordRecent = (q: string) => {
    const trimmed = q.trim()
    if (!trimmed) return
    setRecent((prev) => {
      const next = [trimmed, ...prev.filter((p) => p !== trimmed)].slice(0, 6)
      try {
        window.localStorage.setItem(RECENT_KEY, JSON.stringify(next))
      } catch (_error) {
        // localStorage may be unavailable
      }
      return next
    })
  }

  const visibleHits = useMemo<PageHit[]>(() => {
    if (filter === 'pages') return hits
    return hits
  }, [hits, filter])

  return (
    <div
      className={cm.cn(
        cm.sp('px', 6),
        cm.sp('py', 10),
        cm.sp('mx', 'auto'),
        cm.w('full'),
        cm.maxW('4xl'),
      )}
    >
      <header className={cm.cn(cm.sp('mb', 8))}>
        <p
          className={cm.cn(
            cm.textSize({ px: 11 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.32 }),
            cm.textColor('on-surface-variant'),
            cm.sp('mb', 2),
          )}
        >
          {t('search.eyebrow', { appName: APP_NAME }, { defaultValue: '{{appName}} · ⌘K' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.when({ from: 'md' }).textSize('5xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
          style={{
            fontFamily: 'Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
          }}
        >
          {t('search.title', {}, { defaultValue: 'Search the second brain.' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('base'),
            cm.textColor('on-surface-variant'),
            cm.sp('mt', 2),
            cm.maxW('xl'),
          )}
        >
          {t(
            'search.subtitle',
            {},
            {
              defaultValue:
                'Full-text across every notebook. Type to search; results refresh as you type.',
            },
          )}
        </p>
      </header>

      <div
        className={cm.cn(
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.shadow('sm'),
        )}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            recordRecent(query)
          }}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 4),
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize({ px: 22 }),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              'search.placeholder',
              {},
              { defaultValue: 'Search every note, tag, and backlink…' },
            )}
            data-testid="search-input"
            className={cm.cn(
              cm.flexFactor(1),
              cm.bgColor('transparent'),
              cm.borderWidth(0),
              cm.outline('none'),
              cm.textSize('lg'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
            )}
            style={{
              fontFamily: 'Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif',
            }}
            aria-label={t(
              'search.inputAria',
              { appName: APP_NAME },
              { defaultValue: 'Search {{appName}}' },
            )}
          />
        </form>

        <div
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.flexWrap('wrap'),
          )}
        >
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.cornerRadius('full'),
                cm.textSize({ px: 12 }),
                cm.fontWeight('bold'),
                cm.transition('colors'),
                filter === f.key
                  ? cm.cn(cm.bgColor('primary', 10), cm.textColor('primary'))
                  : cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container'),
                    ),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
                {f.icon}
              </span>
              {t(`search.filter.${f.key}`, {}, { defaultValue: f.label })}
            </button>
          ))}
        </div>

        <div className={cm.cn(cm.sp('p', 2))}>
          {error ? (
            <p
              role="alert"
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 4),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('error'),
              )}
            >
              {error}
            </p>
          ) : null}
          {loading ? (
            <p
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 4),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('search.loading', {}, { defaultValue: 'Searching…' })}
            </p>
          ) : null}

          {!query.trim() ? (
            <div className={cm.cn(cm.sp('px', 3), cm.sp('py', 6))}>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing({ em: 0.32 }),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mb', 3),
                )}
              >
                {t('search.recentLabel', {}, { defaultValue: 'Recent searches' })}
              </p>
              <div className={cm.cn(cm.display('flex'), cm.flexWrap('wrap'), cm.gap(2))}>
                {recent.length === 0 ? (
                  <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'search.noRecent',
                      {},
                      { defaultValue: 'Type a query above to start searching across your notes.' },
                    )}
                  </p>
                ) : (
                  recent.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setQuery(q)}
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1.5),
                        cm.cornerRadius('full'),
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.bgColor('surface-container'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                        cm.textColor('on-surface'),
                        cm.transition('colors'),
                      )}
                    >
                      {q}
                    </button>
                  ))
                )}
              </div>
            </div>
          ) : visibleHits.length === 0 && !loading ? (
            <div
              className={cm.cn(cm.sp('px', 3), cm.sp('py', 10), cm.textAlign('center'))}
              data-testid="search-empty"
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize({ px: 36 }),
                  cm.textColor('on-surface-variant'),
                )}
                aria-hidden="true"
              >
                search_off
              </span>
              <p className={cm.cn(cm.sp('mt', 2), cm.textColor('on-surface-variant'))}>
                {t('search.empty', {}, { defaultValue: 'No notes match this query yet.' })}
              </p>
            </div>
          ) : (
            <ul
              className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 30))}
              data-testid="search-results"
            >
              {visibleHits.map((hit) => (
                <li key={hit.id}>
                  <Link
                    to={`/notes/${hit.id}`}
                    onClick={() => recordRecent(query)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.display('block'),
                      cm.when({ on: 'hover' }).bgColor('surface-container', 70),
                    )}
                  >
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {hit.title || t('status.untitled', {}, { defaultValue: 'Untitled' })}
                    </p>
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.sp('mt', 0.5),
                      )}
                    >
                      {formatRelative(hit.updated_at)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

export default Search
