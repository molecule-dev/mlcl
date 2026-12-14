/**
 * Search — /search global search across announcements, channels, people.
 *
 * Scrappy client-side full-text match against the live announcement
 * list, category list, and team roster. Highlights matches in the
 * snippet with <mark> tags. Filter chips switch which result class is
 * shown.
 */
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { type ApiAnnouncement, type ApiCategory, categoryColor } from '../lib/announcements.js'

interface ApiTeamMember {
  id: string
  name: string
  email: string | null
  username: string | null
  role: string | null
  isAdmin: boolean
  isMe: boolean
}

interface SearchHit {
  id: string
  type: 'announcement' | 'person' | 'channel'
  title: string
  snippet: string
  meta: string
  href: string
}

const TYPE_CONFIG: Record<
  string,
  { icon: string; color: string; labelKey: string; defaultLabel: string }
> = {
  announcement: {
    icon: 'campaign',
    color: 'var(--mol-color-primary, #4f46e5)',
    labelKey: 'search.typeAnnouncement',
    defaultLabel: 'Announcement',
  },
  person: {
    icon: 'person',
    color: 'var(--color-mention, #7c3aed)',
    labelKey: 'search.typePerson',
    defaultLabel: 'Person',
  },
  channel: {
    icon: 'tag',
    color: 'var(--mol-color-secondary, #06b6d4)',
    labelKey: 'search.typeChannel',
    defaultLabel: 'Channel',
  },
}

const FILTERS = [
  { id: 'all', labelKey: 'search.filterAll', defaultLabel: 'All' },
  { id: 'announcement', labelKey: 'search.filterAnn', defaultLabel: 'Announcements' },
  { id: 'channel', labelKey: 'search.filterChan', defaultLabel: 'Channels' },
  { id: 'person', labelKey: 'search.filterPeople', defaultLabel: 'People' },
] as const

function renderHighlighted(haystack: string, needle: string): ReactNode {
  const q = needle.trim()
  if (!q) return haystack
  const lower = haystack.toLowerCase()
  const lowerQ = q.toLowerCase()
  const parts: ReactNode[] = []
  let pos = 0
  let idx = lower.indexOf(lowerQ, pos)
  while (idx !== -1) {
    if (idx > pos) parts.push(haystack.slice(pos, idx))
    parts.push(<mark key={idx}>{haystack.slice(idx, idx + q.length)}</mark>)
    pos = idx + q.length
    idx = lower.indexOf(lowerQ, pos)
  }
  if (pos < haystack.length) parts.push(haystack.slice(pos))
  return parts
}

function snippet(haystack: string, needle: string, max = 160): string {
  if (!needle.trim()) return haystack.slice(0, max)
  const idx = haystack.toLowerCase().indexOf(needle.toLowerCase())
  if (idx < 0) return haystack.slice(0, max)
  const start = Math.max(0, idx - 40)
  const end = Math.min(haystack.length, start + max)
  return (start > 0 ? '…' : '') + haystack.slice(start, end) + (end < haystack.length ? '…' : '')
}

