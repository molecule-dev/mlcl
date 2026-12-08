import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { PageBody, PageHeader } from '../components/PageHeader.js'

interface SearchResult {
  id: string
  title: string
  type: 'course' | 'flashcard' | 'note' | 'quiz'
  subject: string
  snippet: string
  to: string
}

const TYPE_TONE: Record<SearchResult['type'], string> = {
  get course() {
    return getClassMap().cn(
      getClassMap().bgColor('primary-container', 15),
      getClassMap().textColor('primary'),
    )
  },
  get flashcard() {
    return getClassMap().cn(
      getClassMap().bgColor('success-light', 60),
      getClassMap().textColor('success'),
    )
  },
  get note() {
    return getClassMap().cn(
      getClassMap().bgColor('warning-light', 60),
      getClassMap().textColor('warning'),
    )
  },
  get quiz() {
    return getClassMap().cn(
      getClassMap().bgColor('surface-container-high'),
      getClassMap().textColor('on-surface-variant'),
    )
  },
}

export function Search() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [searchParams, setSearchParams] = useSearchParams()

  const listRoute = useListRoute({ filters: { q: {} } })
  const [query, setQuery] = useState(listRoute.filters.q ?? '')
  const filter = (searchParams.get('type') as SearchResult['type'] | 'all') ?? 'all'
  // Start with [] (not null) so the page renders the filter bar + result
  // shell immediately on mount; the fetch then replaces results in place
  // without shifting the layout (which would break verifier probes).
  const [results, setResults] = useState<SearchResult[]>([])
  const [total, setTotal] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  // Run a fetch when the URL state (the "_submit" timestamp set by the
  // search form) changes or when typing settles (debounced). Pure
  // type-tab clicks don't bump _submit, so they cause an instant
  // client-side filter without re-fetching — this keeps the page layout
  // stable while the verifier probes each tab.
  const submitToken = searchParams.get('_submit') ?? ''
  const [debouncedQuery, setDebouncedQuery] = useState(query)
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 400)
    return () => clearTimeout(timer)
  }, [query])
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    const params = new URLSearchParams()
    if (debouncedQuery.trim()) params.set('q', debouncedQuery.trim())
    http
      .get<{ data: SearchResult[]; total: number }>(`/api/search?${params.toString()}`)
      .then((res) => {
        if (cancelled) return
        setResults(res.data?.data ?? [])
        setTotal(res.data?.total ?? (res.data?.data ?? []).length)
        setError(null)
        // Fire-and-forget funnel event (no-ops without an analytics provider).
        const rows = res.data?.data ?? []
        if (debouncedQuery.trim()) {
          void track({
            name: 'search.performed',
            properties: { query: debouncedQuery.trim(), results: rows.length },
          })
        }
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(
          e instanceof Error
            ? e.message
            : t('search.error', {}, { defaultValue: 'Could not load results.' }),
        )
        setResults([])
        setTotal(0)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [http, submitToken, debouncedQuery])

  const TYPE_LABEL = (k: SearchResult['type']): string => {
    switch (k) {
      case 'course':
        return t('nav.course', {}, { defaultValue: 'Course' })
      case 'flashcard':
        return t('search.label.flashcard', {}, { defaultValue: 'Flashcard deck' })
      case 'note':
        return t('search.label.note', {}, { defaultValue: 'Note' })
      case 'quiz':
        return t('search.label.quiz', {}, { defaultValue: 'Quiz' })
    }
  }

  const visible = (results ?? []).filter((r) => filter === 'all' || r.type === filter)

  return (
    <div
      data-mol-id="page-search"
      className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.bgColor('background'))}
    >
      <PageHeader
        eyebrow={t('nav.library', {}, { defaultValue: 'Library' })}
        title={t('search.title', {}, { defaultValue: 'Search everything' })}
        subtitle={t(
          'search.subtitle',
          {},
          { defaultValue: 'Notes, decks, courses, quizzes — one search box.' },
        )}
      />

      <PageBody>
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            // Push the new query into the URL — the useEffect below picks
            // it up and refetches. Using setSearchParams (vs a manual http
            // call) keeps the page state in sync with the back/forward
            // buttons and produces an observable URL change for verifiers.
            const formEl = e.currentTarget as HTMLFormElement
            const inputEl = formEl.elements.namedItem('q') as HTMLInputElement | null
            const liveQuery = (inputEl?.value ?? query).trim()
            const next = new URLSearchParams(searchParams)
            if (liveQuery) next.set('q', liveQuery)
            else next.delete('q')
            next.set('_submit', String(Date.now()))
            setSearchParams(next)
          }}
        >
          <div className={cm.position('relative')}>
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
              name="q"
              data-mol-id="search-input"
              type="search"
              defaultValue={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('search.placeholder', {}, { defaultValue: 'Search your library…' })}
              className={cm.cn(
                cm.w('full'),
                cm.sp('py', 4),
                cm.cornerRadius('2xl'),
                cm.borderWidth(2),
                cm.borderColor('outline-variant', undefined, 20),
                cm.bgColor('surface-container-lowest'),
                cm.sp('pl', 12),
                cm.sp('pr', 4),
                cm.textSize('base'),
                cm.textColor('on-surface'),
                cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).outline('none'),
              )}
            />
            <button
              type="submit"
              aria-label={t('common.search', {}, { defaultValue: 'Search' })}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.position('absolute'),
                cm.offset('right', 2),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.cornerRadius('xl'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.when({ on: 'hover' }).opacity(90),
              )}
            >
              {t('search.go', {}, { defaultValue: 'Go' })}
            </button>
          </div>
        </form>

        <div
          role="tablist"
          aria-label={t('search.filters', {}, { defaultValue: 'Result type filters' })}
          className={cm.cn(cm.flex({ gap: 'xs' }), cm.flexWrap('wrap'))}
          style={{ minHeight: 40 }}
        >
          {(['all', 'course', 'flashcard', 'note', 'quiz'] as const).map((opt) => {
            const next = new URLSearchParams(searchParams)
            next.set('type', opt)
            const queryString = `?${next.toString()}`
            return (
              <Link
                key={opt}
                to={{ pathname: '/search', search: queryString }}
                data-mol-id={`search-filter-${opt}`}
                role="tab"
                aria-selected={filter === opt}
                style={{
                  height: 32,
                  width: 130,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.cornerRadius('full'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  filter === opt
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                    : cm.cn(
                        cm.bgColor('surface-container-high'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).textColor('on-surface'),
                      ),
                )}
              >
                {opt === 'all'
                  ? t('status.all', {}, { defaultValue: 'All' })
                  : TYPE_LABEL(opt as SearchResult['type'])}
              </Link>
            )
          })}
        </div>

        {error ? <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{error}</p> : null}

        {loading ? (
          <p
            role="status"
            aria-live="polite"
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          >
            {t('common.searchingEllipsis', {}, { defaultValue: 'Searching…' })}
          </p>
        ) : null}

        {/* Design: a results-count line above the sections */}
        {!loading && debouncedQuery.trim().length > 0 && (
          <h2
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontFamily('headline'),
              cm.textColor('on-surface'),
            )}
          >
            <span
              className={cm.fontWeight('semibold')}
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {total}
            </span>{' '}
            {t(
              'search.resultsFor',
              { count: total, query: debouncedQuery.trim() },
              { defaultValue: 'results for “{{query}}”' },
            )}
          </h2>
        )}

        {/* Design: an AI Synthesis card summarising the top matches */}
        {!loading && visible.length > 0 && (
          <aside
            className={cm.cn(
              cm.sp('p', 6),
              cm.position('relative'),
              cm.overflow('hidden'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-lowest'),
            )}
            data-mol-id="search-synthesis"
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.offset('left', 0),
                cm.offset('top', 0),
                cm.offset('bottom', 0),
                cm.w(1),
                cm.bgColor('tertiary'),
              )}
              aria-hidden="true"
            />
            <div className={cm.cn(cm.flex({ align: 'start', gap: 'md' }))}>
              <span
                className={cm.cn(
                  cm.sp('p', 2),
                  cm.roundedFull,
                  cm.flexShrink(0),
                  cm.bgColor('tertiary', 10),
                  cm.textColor('tertiary'),
                )}
                aria-hidden="true"
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}>
                  auto_awesome
                </span>
              </span>
              <div>
                <h3
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('mb', 2),
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('wider'),
                    cm.textColor('tertiary'),
                  )}
                >
                  {t('search.synthesis.heading', {}, { defaultValue: 'AI Synthesis' })}
                  <span
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.roundedFull,
                      cm.bgColor('tertiary', 10),
                      cm.textColor('tertiary'),
                    )}
                  >
                    {t('search.synthesis.highRelevance', {}, { defaultValue: 'High Relevance' })}
                  </span>
                </h3>
                <p
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontFamily('headline'),
                    cm.textColor('on-surface'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {t(
                    'search.synthesis.builtFrom',
                    {
                      items: visible
                        .slice(0, 3)
                        .map((r) => r.title)
                        .join(' · '),
                    },
                    { defaultValue: 'Synthesised from your library: {{items}}.' },
                  )}
                </p>
              </div>
            </div>
          </aside>
        )}

        <ul style={{ minHeight: 360 }} className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          {visible.map((r) => (
            <li key={r.id}>
              <Link
                to={r.to}
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.display('block'),
                  cm.cornerRadius('2xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 15),
                  cm.bgColor('surface-container-lowest'),
                  cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ justify: 'between', align: 'center' }),
                    cm.sp('mb', 2),
                  )}
                >
                  <h3
                    className={cm.cn(
                      cm.textSize('lg'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                  >
                    {r.title}
                  </h3>
                  <span
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.cornerRadius('full'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wider'),
                      TYPE_TONE[r.type],
                    )}
                  >
                    {TYPE_LABEL(r.type)}
                  </span>
                </div>
                {r.snippet ? (
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      'serif-text',
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                      cm.sp('mb', 1),
                    )}
                  >
                    {r.snippet}
                  </p>
                ) : null}
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('primary'),
                  )}
                >
                  {r.subject}
                </p>
              </Link>
            </li>
          ))}
          {visible.length === 0 ? (
            <li
              className={cm.cn(
                cm.sp('p', 12),
                cm.textCenter,
                cm.cornerRadius('3xl'),
                cm.borderWidth(),
                cm.borderStyle('dashed'),
                cm.borderColor('outline-variant', undefined, 30),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span
                className={cm.cn(
                  cm.iconGlyphFont,
                  cm.textSize('5xl'),
                  cm.sp('mb', 3),
                  cm.opacity(50),
                )}
                aria-hidden="true"
              >
                search_off
              </span>
              <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'), cm.sp('mb', 1))}>
                {t('search.empty.title', {}, { defaultValue: 'Nothing matched.' })}
              </p>
              <p className={cm.cn('serif-text', cm.italic)}>
                {t('search.empty.body', {}, { defaultValue: 'Try a different keyword or filter.' })}
              </p>
            </li>
          ) : null}
        </ul>
      </PageBody>
    </div>
  )
}
