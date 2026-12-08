import { useCallback, useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { EventCard, type EventSummary } from '../components/EventCard.js'

const CATEGORIES = [
  { key: 'all', defaultLabel: 'All', icon: 'apps' },
  { key: 'music', defaultLabel: 'Music', icon: 'music_note' },
  { key: 'tech', defaultLabel: 'Tech', icon: 'memory' },
  { key: 'sports', defaultLabel: 'Sports', icon: 'sports_soccer' },
  { key: 'arts', defaultLabel: 'Arts', icon: 'palette' },
  { key: 'food', defaultLabel: 'Food & drink', icon: 'restaurant' },
  { key: 'business', defaultLabel: 'Business', icon: 'work' },
] as const

interface EventRow {
  id: string
  title: string
  category: string
  start_date: string
  start_time?: string | null
  venue?: string | null
  venue_address?: string | null
  city?: string | null
  min_price?: number | null
  status?: string | null
  tickets_total?: number | null
  tickets_sold?: number | null
}

function rowToSummary(row: EventRow): EventSummary {
  const isFree = (row.min_price ?? 0) === 0
  const sold = Number(row.tickets_sold ?? 0)
  const total = Number(row.tickets_total ?? 0)
  const isSoldOut = total > 0 && sold >= total
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    start_date: row.start_date,
    start_time: row.start_time ?? undefined,
    venue_name: row.venue ?? '',
    city: row.city ?? '',
    min_price: isFree ? undefined : Math.round(Number(row.min_price ?? 0) * 100),
    is_free: isFree,
    is_sold_out: isSoldOut || undefined,
  }
}

