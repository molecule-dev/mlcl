/**
 * Search — /search global results across threads.
 *
 * Layout: search input + sort/range filters → tabs (All / Threads / Comments
 * / Communities / Users) → highlighted results.
 *
 * Threads are loaded from `GET /api/threads/search?q=...`. Communities
 * matched against the loaded category list. Comments + users are
 * placeholders until those endpoints land.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'

import { getClient as getHttpClient } from '@molecule/app-http'
import { error as logError } from '@molecule/app-logger'
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { CategoryCard, type CategoryCardData } from '../components/CategoryCard.js'
import { ThreadRow } from '../components/ThreadRow.js'
import { type ApiThread, decorateApiThreadToRow } from '../utils/threads.js'

const TABS = [
  { id: 'all', labelKey: 'search.tabAll', defaultLabel: 'All' },
  { id: 'threads', labelKey: 'search.tabThreads', defaultLabel: 'Threads' },
  { id: 'communities', labelKey: 'search.tabCommunities', defaultLabel: 'Communities' },
] as const

const SORTS = [
  { id: 'relevance', labelKey: 'search.sortRelevance', defaultLabel: 'Relevance' },
  { id: 'top', labelKey: 'search.sortTop', defaultLabel: 'Top' },
  { id: 'new', labelKey: 'search.sortNew', defaultLabel: 'New' },
] as const

interface ApiCategory {
  id: string
  slug: string
  name: string
  description?: string | null
  color?: string | null
  icon?: string | null
  subscriber_count?: number | null
}

function highlight(text: string, query: string, cm: ReturnType<typeof getClassMap>) {
  if (!query) return text
  const safe = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  if (!safe) return text
  const re = new RegExp(`(${safe})`, 'gi')
  const parts = text.split(re)
  // split() with a capture group places matches at odd indices — checking
  // `re.test(part)` here would be buggy (the /g flag advances lastIndex
  // between calls, so identical matches alternate true/false).
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <mark
        key={`${part}-${idx}`}
        className={cm.cn(cm.cornerRadius('default'), cm.sp('px', 0.5))}
        style={{
          backgroundColor: 'var(--color-karma-light, var(--color-karma-light))',
          color: 'var(--color-rep-veteran-fg, #c48a18)',
        }}
      >
        {part}
      </mark>
    ) : (
      <span key={`${part}-${idx}`}>{part}</span>
    ),
  )
}

function isLikelyEmoji(value: string | null | undefined): boolean {
  if (!value) return false
  return /[\p{Extended_Pictographic}\u{1F300}-\u{1FAFF}]/u.test(value)
}

function categoryToCard(c: ApiCategory): CategoryCardData {
  const isEmoji = isLikelyEmoji(c.icon)
  return {
    slug: c.slug,
    name: c.name,
    description: c.description ?? '',
    emoji: isEmoji ? (c.icon ?? undefined) : undefined,
    icon: isEmoji ? undefined : (c.icon ?? undefined),
    subscribers: c.subscriber_count ?? 0,
    accentColor: c.color ?? undefined,
  }
}

export function Search() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('all')
  const [sort, setSort] = useState<(typeof SORTS)[number]['id']>('relevance')
  const [threads, setThreads] = useState<ApiThread[]>([])
  const [categories, setCategories] = useState<ApiCategory[]>([])
  const [loading, setLoading] = useState(false)
  const [resolvedOnly, setResolvedOnly] = useState(false)
  const [hasReplies, setHasReplies] = useState(false)
  const [minReplies, setMinReplies] = useState(0)

  useEffect(() => {
    let mounted = true
    void (async () => {
      try {
        const http = getHttpClient()
        const res = await http.get<ApiCategory[]>('/api/categories')
        if (!mounted) return
        setCategories(res.data ?? [])
      } catch (error) {
        logError('search.loadCategories', error)
        if (mounted) setCategories([])
      }
    })()
    return () => {
      mounted = false
    }
  }, [])

  const runSearch = useCallback(async (q: string) => {
    if (!q.trim()) {
      setThreads([])
      return
    }
    setLoading(true)
    try {
      const http = getHttpClient()
      const res = await http.get<{ hits?: ApiThread[]; data?: ApiThread[] }>(
        `/api/threads/search?q=${encodeURIComponent(q)}&limit=25`,
      )
      const hits = res.data.hits ?? res.data.data ?? []
      setThreads(hits)
    } catch (error) {
      logError('search.runSearch', error)
      setThreads([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const id = setTimeout(() => {
      void runSearch(query)
    }, 250)
    return () => clearTimeout(id)
  }, [query, runSearch])

  const sortedThreads = useMemo(() => {
    const copy = [...threads]
    if (sort === 'top') {
      copy.sort((a, b) => (b.vote_score ?? 0) - (a.vote_score ?? 0))
    } else if (sort === 'new') {
      copy.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    }
    return copy
  }, [threads, sort])

  const visibleThreads = useMemo(() => {
    return sortedThreads.filter((th) => {
      if (resolvedOnly && th.status !== 'resolved') return false
      const replies = th.reply_count ?? 0
      if (hasReplies && replies === 0) return false
      if (replies < minReplies) return false
      return true
    })
  }, [sortedThreads, resolvedOnly, hasReplies, minReplies])

  const matchedCommunities = useMemo(() => {
    if (!query.trim()) return []
    const q = query.trim().toLowerCase()
    return categories
      .filter(
        (c) =>
          c.slug.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          (c.description ?? '').toLowerCase().includes(q),
      )
      .slice(0, 6)
      .map(categoryToCard)
  }, [categories, query])

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 11 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('common.search', {}, { defaultValue: 'Search' })}
        </span>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('p', 2),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.bgColor('surface'),
            cm.when({ on: 'focus-within' }).borderColor('primary'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'), cm.sp('ml', 3))}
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
              { defaultValue: 'Search threads, communities…' },
            )}
            className={cm.cn(
              cm.textSize('base'),
              cm.flexFactor(1),
              cm.bgColor('transparent'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              cm.when({ on: 'focus' }).outline('none'),
            )}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t('search.clear', {}, { defaultValue: 'Clear' })}
              className={cm.cn(
                cm.sp('mr', 2),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>close</span>
            </button>
          )}
        </div>
      </div>

      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
          cm.flexWrap('wrap'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}>
          {TABS.map((current) => {
            const isActive = current.id === tab
            return (
              <button
                key={current.id}
                type="button"
                onClick={() => setTab(current.id)}
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('full'),
                  cm.transition('colors'),
                  isActive
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                    : cm.cn(
                        cm.borderWidth(),
                        cm.borderColor('outline-variant', undefined, 40),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-low', 60),
                      ),
                )}
              >
                {t(current.labelKey, {}, { defaultValue: current.defaultLabel })}
              </button>
            )
          })}
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
          <label
            htmlFor="search-sort"
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('xs'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('search.sortLabel', {}, { defaultValue: 'Sort' })}
          </label>
          <select
            id="search-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface'),
              cm.textColor('on-surface'),
            )}
          >
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {t(s.labelKey, {}, { defaultValue: s.defaultLabel })}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!query.trim() && (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t(
            'search.startTyping',
            {},
            { defaultValue: 'Type a query above to search across threads and communities.' },
          )}
        </p>
      )}

      {/* Refine Search panel (design sidebar) — narrows thread hits client-side */}
      <aside
        data-mol-id="search-refine-panel"
        className={cm.cn(
          cm.sp('p', 5),
          cm.cornerRadius('xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface'),
          cm.shadow('sm'),
        )}
      >
        <h3
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.fontWeight('bold'),
            cm.sp('mb', 4),
            cm.textSize('base'),
            cm.textColor('on-surface'),
          )}
        >
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(8),
              cm.h(8),
              cm.cornerRadius('lg'),
              cm.bgColor('primary', 10),
              cm.flexShrink(0),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'), cm.textColor('primary'))}>
              tune
            </span>
          </span>
          {t('search.refineTitle', {}, { defaultValue: 'Refine Search' })}
        </h3>
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          <label
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.textSize('sm'),
              cm.textColor('on-surface'),
              cm.cursor('pointer'),
            )}
          >
            <input
              type="checkbox"
              checked={resolvedOnly}
              onChange={(e) => setResolvedOnly(e.target.checked)}
              data-mol-id="search-refine-resolved"
              className={cm.cn(
                cm.w(4),
                cm.h(4),
                cm.cornerRadius('default'),
                cm.borderColor('outline-variant'),
                cm.accentColor('primary'),
              )}
            />
            {t('search.refineResolvedOnly', {}, { defaultValue: 'Resolved questions only' })}
          </label>
          <label
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.textSize('sm'),
              cm.textColor('on-surface'),
              cm.cursor('pointer'),
            )}
          >
            <input
              type="checkbox"
              checked={hasReplies}
              onChange={(e) => setHasReplies(e.target.checked)}
              data-mol-id="search-refine-has-replies"
              className={cm.cn(
                cm.w(4),
                cm.h(4),
                cm.cornerRadius('default'),
                cm.borderColor('outline-variant'),
                cm.accentColor('primary'),
              )}
            />
            {t('search.refineHasReplies', {}, { defaultValue: 'Has replies' })}
          </label>
          <div
            className={cm.cn(
              cm.sp('mt', 2),
              cm.sp('pt', 4),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 30),
            )}
          >
            <label
              htmlFor="search-min-replies"
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.sp('mb', 2),
                cm.display('block'),
                cm.textColor('on-surface'),
              )}
            >
              {t(
                'search.refineMinReplies',
                { count: minReplies },
                { defaultValue: 'Minimum replies: {{count}}' },
              )}
            </label>
            <input
              id="search-min-replies"
              type="range"
              min={0}
              max={25}
              step={1}
              value={minReplies}
              onChange={(e) => setMinReplies(Number(e.target.value))}
              data-mol-id="search-refine-min-replies"
              className={cm.cn(cm.w('full'), cm.accentColor('primary'), cm.cursor('pointer'))}
            />
          </div>
        </div>
      </aside>

      {(tab === 'all' || tab === 'threads') && query.trim() && (
        <section className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          {tab === 'all' && (
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('search.threadsHeading', {}, { defaultValue: 'Threads' })}
            </h2>
          )}
          {loading && (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('common.searchingEllipsis', {}, { defaultValue: 'Searching…' })}
            </p>
          )}
          {!loading && visibleThreads.length === 0 && (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('search.empty', {}, { defaultValue: 'No threads match.' })}
            </p>
          )}
          {visibleThreads.map((th) => {
            const row = decorateApiThreadToRow(th, null)
            return (
              <div key={row.id} className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                <ThreadRow thread={row} />
                {row.excerpt && (
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.sp('px', 4),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {highlight(row.excerpt, query, cm)}
                  </p>
                )}
              </div>
            )
          })}
        </section>
      )}

      {(tab === 'all' || tab === 'communities') && query.trim() && (
        <section className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          {tab === 'all' && (
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('search.communitiesHeading', {}, { defaultValue: 'Communities' })}
            </h2>
          )}
          {matchedCommunities.length === 0 && (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('search.communitiesEmpty', {}, { defaultValue: 'No communities match.' })}
            </p>
          )}
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(3),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
            )}
          >
            {matchedCommunities.map((c) => (
              <CategoryCard key={c.slug} category={c} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

export default Search
