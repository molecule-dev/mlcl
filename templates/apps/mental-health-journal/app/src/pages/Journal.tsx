import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'
import { LoadErrorBanner } from '@molecule/app-ui-react'

import { JournalEntryCard } from '../components/JournalEntryCard.js'
import type { MoodLevel } from '../components/MoodHeroCard.js'
import { unwrapList } from '../lib/unwrap.js'

interface JournalEntry {
  id: string
  date: string
  title: string
  preview: string
  mood: MoodLevel
  tags: string[]
  word_count: number
}

const FILTERS: { key: 'all' | MoodLevel; defaultLabel: string }[] = [
  { key: 'all', defaultLabel: 'All' },
  { key: 'radiant', defaultLabel: 'Radiant' },
  { key: 'good', defaultLabel: 'Good' },
  { key: 'neutral', defaultLabel: 'Neutral' },
  { key: 'low', defaultLabel: 'Low' },
  { key: 'struggling', defaultLabel: 'Struggling' },
]

function groupByMonth(entries: JournalEntry[]): { label: string; items: JournalEntry[] }[] {
  const groups = new Map<string, JournalEntry[]>()
  for (const entry of entries) {
    const date = new Date(entry.date)
    const key = date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(entry)
  }
  return Array.from(groups.entries()).map(([label, items]) => ({ label, items }))
}

export function Journal() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [entries, setEntries] = useState<JournalEntry[]>([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [reload, setReload] = useState(0)
  const listRoute = useListRoute({
    filters: { date: {}, mood: { defaultValue: 'all' }, q: {} },
  })
  const dateFilter = listRoute.filters.date
  const moodParam = listRoute.filters.mood
  const filter: 'all' | MoodLevel = FILTERS.some((item) => item.key === moodParam)
    ? (moodParam as 'all' | MoodLevel)
    : 'all'
  const search = listRoute.filters.q ?? ''

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(false)
    http
      .get('/api/journal/entries')
      .then((res) => {
        if (cancelled) return
        setEntries(unwrapList<JournalEntry>(res))
      })
      .catch(() => {
        // Flag only; the message is translated at render time (t's identity
        // can churn on context updates and must not re-trigger the fetch).
        if (!cancelled) setError(true)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, reload])

  const filtered = useMemo(() => {
    let result = entries
    if (dateFilter) {
      result = result.filter((e) => e.date.slice(0, 10) === dateFilter)
    }
    if (filter !== 'all') result = result.filter((e) => e.mood === filter)
    const q = search.trim().toLowerCase()
    if (q) {
      result = result.filter(
        (e) =>
          e.title.toLowerCase().includes(q) ||
          e.preview.toLowerCase().includes(q) ||
          e.tags.some((tag) => tag.toLowerCase().includes(q)),
      )
    }
    return result
  }, [entries, filter, search, dateFilter])

  const grouped = useMemo(() => groupByMonth(filtered), [filtered])

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('5xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'start', justify: 'between', gap: 'md' }),
          cm.flexWrap('wrap'),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('journal.eyebrow', {}, { defaultValue: 'Your reflections' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.sp('mt', 2),
            )}
          >
            {t('journal.heading', {}, { defaultValue: 'Journal' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.sp('mt', 2),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'journal.subheading',
              { count: entries.length },
              { defaultValue: '{{count}} entries — every one worth keeping.' },
            )}
          </p>
        </div>
        <Link
          to="/journal/new"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.cornerRadius('full'),
            cm.textColor('white'),
            cm.shadow('md'),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.transition('shadow'),
          )}
          style={{
            background:
              'linear-gradient(90deg, var(--mol-color-primary), var(--mol-color-secondary))',
          }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>edit</span>
          {t('journal.newEntry', {}, { defaultValue: 'New entry' })}
        </Link>
      </header>

      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.spaceBetween(3, 'vertical'),
        )}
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
              cm.textSize('xl'),
            )}
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => listRoute.setFilters({ q: e.target.value || undefined })}
            placeholder={t(
              'journal.searchPlaceholder',
              {},
              { defaultValue: 'Search a feeling, a name, a moment…' },
            )}
            className={cm.cn(
              cm.sp('py', 3),
              cm.w('full'),
              cm.sp('pl', 12),
              cm.sp('pr', 4),
              cm.textSize('base'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface'),
              cm.bgColor('surface-container'),
              cm.cornerRadius('xl'),
              cm.borderWidth(2),
              cm.borderColor('transparent'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).outline('none'),
              cm.transition('colors'),
            )}
          />
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}>
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              data-mol-id={`journal-filter-${f.key}`}
              aria-pressed={filter === f.key}
              onClick={() => listRoute.setFilters({ mood: f.key })}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.fontWeight('bold'),
                cm.cornerRadius('full'),
                cm.textSize({ px: 11 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.transition('all'),
                filter === f.key
                  ? cm.cn(cm.textColor('white'), cm.shadow('sm'))
                  : cm.cn(
                      cm.bgColor('surface-container'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-high'),
                    ),
              )}
              style={
                filter === f.key
                  ? {
                      background:
                        'linear-gradient(90deg, var(--mol-color-primary), var(--mol-color-secondary))',
                    }
                  : undefined
              }
            >
              {t(`journal.filter.${f.key}`, {}, { defaultValue: f.defaultLabel })}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('journal.loading', {}, { defaultValue: 'Loading entries…' })}
        </p>
      ) : error ? (
        <LoadErrorBanner
          message={t('journal.loadError', {}, { defaultValue: 'Failed to load entries.' })}
          retryLabel={t('common.tryAgain', {}, { defaultValue: 'Try again' })}
          onRetry={() => setReload((r) => r + 1)}
        />
      ) : filtered.length === 0 ? (
        <div
          className={cm.cn(
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.sp('p', 16),
            cm.textCenter,
            cm.textColor('on-surface-variant'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'))} aria-hidden="true">
            menu_book
          </span>
          <p className={cm.cn(cm.sp('mt', 4), cm.fontWeight('semibold'))}>
            {t(
              'journal.empty',
              {},
              {
                defaultValue: 'No reflections match — try a different filter or write a new entry.',
              },
            )}
          </p>
        </div>
      ) : (
        <div className={cm.cn(cm.spaceBetween(8, 'vertical'))}>
          {grouped.map((g) => (
            <section key={g.label} className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
              <h3
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.sp('px', 1),
                )}
              >
                {g.label}
              </h3>
              <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
                {g.items.map((e) => (
                  <li key={e.id}>
                    <JournalEntryCard
                      id={e.id}
                      date={e.date}
                      title={e.title}
                      preview={e.preview}
                      mood={e.mood}
                      tags={e.tags}
                      wordCount={e.word_count}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
