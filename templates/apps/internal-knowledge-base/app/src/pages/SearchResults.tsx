import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { CairnArticleRow } from '../components/CairnArticleRow.js'
import type { CairnArticleStatus } from '../components/CairnArticleStatusPill.js'
import { extractExcerpt } from '../lib/markdown.js'
import { unwrapList } from '../lib/unwrap.js'

interface ApiArticle {
  id: string
  space_id: string
  title: string
  body_md?: string
  status: CairnArticleStatus
  updated_at: string
}

interface ApiSpace {
  id: string
  key: string
  name: string
}

interface SearchHit {
  id: string
  title: string
  excerpt: string
  space_name: string
  space_key: string
  section_path?: string[]
  author_name: string
  author_initials: string
  status: CairnArticleStatus
  updated_at: string
  match_count: number
}

export function SearchResults() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()

  const listRoute = useListRoute({ filters: { q: {} } })
  const queryParam = listRoute.filters.q ?? ''
  const [query, setQuery] = useState(queryParam)
  // Filter chips are derived from the user's real spaces; `?space=<key>`
  // (e.g. from a space page's "Search this space" link) preselects one.
  const [filter, setFilter] = useState<string>(params.get('space') ?? 'all')
  const http = useHttpClient()
  const [spaces, setSpaces] = useState<ApiSpace[]>([])
  const [hits, setHits] = useState<SearchHit[]>([])
  const [loading, setLoading] = useState(false)
  const [hasFetched, setHasFetched] = useState(false)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    let cancelled = false
    http
      .get('/spaces')
      .then((res) => {
        if (cancelled) return
        setSpaces(unwrapList<ApiSpace>(res))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [http])

  useEffect(() => {
    if (!queryParam.trim()) {
      setHits([])
      return
    }
    let cancelled = false
    setLoading(true)
    setLoadError(false)
    // Backend search across every article the user can read (own spaces +
    // member spaces). Server filters by title + body_md substring match.
    Promise.all([
      http
        .get('/articles', { params: { q: queryParam } })
        .then((res) => unwrapList<ApiArticle>(res)),
      http.get('/spaces').then((res) => unwrapList<ApiSpace>(res)),
    ])
      .then(([articles, spacesRes]) => {
        if (cancelled) return
        const spaceMap = new Map(spacesRes.map((s) => [s.id, s]))
        const matched: SearchHit[] = articles.map((a) => {
          const sp = spaceMap.get(a.space_id)
          return {
            id: a.id,
            title: a.title,
            excerpt: extractExcerpt(a.body_md ?? ''),
            space_name: sp?.name ?? '',
            space_key: sp?.key ?? '',
            author_name: '',
            author_initials: '',
            status: a.status,
            updated_at: a.updated_at,
            match_count: 1,
          }
        })
        setHits(matched)
        setHasFetched(true)
        void track({
          name: 'search.performed',
          properties: { query: queryParam, result_count: matched.length },
        })
      })
      .catch(() => {
        if (!cancelled) {
          setHits([])
          setHasFetched(true)
          setLoadError(true)
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, queryParam])

  const source = hasFetched ? hits : []
  const filtered = source.filter((r) => {
    if (filter === 'all') return true
    return r.space_key === filter
  })

  return (
    <div className={cm.cn(cm.sp('px', 8), cm.sp('py', 8), cm.spaceBetween(6, 'vertical'))}>
      <header>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('extrabold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('secondary'),
          )}
        >
          {t('searchResults.eyebrow', {}, { defaultValue: 'Workspace search' })}
        </p>
        <h1
          className={cm.cn(
            cm.sp('mt', 1),
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('searchResults.heading', {}, { defaultValue: 'Search articles' })}
        </h1>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          setParams({ q: query })
        }}
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.cornerRadius('full'),
          cm.bgColor('surface-container-lowest'),
          cm.ring(1),
          cm.ringColor('outline-variant'),
          cm.shadow('sm'),
        )}
      >
        <span
          className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
          aria-hidden="true"
        >
          search
        </span>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t(
            'searchResults.placeholder',
            {},
            { defaultValue: 'Search runbooks, RFCs, policies, decisions\u2026' },
          )}
          className={cm.cn(
            cm.w('full'),
            cm.textSize('lg'),
            cm.borderWidth(0),
            cm.bgColor('transparent'),
            cm.textColor('on-surface'),
            cm.when({ on: 'focus' }).outline('none'),
            cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
          )}
        />
        <kbd
          className={cm.cn(
            cm.sp('px', 2),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.fontWeight('extrabold'),
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('block'),
            cm.cornerRadius('md'),
            cm.bgColor('surface-container'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {'\u2318K'}
        </kbd>
      </form>

      <nav className={cm.flex({ align: 'center', gap: 'sm', wrap: 'wrap' })}>
        {[
          { key: 'all', label: t('searchResults.filter.all', {}, { defaultValue: 'All spaces' }) },
          ...spaces.map((s) => ({ key: s.key, label: s.name })),
        ].map((f) => {
          const isActive = filter === f.key
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              aria-pressed={isActive}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('full'),
                cm.transition('colors'),
                isActive
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('white'), cm.shadow('sm'))
                  : cm.cn(
                      cm.bgColor('surface-container'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                    ),
              )}
            >
              {f.label}
            </button>
          )
        })}
      </nav>

      <div>
        {/* The count is meaningless before a query exists — show it only for
            real searches so the idle state isn't "0 results for ''". */}
        {queryParam.trim() ? (
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('extrabold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'searchResults.summary',
              { count: filtered.length, query },
              { defaultValue: '{{count}} results for \u201c{{query}}\u201d' },
            )}
          </p>
        ) : null}
        <div className={cm.cn(cm.sp('mt', 4), cm.spaceBetween(3, 'vertical'))}>
          {loadError ? (
            <div
              role="alert"
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('lg'),
                cm.bgColor('error', 10),
                cm.textColor('error'),
              )}
            >
              {t(
                'searchResults.error',
                {},
                { defaultValue: 'Search failed. Check your connection and try again.' },
              )}
            </div>
          ) : loading ? (
            <p
              className={cm.cn(
                cm.sp('py', 16),
                cm.textAlign('center'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('searchResults.loading', {}, { defaultValue: 'Searching\u2026' })}
            </p>
          ) : filtered.length === 0 ? (
            <p
              className={cm.cn(
                cm.sp('py', 16),
                cm.textAlign('center'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {queryParam.trim()
                ? t(
                    'searchResults.empty',
                    {},
                    {
                      defaultValue:
                        'Nothing matched. Try fewer words, or open a draft to write the answer.',
                    },
                  )
                : t(
                    'searchResults.idle',
                    {},
                    { defaultValue: 'Type a query and press Enter to search.' },
                  )}
            </p>
          ) : (
            filtered.map((r) => (
              <CairnArticleRow
                key={r.id}
                id={r.id}
                title={r.title}
                excerpt={r.excerpt}
                spaceName={r.space_name}
                sectionPath={r.section_path}
                authorName={r.author_name}
                authorInitials={r.author_initials}
                status={r.status}
                updatedAt={r.updated_at}
              />
            ))
          )}
        </div>
      </div>
    </div>
  )
}

export default SearchResults
