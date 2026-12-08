import { useEffect, useMemo, useState } from 'react'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { TaskList } from '../components/TaskList.js'
import {
  type Label,
  listLabels,
  listTasks,
  searchTasks,
  type Task,
  toggleTaskCompleted,
} from '../lib/api.js'

/** Result-age window applied client-side on the task's created_at stamp. */
const PERIODS = [
  { key: 'all', label: 'All time', ms: null },
  { key: '30d', label: 'Last 30 days', ms: 30 * 86_400_000 },
  { key: '6m', label: 'Last 6 months', ms: 182 * 86_400_000 },
] as const

type PeriodKey = (typeof PERIODS)[number]['key']

export function Search() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [labels, setLabels] = useState<Label[]>([])
  const [results, setResults] = useState<Task[]>([])
  const [resultsReady, setResultsReady] = useState(false)

  const [query, setQuery] = useState('')
  const [activeLabelId, setActiveLabelId] = useState<string | null>(null)
  const [period, setPeriod] = useState<PeriodKey>('all')
  const [loading, setLoading] = useState(true)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    listLabels(http)
      .then((items) => {
        if (!cancelled) setLabels(items)
      })
      .catch(() => {
        if (!cancelled)
          setError(t('search.loadError', {}, { defaultValue: 'Failed to load search index.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  // Debounced server-side search; refire when label filter changes too.
  const trimmedQuery = query.trim()
  const hasQuery = trimmedQuery.length > 0
  const hasFilter = hasQuery || activeLabelId !== null

  useEffect(() => {
    setResultsReady(false)

    if (!hasFilter) {
      setResults([])
      return
    }
    let cancelled = false
    setSearching(true)
    const handle = window.setTimeout(async () => {
      try {
        let items: Task[]
        if (hasQuery && activeLabelId !== null) {
          // Server doesn't combine search+label_id; fetch the smaller
          // label-scoped set and substring-filter client-side.
          const labeled = await listTasks(http, { label_id: activeLabelId })
          const needle = trimmedQuery.toLowerCase()
          items = labeled.filter((task) => task.title.toLowerCase().includes(needle))
        } else if (hasQuery) {
          items = await searchTasks(http, trimmedQuery)
        } else if (activeLabelId !== null) {
          items = await listTasks(http, { label_id: activeLabelId })
        } else {
          items = []
        }
        if (!cancelled) {
          setResults(items)
          setResultsReady(true)
        }
      } catch (_error) {
        // search failure is shown as empty results; no error banner needed
        if (!cancelled) {
          setResults([])
          setResultsReady(true)
        }
      } finally {
        if (!cancelled) setSearching(false)
      }
    }, 200)
    return () => {
      cancelled = true
      window.clearTimeout(handle)
    }
  }, [http, trimmedQuery, hasQuery, activeLabelId, hasFilter])

  const onToggle = async (id: string) => {
    const updated = await toggleTaskCompleted(http, id).catch(() => null)
    if (!updated) return
    setResults((prev) => prev.map((t) => (t.id === id ? updated : t)))
  }

  const labelLookup = useMemo(() => new Map(labels.map((l) => [l.id, l])), [labels])
  const activeLabelName = activeLabelId ? labelLookup.get(activeLabelId)?.name : null

  const activePeriod = PERIODS.find((p) => p.key === period) ?? PERIODS[0]
  const visible = useMemo(() => {
    if (activePeriod.ms === null) return results
    const cutoff = Date.now() - activePeriod.ms
    return results.filter((r) => new Date(r.created_at).getTime() >= cutoff)
  }, [results, activePeriod])

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.maxW('2xl'),
        cm.mxAuto,
        cm.spaceBetween(6, 'vertical'),
      )}
    >
      <header>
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
        <h1 className={cm.cn(cm.textSize('3xl'), cm.fontWeight('bold'), cm.letterSpacing('tight'))}>
          {t('common.search', {}, { defaultValue: 'Search' })}
        </h1>
        <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t(
            'search.subheading',
            {},
            { defaultValue: 'Search across your tasks by title or filter by label.' },
          )}
        </p>
      </header>

      <form
        onSubmit={(e) => e.preventDefault()}
        className={cm.cn(
          cm.flex({ gap: 'sm', align: 'center' }),
          cm.cornerRadius('full'),
          cm.bgColor('surface-container-low'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.sp('px', 4),
          cm.sp('py', 2.5),
          cm.when({ on: 'focus-within' }).ring(2),
          cm.when({ on: 'focus-within' }).ringColor('primary', 30),
        )}
      >
        <span
          className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'), cm.textSize('base'))}
          aria-hidden="true"
        >
          search
        </span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('search.placeholder', {}, { defaultValue: 'Search tasks…' })}
          aria-label={t('search.inputLabel', {}, { defaultValue: 'Search tasks' })}
          data-mol-id="search-input"
          className={cm.cn(
            cm.flexFactor(1),
            cm.bgColor('transparent'),
            cm.borderWidth(0),
            cm.outline('none'),
            cm.textSize('sm'),
          )}
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label={t('search.clear', {}, { defaultValue: 'Clear search' })}
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              close
            </span>
          </button>
        ) : (
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 0.5),
              cm.textSize({ px: 10 }),
              cm.textColor('on-surface-variant'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.cornerRadius('default'),
              cm.fontFamily('mono'),
            )}
          >
            ⌘K
          </span>
        )}
      </form>

      {labels.length > 0 ? (
        <div className={cm.flex({ gap: 'sm', wrap: 'wrap', align: 'center' })}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('search.filterLabels', {}, { defaultValue: 'Filter by label' })}
          </span>
          <button
            type="button"
            onClick={() => setActiveLabelId(null)}
            data-mol-id="search-label-all"
            className={cm.cn(
              cm.sp('px', 2),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.roundedFull,
              cm.sp('py', 0.5),
              activeLabelId === null
                ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                : cm.cn(
                    cm.bgColor('surface-container-high'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
                  ),
            )}
          >
            {t('status.all', {}, { defaultValue: 'All' })}
          </button>
          {labels.map((label) => (
            <button
              key={label.id}
              type="button"
              onClick={() => setActiveLabelId(label.id)}
              data-mol-id={`search-label-${label.id}`}
              className={cm.cn(
                cm.sp('px', 2),
                cm.textSize('xs'),
                cm.fontWeight('semibold'),
                cm.roundedFull,
                cm.sp('py', 0.5),
                cm.fontFamily('mono'),
                activeLabelId === label.id
                  ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                  : cm.cn(
                      cm.bgColor('surface-container-high'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
                    ),
              )}
            >
              @{label.name}
            </button>
          ))}
        </div>
      ) : null}

      {error ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('error'))}>{error}</p>
      ) : loading ? (
        <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('search.loading', {}, { defaultValue: 'Indexing…' })}
        </p>
      ) : !hasFilter ? (
        <div className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.maxW('lg'), cm.mxAuto)}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.roundedFull,
              cm.sp('mb', 4),
              cm.h(16),
              cm.w(16),
              cm.sp('mx', 'auto'),
              cm.bgColor('primary-container', 40),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'), cm.textColor('primary'))}
              aria-hidden="true"
            >
              manage_search
            </span>
          </div>
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'), cm.sp('mb', 1))}>
            {t('search.idleHeading', {}, { defaultValue: 'Start typing' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'search.idle',
              {},
              { defaultValue: 'Type to search across your tasks, or pick a label above.' },
            )}
          </p>
        </div>
      ) : searching ? (
        <p className={cm.cn(cm.sp('py', 8), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('common.searchingEllipsis', {}, { defaultValue: 'Searching…' })}
        </p>
      ) : resultsReady && results.length === 0 ? (
        <div className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.maxW('lg'), cm.mxAuto)}>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.roundedFull,
              cm.sp('mb', 4),
              cm.h(16),
              cm.w(16),
              cm.sp('mx', 'auto'),
              cm.bgColor('surface-container-high'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize('3xl'),
                cm.textColor('on-surface-variant'),
              )}
              aria-hidden="true"
            >
              search_off
            </span>
          </div>
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'), cm.sp('mb', 1))}>
            {t('search.noResultsHeading', {}, { defaultValue: 'No matches' })}
          </h2>
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t(
              'search.noResults',
              { query: trimmedQuery || (activeLabelName ?? '') },
              {
                defaultValue:
                  'Nothing matches "{{query}}". Try a different word or clear the filter.',
              },
            )}
          </p>
        </div>
      ) : (
        <section className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
          <div
            className={cm.flex({ align: 'center', justify: 'between', wrap: 'wrap', gap: 'sm' })}
          >
            <h2
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.letterSpacing('wide'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {period === 'all'
                ? t(
                    'search.summary',
                    { count: visible.length, query: trimmedQuery || (activeLabelName ?? '') },
                    { defaultValue: 'Showing {{count}} results for "{{query}}"' },
                  )
                : t(
                    'search.summaryPeriod',
                    {
                      count: visible.length,
                      query: trimmedQuery || (activeLabelName ?? ''),
                      period: t(
                        `search.period.${period}`,
                        {},
                        { defaultValue: activePeriod.label },
                      ),
                    },
                    {
                      defaultValue: 'Showing {{count}} results for "{{query}}" in last {{period}}',
                    },
                  )}
            </h2>
            <span
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 1),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.roundedFull,
                cm.bgColor('primary-container'),
                cm.textColor('primary'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                cm.tabularNumbers,
              )}
            >
              {t(
                'search.resultCount',
                { count: visible.length },
                { defaultValue: '{{count}} found' },
              )}
            </span>
          </div>

          <div className={cm.flex({ gap: 'xs', wrap: 'wrap', align: 'center' })}>
            {PERIODS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setPeriod(p.key)}
                data-mol-id={`search-period-${p.key}`}
                aria-pressed={period === p.key}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.roundedFull,
                  cm.transition('colors'),
                  period === p.key
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                    : cm.cn(
                        cm.bgColor('surface-container-high'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-highest'),
                      ),
                )}
              >
                {t(`search.period.${p.key}`, {}, { defaultValue: p.label })}
              </button>
            ))}
          </div>

          {visible.length === 0 && results.length > 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t(
                'search.periodEmpty',
                {},
                { defaultValue: 'No matches in this period — widen the window above.' },
              )}
            </p>
          ) : null}

          <TaskList tasks={visible} showProject onToggle={onToggle} />
        </section>
      )}
    </div>
  )
}
