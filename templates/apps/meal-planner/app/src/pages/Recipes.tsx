import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SimmerTopBar } from '../components/SimmerTopBar.js'
import { num } from '../lib/plan.js'

interface RecipeCardRow {
  id: string
  title: string
  description: string
  servings: number | string
  prep_minutes: number | string
  cook_minutes: number | string
  tags: string[]
  image_emoji: string
}

const TIME_FILTERS = [
  { key: 'all', maxTotal: undefined, label: 'Any time' },
  { key: 'quick', maxTotal: 20, label: '≤ 20 min' },
  { key: 'weeknight', maxTotal: 45, label: '≤ 45 min' },
] as const

export function Recipes() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [recipes, setRecipes] = useState<RecipeCardRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [activeTag, setActiveTag] = useState<string | null>(null)
  const [timeFilter, setTimeFilter] = useState<(typeof TIME_FILTERS)[number]['key']>('all')

  useEffect(() => {
    let cancelled = false
    setError(null)
    http
      .get<RecipeCardRow[]>('/api/recipes?limit=200')
      .then((res) => {
        if (cancelled) return
        setRecipes(Array.isArray(res.data) ? (res.data as RecipeCardRow[]) : [])
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(
          e instanceof Error
            ? e.message
            : t('simmer.recipes.fetchError', {}, { defaultValue: 'Could not load recipes.' }),
        )
        setRecipes([])
      })
    return () => {
      cancelled = true
    }
  }, [http, t])

  const tags = useMemo(() => {
    const seen = new Set<string>()
    for (const r of recipes ?? []) for (const tag of r.tags ?? []) seen.add(tag)
    return [...seen].sort()
  }, [recipes])

  const filtered = useMemo(() => {
    const list = recipes ?? []
    const q = query.trim().toLowerCase()
    const maxTotal = TIME_FILTERS.find((f) => f.key === timeFilter)?.maxTotal
    return list.filter((r) => {
      if (q && !r.title.toLowerCase().includes(q)) return false
      if (activeTag && !(r.tags ?? []).includes(activeTag)) return false
      if (maxTotal !== undefined && num(r.prep_minutes) + num(r.cook_minutes) > maxTotal) {
        return false
      }
      return true
    })
  }, [recipes, query, activeTag, timeFilter])

  return (
    <>
      <SimmerTopBar
        title={t('simmer.recipes.heading', {}, { defaultValue: 'Recipe vault & library' })}
        eyebrow={t(
          'simmer.recipes.eyebrow',
          { count: recipes?.length ?? 0 },
          { defaultValue: '{{count}} recipes, yours and the starter catalog' },
        )}
        actions={
          <button
            type="button"
            data-mol-id="recipes-new"
            onClick={() => navigate('/recipes/new')}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 5),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.bgColor('accent'),
              cm.textColor('on-accent'),
              cm.cornerRadius('full'),
              cm.when({ on: 'hover' }).bgColor('accent', 90),
              cm.transition('colors'),
              cm.shadow('sm'),
            )}
          >
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>
              add
            </span>
            {t('simmer.recipes.create', {}, { defaultValue: 'New recipe' })}
          </button>
        }
      />

      {/* Search + filters */}
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
        <div className={cm.cn(cm.position('relative'))}>
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 4),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('on-surface-variant'),
            )}
          >
            search
          </span>
          <input
            type="search"
            data-mol-id="recipes-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              'simmer.recipes.searchPlaceholder',
              {},
              { defaultValue: 'Search by title or tag…' },
            )}
            className={cm.cn(
              cm.w('full'),
              cm.h(12),
              cm.sp('pl', 12),
              cm.sp('pr', 4),
              cm.cornerRadius('xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.transition('all'),
              cm.textColor('on-surface'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              cm.outline('none'),
            )}
          />
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', wrap: 'wrap', gap: 'xs' }))}>
          {TIME_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              data-mol-id={`recipes-time-${f.key}`}
              aria-pressed={timeFilter === f.key}
              onClick={() => setTimeFilter(f.key)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 1),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.transition('colors'),
                timeFilter === f.key
                  ? cm.cn(
                      cm.borderColor('primary'),
                      cm.bgColor('primary-container'),
                      cm.textColor('on-primary-container'),
                    )
                  : cm.cn(
                      cm.borderColor('outline', undefined, 50),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).borderColor('primary', undefined, 50),
                    ),
              )}
            >
              {t(`simmer.recipes.time.${f.key}`, {}, { defaultValue: f.label })}
            </button>
          ))}
          <span
            aria-hidden="true"
            className={cm.cn(cm.textColor('on-surface-variant'), cm.sp('mx', 1))}
          >
            ·
          </span>
          {activeTag ? (
            <button
              type="button"
              data-mol-id={`recipes-tag-${activeTag}`}
              aria-pressed
              onClick={() => setActiveTag(null)}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 4),
                cm.sp('py', 1),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.borderColor('primary'),
                cm.bgColor('primary-container'),
                cm.textColor('on-primary-container'),
              )}
            >
              #{activeTag}
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>
                close
              </span>
            </button>
          ) : (
            tags.slice(0, 8).map((tag) => (
              <button
                key={tag}
                type="button"
                data-mol-id={`recipes-tag-${tag}`}
                onClick={() => setActiveTag(tag)}
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 1),
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderColor('outline', undefined, 50),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).borderColor('primary', undefined, 50),
                  cm.transition('colors'),
                )}
              >
                #{tag}
              </button>
            ))
          )}
        </div>
      </div>

      {error ? (
        <div
          className={cm.cn(
            cm.sp('p', 3),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
          )}
          role="alert"
        >
          {error}
        </div>
      ) : null}

      {recipes === null ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('simmer.recipes.loading', {}, { defaultValue: 'Loading recipes…' })}
        </p>
      ) : filtered.length === 0 ? (
        <div
          className={cm.cn(
            cm.sp('p', 8),
            cm.flex({ direction: 'col', align: 'center', gap: 'sm' }),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.textAlign('center'),
          )}
        >
          <span
            aria-hidden="true"
            className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'), cm.textColor('primary'))}
          >
            menu_book
          </span>
          <h2 className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
            {t('simmer.recipes.empty.title', {}, { defaultValue: 'No recipes match' })}
          </h2>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('sm'))}
          >
            {t(
              'simmer.recipes.empty.body',
              {},
              { defaultValue: 'Clear the filters, or add a recipe of your own.' },
            )}
          </p>
        </div>
      ) : (
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(3),
            cm.gap(4),
          )}
        >
          {filtered.map((r) => {
            const total = num(r.prep_minutes) + num(r.cook_minutes)
            return (
              <button
                key={r.id}
                type="button"
                data-mol-id={`recipe-card-${r.id}`}
                onClick={() => navigate(`/recipes/${r.id}`)}
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.textAlign('left'),
                  cm.bgColor('surface'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  cm.borderWidth(),
                  cm.borderColor('outline', undefined, 20),
                  cm.when({ on: 'hover' }).shadow('md'),
                  cm.when({ on: 'hover' }).translateY(-0.5),
                  cm.transition('all'),
                  'group',
                )}
              >
                <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                  <span className={cm.cn(cm.textSize('4xl'))} aria-hidden="true">
                    {r.image_emoji}
                  </span>
                  <span
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.cornerRadius('full'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      cm.bgColor('primary-container'),
                      cm.textColor('on-primary-container'),
                    )}
                  >
                    {t(
                      'simmer.recipes.totalTime',
                      { count: total },
                      { defaultValue: '{{count}} min' },
                    )}
                  </span>
                </div>
                <h2
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.sp('mt', 4),
                    cm.textColor('on-surface'),
                    cm.when({ group: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {r.title}
                </h2>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.sp('mt', 1),
                    cm.textColor('on-surface-variant'),
                    cm.lineClamp(2),
                  )}
                >
                  {r.description}
                </p>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                    cm.sp('mt', 3),
                  )}
                >
                  <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'simmer.recipes.serves',
                      { count: num(r.servings) },
                      { defaultValue: 'Serves {{count}}' },
                    )}
                  </span>
                  <span
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'xs' }),
                      cm.flexWrap('wrap'),
                      cm.justifyContent('end'),
                      cm.minW(0),
                    )}
                  >
                    {(r.tags ?? []).slice(0, 3).map((tag) => (
                      <span
                        key={tag}
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.textSize('xs'),
                          cm.cornerRadius('full'),
                          cm.bgColor('surface-variant'),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        #{tag}
                      </span>
                    ))}
                  </span>
                </div>
              </button>
            )
          })}
          <button
            type="button"
            data-mol-id="recipes-add-tile"
            onClick={() => navigate('/recipes/new')}
            className={cm.cn(
              cm.sp('p', 5),
              cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'sm' }),
              cm.bgColor('surface'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
              cm.borderWidth(2),
              cm.borderStyle('dashed'),
              cm.borderColor('outline', undefined, 40),
              cm.when({ on: 'hover' }).borderColor('primary', undefined, 60),
              cm.when({ on: 'hover' }).bgColor('primary-container', 30),
              cm.transition('colors'),
              cm.minH({ px: 160 }),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
            )}
          >
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}>
              add
            </span>
            <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
              {t('simmer.recipes.addCard', {}, { defaultValue: 'Add a recipe' })}
            </span>
          </button>
        </div>
      )}
    </>
  )
}
