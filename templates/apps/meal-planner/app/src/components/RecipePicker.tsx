import { useEffect, useMemo, useRef, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface PickerRecipe {
  id: string
  title: string
  servings: number | string
  prep_minutes: number | string
  cook_minutes: number | string
  image_emoji: string
  tags: string[]
}

interface RecipePickerProps {
  /** Open state — the parent renders the trigger. */
  open: boolean
  /** Monday-ISO of the week being planned. */
  weekStart: string
  /** Day index 0=Mon..6=Sun and slot the picked recipe joins. */
  day: number
  mealSlot: 'breakfast' | 'lunch' | 'dinner'
  onClose: () => void
  /** Called after the entry was created successfully. */
  onAssigned: () => void
}

/**
 * Modal picker for the week grid: searchable recipe list → POST /api/meal-plan.
 * One component feeds every empty (and occupied) cell.
 */
export function RecipePicker({
  open,
  weekStart,
  day,
  mealSlot,
  onClose,
  onAssigned,
}: RecipePickerProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [recipes, setRecipes] = useState<PickerRecipe[] | null>(null)
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  // Modal a11y: keyboard users get Escape-to-close and land on the search
  // input instead of wherever the page focus happened to be.
  useEffect(() => {
    if (!open) return
    searchRef.current?.focus()
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setError(null)
    http
      .get<PickerRecipe[]>('/api/recipes?limit=200')
      .then((res) => {
        if (cancelled) return
        setRecipes(Array.isArray(res.data) ? (res.data as PickerRecipe[]) : [])
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(
          e instanceof Error
            ? e.message
            : t('simmer.picker.fetchError', {}, { defaultValue: 'Could not load recipes.' }),
        )
        setRecipes([])
      })
    return () => {
      cancelled = true
    }
  }, [http, t, open])

  const filtered = useMemo(() => {
    if (!recipes) return []
    const q = query.trim().toLowerCase()
    if (!q) return recipes
    return recipes.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        (r.tags ?? []).some((tag) => tag.toLowerCase().includes(q)),
    )
  }, [recipes, query])

  if (!open) return null

  const assign = async (recipeId: string): Promise<void> => {
    setBusyId(recipeId)
    setError(null)
    try {
      await http.post('/api/meal-plan', {
        week_start: weekStart,
        day,
        meal_slot: mealSlot,
        recipe_id: recipeId,
        servings: 2,
      })
      void track({
        name: 'meal-plan.assigned',
        properties: { recipe_id: recipeId, week_start: weekStart, day, meal_slot: mealSlot },
      })
      onAssigned()
      onClose()
    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : t('simmer.picker.assignError', {}, { defaultValue: 'Could not add to the plan.' }),
      )
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.position('fixed'),
        cm.inset(0),
        cm.zIndex(50),
        cm.display('flex'),
        cm.alignItems('center'),
        cm.justifyContent('center'),
        cm.sp('p', 4),
      )}
      role="dialog"
      aria-modal="true"
      aria-label={t('simmer.picker.title', {}, { defaultValue: 'Add a recipe to the plan' })}
    >
      <button
        type="button"
        aria-label={t('common.close', {}, { defaultValue: 'Close' })}
        data-mol-id="picker-backdrop"
        onClick={onClose}
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.bgColor('black', 40),
          cm.backdropBlur('sm'),
          cm.cursor('default'),
        )}
      />
      <div
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.position('relative'),
          cm.w('full'),
          cm.maxW('lg'),
          cm.maxH({ vh: 80 }),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.shadow('xl'),
          cm.borderWidth(),
          cm.borderColor('outline', undefined, 40),
          cm.overflow('hidden'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
            cm.sp('p', 4),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline', undefined, 30),
          )}
        >
          <h2
            className={cm.cn(cm.fontWeight('bold'), cm.textSize('lg'), cm.textColor('on-surface'))}
          >
            {t('simmer.picker.title', {}, { defaultValue: 'Add a recipe to the plan' })}
          </h2>
          <button
            type="button"
            data-mol-id="picker-close"
            aria-label={t('common.close', {}, { defaultValue: 'Close' })}
            onClick={onClose}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(9),
              cm.h(9),
              cm.cornerRadius('full'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-variant'),
              cm.transition('colors'),
            )}
          >
            <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
              close
            </span>
          </button>
        </div>
        <div className={cm.cn(cm.sp('p', 4))}>
          <input
            ref={searchRef}
            type="search"
            data-mol-id="picker-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t(
              'simmer.picker.searchPlaceholder',
              {},
              { defaultValue: 'Search recipes…' },
            )}
            className={cm.cn(
              cm.w('full'),
              cm.h(11),
              cm.sp('px', 4),
              cm.cornerRadius('xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline'),
              cm.when({ on: 'focus' }).borderColor('primary'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.transition('all'),
              cm.textColor('on-surface'),
              cm.outline('none'),
            )}
          />
        </div>
        {error ? (
          <div
            className={cm.cn(
              cm.sp('px', 4),
              cm.textSize('sm'),
              cm.textColor('on-error-container'),
              cm.bgColor('error-container'),
            )}
            role="alert"
          >
            {error}
          </div>
        ) : null}
        <div
          className={cm.cn(
            cm.overflow('auto', 'y'),
            cm.sp('px', 4),
            cm.sp('pb', 4),
            cm.flexFactor(1),
          )}
        >
          {recipes === null ? (
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('py', 6),
                cm.textAlign('center'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('simmer.picker.loading', {}, { defaultValue: 'Loading recipes…' })}
            </p>
          ) : filtered.length === 0 ? (
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('py', 6),
                cm.textAlign('center'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('simmer.picker.empty', {}, { defaultValue: 'No recipes match that search.' })}
            </p>
          ) : (
            <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.listStyle('none'))}>
              {filtered.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    data-mol-id={`picker-recipe-${r.id}`}
                    disabled={busyId !== null}
                    onClick={() => void assign(r.id)}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.sp('px', 3),
                      cm.sp('py', 3),
                      cm.w('full'),
                      cm.textAlign('left'),
                      cm.cornerRadius('xl'),
                      cm.when({ on: 'hover' }).bgColor('primary-container', 40),
                      cm.transition('colors'),
                      cm.when({ on: 'disabled' }).opacity(50),
                    )}
                  >
                    <span aria-hidden="true" className={cm.cn(cm.textSize('2xl'))}>
                      {r.image_emoji}
                    </span>
                    <span
                      className={cm.cn(cm.flex({ direction: 'col' }), cm.flexFactor(1), cm.minW(0))}
                    >
                      <span
                        className={cm.cn(
                          cm.fontWeight('semibold'),
                          cm.textColor('on-surface'),
                          cm.textTruncate,
                        )}
                      >
                        {r.title}
                      </span>
                      <span
                        className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}
                      >
                        {t(
                          'simmer.picker.recipeMeta',
                          {
                            total: Number(r.prep_minutes ?? 0) + Number(r.cook_minutes ?? 0),
                            servings: Number(r.servings ?? 0),
                          },
                          { defaultValue: '{{total}} min · serves {{servings}}' },
                        )}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                    >
                      add_circle
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
