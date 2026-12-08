import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import type { UserProfile } from '@molecule/app-auth'
import { useAuth, useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { ObjectiveCard, type ObjectiveCardData } from '../components/ObjectiveCard.js'
import type { RingStatus } from '../components/ProgressRing.js'
import { type KeyResultRow, type ObjectiveRow, uiStatus } from '../lib/api.js'

type FilterKey = 'all' | RingStatus

const FILTERS: Array<{ key: FilterKey; defaultLabel: string }> = [
  { key: 'all', defaultLabel: 'All' },
  { key: 'on-track', defaultLabel: 'On track' },
  { key: 'at-risk', defaultLabel: 'At risk' },
  { key: 'behind', defaultLabel: 'Behind' },
  { key: 'completed', defaultLabel: 'Completed' },
]

export function Objectives() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { user } = useAuth<UserProfile>()
  const [objectives, setObjectives] = useState<ObjectiveRow[]>([])
  const [krs, setKrs] = useState<KeyResultRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [filter, setFilter] = useState<FilterKey>('all')

  const listRoute = useListRoute({ filters: { q: {} } })
  const urlQuery = listRoute.filters.q ?? ''
  const [query, setQuery, fillQuery] = useForm({ defaultValues: { value: urlQuery } }).asState(
    'value',
  )

  // Keep the local filter box in sync with ?q= (set by the topbar search).
  useEffect(() => {
    fillQuery(urlQuery)
  }, [fillQuery, urlQuery])

  useEffect(() => {
    let aborted = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get<ObjectiveRow[]>('/api/objectives'),
      http.get<KeyResultRow[]>('/api/key-results'),
    ])
      .then(([objsRes, allKrsRes]) => {
        if (aborted) return
        setObjectives(objsRes.data ?? [])
        setKrs(allKrsRes.data ?? [])
        setLoading(false)
      })
      .catch((err: unknown) => {
        if (aborted) return
        setError(err instanceof Error ? err.message : 'Failed to load objectives')
        setLoading(false)
      })
    return () => {
      aborted = true
    }
  }, [http])

  const ownerLabel = useMemo(
    () =>
      (user?.name ?? user?.email ?? '').split('@')[0] ||
      t('common.you', {}, { defaultValue: 'You' }),
    [t, user?.email, user?.name],
  )

  const cards: Array<ObjectiveCardData & { searchText: string }> = useMemo(() => {
    const krByObj = new Map<string, KeyResultRow[]>()
    for (const kr of krs) {
      const list = krByObj.get(kr.objective_id) ?? []
      list.push(kr)
      krByObj.set(kr.objective_id, list)
    }
    return objectives.map((o) => {
      const list = krByObj.get(o.id) ?? []
      const completed = list.filter((k) => k.status === 'completed').length
      return {
        id: o.id,
        title: o.title,
        description: o.description ?? undefined,
        ownerName: ownerLabel,
        period: t('objectives.periodCurrent', {}, { defaultValue: 'Current' }),
        progress: o.progress,
        status: uiStatus(o.status),
        keyResultCount: list.length,
        keyResultsCompleted: completed,
        searchText: [o.title, o.description ?? '', ...list.map((k) => k.title)]
          .join(' ')
          .toLowerCase(),
      }
    })
  }, [krs, objectives, ownerLabel, t])

  const filtered = cards.filter((o) => {
    if (filter !== 'all' && o.status !== filter) return false
    if (query && !o.searchText.includes(query.toLowerCase())) return false
    return true
  })

  return (
    <div className={cm.cn(cm.stack(8))}>
      <header className={cm.cn(cm.flex({ justify: 'between', align: 'end', gap: 'md' }))}>
        <div className={cm.cn(cm.stack(2))}>
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.22 }),
              cm.textColor('indigo-700'),
            )}
          >
            {t('objectives.eyebrow', {}, { defaultValue: 'Company plan' })}
          </span>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.when({ from: 'md' }).textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
            style={{ color: 'var(--color-heading-ink)' }}
          >
            {t('objectives.heading', {}, { defaultValue: 'All objectives' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('xl'))}
          >
            {t(
              'objectives.subheading',
              { count: objectives.length },
              {
                defaultValue:
                  'Tracking {{count}} objectives. Filter by status to find what needs attention.',
              },
            )}
          </p>
        </div>
        <Link
          to="/objectives/new"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 5),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.whiteSpace('nowrap'),
            cm.flexShrink(0),
            cm.textColor('white'),
            cm.gradientDirection('br'),
            cm.gradientFrom('indigo-600'),
            cm.gradientTo('sky-500'),
            cm.shadow('lg'),
            cm.shadowColor('indigo-500', 30),
            cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
            cm.when({ on: 'active' }).scale({ ratio: 0.99 }),
            cm.transition('transform'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>add</span>
          {t('objectives.new', {}, { defaultValue: 'New objective' })}
        </Link>
      </header>

      <div
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center', gap: 'md' }),
          cm.sp('p', 4),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.flexWrap('wrap'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}>
          {FILTERS.map((f) => {
            const active = filter === f.key
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.fontWeight('semibold'),
                  cm.cornerRadius('full'),
                  cm.whiteSpace('nowrap'),
                  cm.transition('colors'),
                  active
                    ? cm.cn(cm.textColor('white'), cm.shadow('sm'))
                    : cm.cn(
                        cm.bgColor('surface-container-low'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      ),
                )}
                style={active ? { backgroundColor: 'var(--color-nav-bg)' } : undefined}
              >
                {t(
                  `objectives.filter.${f.key}` as 'objectives.filter.all',
                  {},
                  { defaultValue: f.defaultLabel },
                )}
              </button>
            )
          })}
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center' }),
            cm.position('relative'),
            cm.maxW('xs'),
            cm.flexFactor(1),
            cm.minW({ px: 200 }),
          )}
        >
          <span
            aria-hidden
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('on-surface-variant', 60),
              cm.textSize({ px: 18 }),
            )}
          >
            search
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              'objectives.searchPlaceholder',
              {},
              { defaultValue: 'Filter by title…' },
            )}
            className={cm.cn(
              cm.w('full'),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.sp('pl', 9),
              cm.sp('pr', 4),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('xl'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('indigo-500', 30),
              cm.outline('none'),
            )}
          />
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('2xl'),
            cm.bgColor('error-light'),
            cm.borderWidth(),
            cm.borderColor('red-200'),
            cm.textColor('error'),
            cm.textSize('sm'),
          )}
        >
          {error}
        </div>
      )}

      <section className={cm.cn(cm.grid({ cols: 2, gap: 'lg' }))}>
        {loading ? (
          <p
            data-testid="objectives-loading"
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.columnSpan(2),
            )}
          >
            {t('objectives.loading', {}, { defaultValue: 'Loading objectives…' })}
          </p>
        ) : filtered.length === 0 ? (
          <div
            data-testid="objectives-empty"
            className={cm.cn(
              cm.sp('p', 8),
              cm.stack(2),
              cm.textCenter,
              cm.columnSpan(2),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderStyle('dashed'),
              cm.borderColor('outline-variant'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 40 }),
                cm.textColor('on-surface-variant', 60),
                cm.sp('mx', 'auto'),
              )}
              aria-hidden
            >
              {objectives.length === 0 ? 'flag' : 'search_off'}
            </span>
            <p className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
              {objectives.length === 0
                ? t('objectives.emptyTitle', {}, { defaultValue: 'No objectives yet' })
                : t(
                    'objectives.emptyFilteredTitle',
                    {},
                    { defaultValue: 'No objectives match those filters yet.' },
                  )}
            </p>
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {objectives.length === 0
                ? t(
                    'objectives.emptyBody',
                    {},
                    {
                      defaultValue: 'Draft your first objective to start tracking weekly progress.',
                    },
                  )
                : t(
                    'objectives.emptyFilteredBody',
                    {},
                    { defaultValue: 'Try clearing the filter or starting a new objective.' },
                  )}
            </p>
            {objectives.length === 0 && (
              <div>
                <Link
                  to="/objectives/new"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('bold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('xl'),
                    cm.textColor('white'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('indigo-600'),
                    cm.gradientTo('sky-500'),
                    cm.display('inline-flex'),
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>add</span>
                  {t('objectives.new', {}, { defaultValue: 'New objective' })}
                </Link>
              </div>
            )}
          </div>
        ) : (
          filtered.map((obj) => (
            <ObjectiveCard key={obj.id} objective={obj} href={`/objectives/${obj.id}`} />
          ))
        )}
      </section>
    </div>
  )
}

export default Objectives