export function EventList() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [events, setEvents] = useState<EventSummary[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string>('all')

  const fetchEvents = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams()
      if (query) params.set('q', query)
      if (category && category !== 'all') params.set('category', category)
      const res = await http.get(`/api/events?${params.toString()}`)
      const rows = (res.data as EventRow[]) ?? []
      setEvents(rows.map(rowToSummary))
    } catch (e) {
      setError((e as Error).message ?? 'Failed to fetch events')
      setEvents([])
    } finally {
      setLoading(false)
    }
  }, [http, query, category])

  useEffect(() => {
    fetchEvents()
  }, [fetchEvents])

  const list = useMemo<EventSummary[]>(() => {
    const source = events ?? []
    return source.filter((evt) => {
      if (category !== 'all' && evt.category.toLowerCase() !== category) return false
      if (query && !evt.title.toLowerCase().includes(query.toLowerCase())) return false
      return true
    })
  }, [events, category, query])

  return (
    <div
      className={cm.cn(
        cm.sp('p', 8),
        cm.stack(8),
        cm.maxW('7xl'),
        cm.w('full'),
        cm.sp('mx', 'auto'),
      )}
      data-mol-id="page-event-list"
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'end', justify: 'between' }),
          cm.flexWrap('wrap'),
          cm.gap(4),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
              cm.sp('mb', 2),
            )}
          >
            {t('nav.discover', {}, { defaultValue: 'Discover' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('eventList.heading', {}, { defaultValue: 'What’s on near you' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 2),
              cm.textColor('on-surface-variant'),
              cm.maxW('xl'),
            )}
          >
            {t(
              'eventList.subtitle',
              {},
              {
                defaultValue:
                  'Browse curated picks from concerts to conferences. Filter by mood, vibe, or just see what’s happening this weekend.',
              },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setQuery('')
            setCategory('all')
          }}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2.5),
            cm.cornerRadius('full'),
            cm.borderWidth(),
            cm.borderColor('outline-variant'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.fontWeight('semibold'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
          )}
          data-mol-id="reset-filters"
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            tune
          </span>
          {t('eventList.resetFilters', {}, { defaultValue: 'Reset filters' })}
        </button>
      </header>

      {/* Search bar */}
      <div
        className={cm.cn(
          cm.position('relative'),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.shadow('md'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.sp('p', 2),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(2),
          cm.flexWrap('wrap'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.flexFactor(1),
            cm.minW({ px: 260 }),
            cm.sp('px', 4),
            cm.sp('py', 2),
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
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              'eventList.searchPlaceholder',
              {},
              { defaultValue: 'Concerts, conferences, your favorite venue…' },
            )}
            className={cm.cn(
              cm.w(0),
              cm.minW(0),
              cm.flexFactor(1),
              cm.bgColor('transparent'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
            )}
          />
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.borderWidth(undefined, 'left'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
            aria-hidden="true"
          >
            place
          </span>
          <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
            {t('eventList.location', {}, { defaultValue: 'New York · 25mi' })}
          </span>
        </div>
        <button
          type="button"
          onClick={() => fetchEvents()}
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.cornerRadius('xl'),
            cm.textColor('white'),
            cm.fontWeight('bold'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.shadow('md'),
            cm.shadowColor('primary', 30),
            cm.when({ on: 'hover' }).translateY(-0.5),
            cm.transition('transform'),
          )}
          style={{
            background: 'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
          }}
          data-mol-id="search-events"
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            search
          </span>
          {t('common.search', {}, { defaultValue: 'Search' })}
        </button>
      </div>

      {/* Category pills */}
      <div
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(2),
          cm.overflow('auto', 'x'),
          cm.sp('pb', 1),
        )}
      >
        {CATEGORIES.map((c) => {
          const active = category === c.key
          return (
            <button
              key={c.key}
              type="button"
              onClick={() => setCategory(c.key)}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.cornerRadius('full'),
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.whiteSpace('nowrap'),
                cm.borderWidth(),
                cm.transition('colors'),
                active
                  ? cm.cn(
                      cm.textColor('white'),
                      cm.borderColor('transparent'),
                      cm.shadow('md'),
                      cm.shadowColor('primary', 30),
                    )
                  : cm.cn(
                      cm.borderColor('outline-variant'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                    ),
              )}
              style={
                active
                  ? {
                      background:
                        'linear-gradient(135deg, var(--color-primary), var(--color-secondary))',
                    }
                  : undefined
              }
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                {c.icon}
              </span>
              {t(`eventList.category.${c.key}`, {}, { defaultValue: c.defaultLabel })}
            </button>
          )
        })}
      </div>

      {/* Loading / error state */}
      {loading ? (
        <p className={cm.cn(cm.textCenter, cm.sp('py', 8), cm.textMuted)}>
          {t('eventList.loading', {}, { defaultValue: 'Loading events…' })}
        </p>
      ) : null}
      {error && !loading ? (
        <p
          className={cm.cn(
            cm.textCenter,
            cm.sp('py', 4),
            cm.textColor('error'),
            cm.fontWeight('bold'),
          )}
          role="alert"
        >
          {t(
            'eventList.errorLoad',
            { msg: error },
            { defaultValue: 'Could not load events. {{msg}}' },
          )}
        </p>
      ) : null}

      {/* Grid */}
      <div
        className={cm.cn(
          cm.grid({ gap: 'md' }),
          cm.gridColumns(1),
          cm.when({ from: 'sm' }).gridColumns(2),
          cm.when({ from: 'lg' }).gridColumns(3),
          cm.when({ from: 'xl' }).gridColumns(4),
        )}
      >
        {list.map((evt) => (
          <EventCard key={evt.id} event={evt} />
        ))}
      </div>

      {!loading && list.length === 0 ? (
        <div className={cm.cn(cm.textCenter, cm.sp('py', 12))}>
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'), cm.textColor('primary', 40))}
            aria-hidden="true"
          >
            event_busy
          </span>
          <p className={cm.cn(cm.sp('mt', 3), cm.textSize('sm'), cm.textMuted)}>
            {t(
              'eventList.empty',
              {},
              { defaultValue: 'No events match those filters yet. Try widening your search.' },
            )}
          </p>
        </div>
      ) : null}
    </div>
  )
}

export default EventList