export function Search() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [searchParams, setSearchParams] = useSearchParams()

  const listRoute = useListRoute({ filters: { q: {} } })

  // Honor ?q= so search links from elsewhere in the app land here
  // pre-filled. Treat the URL as the source of truth on first render
  // AND when the user navigates with the browser back/forward — without
  // this, /search?q=foo opens an empty input (silent regression for
  // any feature that links into search with a query).
  const initialQuery = listRoute.filters.q ?? ''
  const [query, setQuery, fillQuery] = useForm({
    defaultValues: { value: initialQuery },
    resetKey: JSON.stringify([searchParams.toString()]),
  }).asState('value')
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('all')

  useEffect(() => {
    const next = listRoute.filters.q ?? ''
    fillQuery(next)
    // We only want this re-sync when the URL itself changes, not
    // when the input does — `setSearchParams` below handles the
    // input → URL direction.
  }, [fillQuery, listRoute.filters.q])
  const [announcements, setAnnouncements] = useState<ApiAnnouncement[]>([])
  const [categories, setCategories] = useState<ApiCategory[]>([])
  const [team, setTeam] = useState<ApiTeamMember[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get<ApiAnnouncement[]>('/announcements'),
      http.get<ApiCategory[]>('/categories'),
      http.get<ApiTeamMember[]>('/team'),
    ])
      .then(([annsR, catsR, teamR]) => {
        if (cancelled) return
        setAnnouncements(annsR.data)
        setCategories(catsR.data)
        setTeam(Array.isArray(teamR.data) ? teamR.data : [])
      })
      .catch((e) => {
        // Surface the failure — an empty result must never masquerade as
        // "no matches" when the data never loaded.
        if (!cancelled) setError(e instanceof Error ? e.message : String(e))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http])

  const hits = useMemo<SearchHit[]>(() => {
    const metaAnnouncement = t('search.metaAnnouncement', {}, { defaultValue: 'announcement' })
    const q = query.trim().toLowerCase()
    if (!q) {
      // No query — show all published announcements as default
      return announcements
        .filter((a) => a.status === 'published')
        .slice(0, 10)
        .map((a) => {
          const cat = categories.find((c) => c.id === a.category_id)
          return {
            id: `ann:${a.id}`,
            type: 'announcement' as const,
            title: a.title,
            snippet: snippet(a.body, '', 160),
            meta: cat?.name ? `#${cat.name}` : metaAnnouncement,
            href: `/announcement/${a.id}`,
          }
        })
    }
    const out: SearchHit[] = []

    if (filter === 'all' || filter === 'announcement') {
      for (const a of announcements) {
        if (a.status !== 'published') continue
        const inTitle = a.title.toLowerCase().includes(q)
        const inBody = a.body.toLowerCase().includes(q)
        if (!inTitle && !inBody) continue
        const cat = categories.find((c) => c.id === a.category_id)
        const source = inBody ? a.body : a.title
        out.push({
          id: `ann:${a.id}`,
          type: 'announcement',
          title: a.title,
          snippet: snippet(source, q, 200),
          meta: cat?.name ? `#${cat.name}` : metaAnnouncement,
          href: `/announcement/${a.id}`,
        })
      }
    }

    if (filter === 'all' || filter === 'channel') {
      for (const c of categories) {
        if (!c.name?.toLowerCase().includes(q)) continue
        const matches = announcements.filter((a) => a.category_id === c.id).length
        out.push({
          id: `chan:${c.id}`,
          type: 'channel',
          title: `#${c.name}`,
          snippet: t(
            'search.channelSnippet',
            { count: matches },
            { defaultValue: '{{count}} announcements posted to this channel.' },
          ),
          meta: t('search.metaChannel', {}, { defaultValue: 'channel' }),
          href: `/feed?channel=${c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        })
      }
    }

    if (filter === 'all' || filter === 'person') {
      for (const m of team) {
        const blob = `${m.name} ${m.email ?? ''} ${m.username ?? ''} ${m.role ?? ''}`.toLowerCase()
        if (!blob.includes(q)) continue
        out.push({
          id: `person:${m.id}`,
          type: 'person',
          title: m.name,
          snippet: `${m.email ?? m.username ?? ''}${m.role ? ` · ${m.role}` : ''}`,
          meta: m.isAdmin
            ? t('search.metaAdmin', {}, { defaultValue: 'admin' })
            : t('search.metaTeammate', {}, { defaultValue: 'teammate' }),
          href: m.isMe ? '/profile' : '/people',
        })
      }
    }

    return out
  }, [announcements, categories, team, query, filter, t])

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'lg' }))}>
      <header className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 11 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('search.eyebrow', {}, { defaultValue: 'Find anything' })}
        </span>
        <h1
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('3xl'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {t('search.title', { appName: APP_NAME }, { defaultValue: 'Search {{appName}}' })}
        </h1>
      </header>

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('xl'),
            cm.borderWidth(),
            cm.borderColor('error', undefined, 40),
            cm.bgColor('error-container', 40),
            cm.textColor('on-error-container'),
          )}
        >
          {t(
            'search.loadError',
            { message: error },
            { defaultValue: 'Could not load search data: {{message}}' },
          )}
        </div>
      )}

      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('p', 4),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface'),
        )}
      >
        <span
          className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
          aria-hidden="true"
        >
          search
        </span>
        <input
          type="search"
          data-testid="search-input"
          value={query}
          onChange={(e) => {
            const next = e.target.value
            setQuery(next)
            // Reflect the query into the URL so deep-links and reload
            // preserve what the user is searching for. Use replace so
            // every keystroke doesn't pile a new history entry.
            const params = new URLSearchParams(searchParams)
            if (next) params.set('q', next)
            else params.delete('q')
            setSearchParams(params, { replace: true })
          }}
          placeholder={t(
            'search.placeholder',
            {},
            { defaultValue: 'Search by title, body, channel, or teammate…' },
          )}
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.textSize('lg'),
            cm.flexFactor(1),
            cm.bgColor('transparent'),
            cm.textColor('on-surface'),
            cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
            cm.when({ on: 'focus' }).outline('none'),
          )}
        />
      </div>

      <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}>
        {FILTERS.map((chip) => {
          const isActive = filter === chip.id
          return (
            <button
              key={chip.id}
              type="button"
              data-testid={`search-filter-${chip.id}`}
              onClick={() => setFilter(chip.id)}
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.sp('px', 3),
                cm.sp('py', 1.5),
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
              {t(chip.labelKey, {}, { defaultValue: chip.defaultLabel })}
            </button>
          )
        })}
      </div>

      <section
        data-testid="search-results"
        className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}
      >
        {loading ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('search.loading', {}, { defaultValue: 'Loading index…' })}
          </p>
        ) : hits.length === 0 ? (
          <p
            data-testid="search-empty"
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          >
            {query.trim()
              ? t('search.emptyQuery', { query }, { defaultValue: 'No results for "{{query}}".' })
              : t('search.emptyAll', {}, { defaultValue: 'Nothing to search yet.' })}
          </p>
        ) : (
          <ul
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.cornerRadius('xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.bgColor('surface'),
              cm.divider('y'),
              cm.dividerColor('outline-variant', 30),
              cm.overflow('hidden'),
            )}
          >
            {hits.map((r) => {
              const cfg = TYPE_CONFIG[r.type]!
              const cat = categories.find((c) => `#${c.name}` === r.meta)
              const accent = cat ? categoryColor(cat) : cfg.color
              return (
                <li key={r.id}>
                  <Link
                    to={r.href}
                    className={cm.cn(
                      cm.flex({ align: 'start', gap: 'md' }),
                      cm.sp('p', 4),
                      'group',
                      cm.transition('colors'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low', 40),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(10),
                        cm.h(10),
                        cm.roundedFull,
                        cm.flexShrink(0),
                      )}
                      style={{ backgroundColor: `${accent}1f`, color: accent }}
                      aria-hidden="true"
                    >
                      <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>{cfg.icon}</span>
                    </span>
                    <div
                      className={cm.cn(
                        cm.flex({ direction: 'col', gap: 'xs' }),
                        cm.flexFactor(1),
                        cm.minW(0),
                      )}
                    >
                      <div
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 'sm' }),
                          cm.flexWrap('wrap'),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.fontWeight('bold'),
                            cm.sp('px', 2),
                            cm.sp('py', 0.5),
                            cm.cornerRadius('full'),
                            cm.textSize({ px: 10 }),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                          )}
                          style={{ backgroundColor: `${cfg.color}1f`, color: cfg.color }}
                        >
                          {t(cfg.labelKey, {}, { defaultValue: cfg.defaultLabel })}
                        </span>
                        <span
                          className={cm.cn(
                            cm.fontWeight('semibold'),
                            cm.textSize('base'),
                            cm.minW(0),
                            cm.wordBreak('words'),
                            cm.textColor('on-surface'),
                            cm.when({ group: 'hover' }).textColor('primary'),
                            cm.transition('colors'),
                          )}
                        >
                          {renderHighlighted(r.title, query)}
                        </span>
                      </div>
                      <p
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.textColor('on-surface-variant'),
                          cm.lineHeight('relaxed'),
                          cm.when({ descendants: 'mark' }).bgColor('acknowledged-light'),
                          cm.when({ descendants: 'mark' }).textColor('on-surface'),
                          cm.when({ descendants: 'mark' }).fontWeight('semibold'),
                          cm.when({ descendants: 'mark' }).sp('px', 1),
                          cm.when({ descendants: 'mark' }).cornerRadius('default'),
                        )}
                      >
                        {r.type === 'channel' ? r.snippet : renderHighlighted(r.snippet, query)}
                      </p>
                      <span
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                      >
                        {r.meta}
                      </span>
                    </div>
                    <span
                      className={cm.cn(
                        cm.iconGlyphFont,
                        cm.textSize('base'),
                        cm.textColor('on-surface-variant', 60),
                        cm.flexShrink(0),
                        cm.sp('mt', 1),
                      )}
                      aria-hidden="true"
                    >
                      arrow_forward
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}

export default Search
