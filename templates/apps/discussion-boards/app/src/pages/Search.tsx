import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

type ClassMap = ReturnType<typeof getClassMap>

import type { ThreadStatus } from '../components/ThreadRow.js'

interface SearchResult {
  id: string
  kind?: 'thread' | 'post' | 'user'
  slug?: string
  title: string
  excerpt?: string
  highlight?: string[]
  author: { username: string; reputation?: number }
  category?: { name: string; slug: string; color?: string }
  reply_count?: number
  view_count?: number
  last_activity_at?: string
  statuses?: ThreadStatus[]
}

const FILTERS: Array<{
  key: 'all' | 'threads' | 'posts' | 'users'
  defaultLabel: string
  icon: string
}> = [
  { key: 'all', defaultLabel: 'Everything', icon: 'apps' },
  { key: 'threads', defaultLabel: 'Threads', icon: 'forum' },
  { key: 'posts', defaultLabel: 'Posts', icon: 'chat_bubble' },
  { key: 'users', defaultLabel: 'People', icon: 'person' },
]

const highlight = (_cm: ClassMap, text: string, terms: string[]) => {
  if (!terms.length) return text
  const pattern = new RegExp(
    `(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
    'ig',
  )
  const parts = text.split(pattern)
  return parts.map((part, i) =>
    pattern.test(part) ? (
      <mark
        key={i}
        style={{
          background: 'var(--color-pinned-light)',
          color: 'var(--color-reputation)',
          borderRadius: 2,
        }}
      >
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    ),
  )
}

export function Search() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'threads' | 'posts' | 'users'>('all')
  const [results, setResults] = useState<SearchResult[]>([])
  const [resultsReady, setResultsReady] = useState(false)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setResultsReady(false)

    if (!query.trim()) {
      setResults([])
      setError(null)
      return
    }
    let cancelled = false
    setLoading(true)
    const handle = window.setTimeout(() => {
      http
        .get<{ data: SearchResult[] }>(`/api/search?q=${encodeURIComponent(query)}&type=${filter}`)
        .then((res) => {
          if (cancelled) return
          setResults(res?.data?.data ?? [])
          setResultsReady(true)
          setError(null)
        })
        .catch((e) => {
          if (cancelled) return
          setResults([])
          setResultsReady(true)
          setError(e instanceof Error ? e.message : 'Search failed')
        })
        .finally(() => !cancelled && setLoading(false))
    }, 220)
    return () => {
      cancelled = true
      window.clearTimeout(handle)
    }
  }, [http, query, filter])

  const groupedTerms = useMemo(() => query.split(/\s+/).filter((t) => t.length > 1), [query])

  return (
    <div className={cm.cn(cm.stack(6))}>
      <header className={cm.stack(2)}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing({ em: 0.3 }),
            cm.textColor('primary'),
          )}
        >
          {t('search.eyebrow', {}, { defaultValue: 'Search the agora' })}
        </span>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('search.heading', {}, { defaultValue: 'Find a thread, a post, a person.' })}
        </h1>
      </header>

      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface-container-lowest'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 30),
          cm.shadow('sm'),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))} aria-hidden>
          search
        </span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t(
            'search.placeholder',
            {},
            { defaultValue: 'Search the full archive — try a phrase or @username' },
          )}
          className={cm.cn(
            cm.sp('px', 2),
            cm.flexFactor(1),
            cm.bgColor('transparent'),
            cm.borderWidth(0),
            cm.outline('none'),
            cm.textSize('base'),
            cm.textColor('on-surface'),
            cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
          )}
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            className={cm.cn(
              cm.sp('p', 1),
              cm.roundedFull,
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
            )}
            aria-label={t('search.clear', {}, { defaultValue: 'Clear search' })}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden>
              close
            </span>
          </button>
        )}
      </div>

      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
        {FILTERS.map((f) => {
          const active = filter === f.key
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(2),
                cm.textSize('xs'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.transition('colors'),
                active
                  ? cm.cn(
                      cm.bgColor('primary'),
                      cm.textColor('on-primary'),
                      cm.shadow('sm'),
                      cm.shadowColor('primary', 30),
                    )
                  : cm.cn(
                      cm.bgColor('surface-container'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                      cm.textColor('on-surface-variant'),
                    ),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden>
                {f.icon}
              </span>
              {t(`search.filter.${f.key}`, {}, { defaultValue: f.defaultLabel })}
            </button>
          )
        })}
        <span className={cm.cn(cm.flex1)} />
        <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {loading
            ? t('search.searching', {}, { defaultValue: 'Searching…' })
            : t(
                'search.resultsCount',
                { count: results.length.toLocaleString() },
                { defaultValue: '{{count}} results' },
              )}
        </span>
      </div>

      {error && (
        <p
          className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'), cm.italic)}
          role="alert"
        >
          {error}
        </p>
      )}

      {!query.trim() ? (
        <p className={cm.textMuted}>
          {t('search.prompt', {}, { defaultValue: 'Type a query to search threads.' })}
        </p>
      ) : loading ? (
        <p className={cm.textMuted}>
          {t('common.searchingEllipsis', {}, { defaultValue: 'Searching…' })}
        </p>
      ) : resultsReady && results.length === 0 ? (
        <p className={cm.textMuted}>
          {t('search.empty', {}, { defaultValue: 'No matches. Try a different phrase.' })}
        </p>
      ) : (
        <div className={cm.stack(3)}>
          {results.map((result) => {
            const isUser = result.kind === 'user'
            const target = isUser
              ? `/u/${result.author.username}`
              : `/t/${result.slug ?? result.id}`
            return (
              <article
                key={result.id}
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.stack(2),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface-container-lowest'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant', undefined, 30),
                  cm.when({ on: 'hover' }).borderColor('primary', undefined, 40),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.transition('all'),
                )}
              >
                <div
                  className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}
                >
                  {isUser && (
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.fontWeight('bold'),
                        cm.roundedFull,
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.gap(1),
                        cm.sp('py', 0.5),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.bgColor('primary', 10),
                        cm.textColor('primary'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))}
                        aria-hidden
                      >
                        person
                      </span>
                      {t('search.filter.users', {}, { defaultValue: 'People' })}
                    </span>
                  )}
                  {result.category && (
                    <span
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.fontWeight('bold'),
                        cm.roundedFull,
                        cm.sp('py', 0.5),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        cm.textColor('on-surface-variant'),
                        cm.bgColor('surface-container'),
                      )}
                      style={
                        result.category.color
                          ? { boxShadow: `inset 3px 0 0 0 ${result.category.color}` }
                          : undefined
                      }
                    >
                      {result.category.name}
                    </span>
                  )}
                  {result.statuses?.map((status) => (
                    <span
                      key={status}
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.fontWeight('bold'),
                        cm.roundedFull,
                        cm.sp('py', 0.5),
                        cm.textSize({ px: 10 }),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        status === 'pinned'
                          ? cm.cn(cm.bgColor('warning-light'), cm.textColor('warning'))
                          : status === 'hot'
                            ? cm.cn(cm.bgColor('error-light'), cm.textColor('error'))
                            : status === 'resolved'
                              ? cm.cn(cm.bgColor('success-light'), cm.textColor('success'))
                              : cm.cn(cm.bgColor('border'), cm.textColor('foreground-secondary')),
                      )}
                    >
                      {t(`threadRow.status.${status}`, {}, { defaultValue: status })}
                    </span>
                  ))}
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  <Link
                    to={target}
                    className={cm.cn(
                      cm.when({ on: 'hover' }).textColor('primary'),
                      cm.transition('colors'),
                    )}
                  >
                    {highlight(cm, result.title, groupedTerms)}
                  </Link>
                </h3>
                {result.excerpt && (
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.lineHeight('relaxed'),
                      cm.lineClamp(3),
                    )}
                    style={{ fontFamily: 'var(--mol-font-serif, Georgia, serif)' }}
                  >
                    {highlight(cm, result.excerpt, groupedTerms)}
                  </p>
                )}
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'md' }),
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.flexWrap('wrap'),
                  )}
                >
                  <Link
                    to={`/u/${result.author.username}`}
                    className={cm.cn(
                      cm.fontWeight('semibold'),
                      cm.textColor('primary'),
                      cm.when({ on: 'hover' }).textDecoration('underline'),
                    )}
                  >
                    {`@${result.author.username}`}
                  </Link>
                  {!isUser && (
                    <>
                      <span className={cm.textColor('on-surface-variant')}>·</span>
                      <span>
                        {t(
                          'search.replies',
                          { count: (result.reply_count ?? 0).toLocaleString() },
                          { defaultValue: '{{count}} replies' },
                        )}
                      </span>
                      <span className={cm.textColor('on-surface-variant')}>·</span>
                      <span>
                        {t(
                          'common.countViews',
                          { count: (result.view_count ?? 0).toLocaleString() },
                          { defaultValue: '{{count}} views' },
                        )}
                      </span>
                    </>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default Search
