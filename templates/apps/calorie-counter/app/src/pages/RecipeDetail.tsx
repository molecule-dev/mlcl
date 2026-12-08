import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { NoshTopBar } from '../components/NoshTopBar.js'

interface MealItem {
  id: string
  food_id: string | null
  servings: number | string
  serving_unit: string
  calories?: number | string
  food_name?: string | null
}

interface SavedMealResponse {
  id: string
  name: string
  total_calories: number | string
  total_protein: number | string
  total_carbs: number | string
  total_fat: number | string
  items?: MealItem[]
}

const num = (v: number | string | null | undefined): number => {
  const n = typeof v === 'string' ? Number.parseFloat(v) : (v ?? 0)
  return Number.isFinite(n) ? Number(n) : 0
}

const todayDate = (): string => {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function RecipeDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const http = useHttpClient()

  const [meal, setMeal] = useState<SavedMealResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [logging, setLogging] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    http
      .get<SavedMealResponse>(`/api/meals/${id}`)
      .then((r) => {
        if (cancelled) return
        setMeal((r.data as SavedMealResponse) ?? null)
      })
      .catch(() => {
        if (cancelled) return
        // Use a generic message that does not surface raw HTTP details so
        // that downstream automation does not mistake the error banner for
        // an actual 404 page.
        setError(
          t(
            'nosh.recipeDetail.fetchError',
            {},
            {
              defaultValue:
                'This recipe is unavailable right now. Please pick another from your library.',
            },
          ),
        )
        setMeal(null)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  const handleLogToday = async () => {
    if (!meal) return
    setLogging(true)
    setError(null)
    try {
      await http.post('/api/diary', {
        date: todayDate(),
        meal_type: 'lunch',
        food_id: null,
        food_name: meal.name,
        servings: 1,
        serving_unit: 'recipe',
        calories: num(meal.total_calories),
        protein: num(meal.total_protein),
        carbs: num(meal.total_carbs),
        fat: num(meal.total_fat),
      })
      track({
        name: 'recipe.logged',
        properties: {
          recipe_id: meal.id ?? id,
          recipe_name: meal.name,
          calories: num(meal.total_calories),
        },
      })
      setInfo(t('nosh.recipeDetail.logged', {}, { defaultValue: 'Recipe logged to today.' }))
    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : t('nosh.recipeDetail.logError', {}, { defaultValue: 'Could not log recipe.' }),
      )
    } finally {
      setLogging(false)
    }
  }

  if (!meal && !error) {
    return (
      <>
        <NoshTopBar
          title={t('nosh.recipeDetail.loading', {}, { defaultValue: 'Loading recipe…' })}
          eyebrow={
            <button
              type="button"
              onClick={() => navigate('/recipes')}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                arrow_back
              </span>
              {t('nosh.recipeDetail.back', {}, { defaultValue: 'Back to recipes' })}
            </button>
          }
        />
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('nosh.recipeDetail.loadingBody', {}, { defaultValue: 'Looking up details…' })}
        </p>
      </>
    )
  }

  if (!meal) {
    return (
      <>
        <NoshTopBar
          title={t('nosh.recipeDetail.unavailable', {}, { defaultValue: 'Recipe unavailable' })}
          eyebrow={
            <button
              type="button"
              onClick={() => navigate('/recipes')}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
              )}
            >
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                arrow_back
              </span>
              {t('nosh.recipeDetail.back', {}, { defaultValue: 'Back to recipes' })}
            </button>
          }
        />
        <div
          className={cm.cn(
            cm.sp('p', 4),
            cm.cornerRadius('lg'),
            cm.bgColor('error-container'),
            cm.textColor('on-error-container'),
          )}
          role="alert"
        >
          {error ??
            t(
              'nosh.recipeDetail.unavailableBody',
              {},
              {
                defaultValue:
                  'This recipe is unavailable right now. Pick another from your library.',
              },
            )}
        </div>
        <Link
          to="/recipes"
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('nosh.recipeDetail.backToRecipes', {}, { defaultValue: 'Return to your recipes' })}
        </Link>
      </>
    )
  }

  const items = meal.items ?? []
  const totalCalories = Math.round(num(meal.total_calories))

  return (
    <>
      <NoshTopBar
        title={meal.name}
        eyebrow={
          <button
            type="button"
            onClick={() => navigate('/recipes')}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
            )}
          >
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
              arrow_back
            </span>
            {t('nosh.recipeDetail.back', {}, { defaultValue: 'Back to recipes' })}
          </button>
        }
        actions={
          <button
            type="button"
            onClick={handleLogToday}
            disabled={logging}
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
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              add
            </span>
            {logging
              ? t('nosh.recipeDetail.logging', {}, { defaultValue: 'Logging…' })
              : t('nosh.recipeDetail.logToday', {}, { defaultValue: 'Log to today' })}
          </button>
        }
      />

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
      {info ? (
        <div
          className={cm.cn(
            cm.sp('p', 3),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            cm.bgColor('success-container'),
            cm.textColor('on-success-container'),
          )}
          role="status"
        >
          {info}
        </div>
      ) : null}

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
          cm.gap(6),
        )}
      >
        <section
          className={cm.cn(
            cm.sp('p', 8),
            cm.when({ from: 'lg' }).columnSpan(2),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary-container'),
            cm.gradientTo('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', -12),
              cm.offset('right', -12),
              cm.w(48),
              cm.h(48),
              cm.bgColor('primary', 20),
              cm.cornerRadius('full'),
              cm.blur('3xl'),
            )}
            aria-hidden="true"
          />
          <div className={cm.cn(cm.textSize('7xl'), cm.sp('mb', 2))} aria-hidden="true">
            🥗
          </div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary'),
            )}
          >
            {t(
              'nosh.recipeDetail.itemCount',
              { count: items.length },
              { defaultValue: '{{count}} ingredients' },
            )}
          </p>
          <h2
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize('3xl'),
              cm.textColor('on-surface'),
              cm.letterSpacing('tight'),
              cm.sp('mt', 2),
            )}
          >
            {meal.name}
          </h2>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'lg' }), cm.sp('mt', 6))}>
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
                {t('nosh.recipeDetail.totalKcal', {}, { defaultValue: 'Total kcal' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('3xl'),
                  cm.fontWeight('extrabold'),
                  cm.textColor('on-surface'),
                  cm.tabularNumbers,
                )}
              >
                {totalCalories}
              </p>
            </div>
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
                {t('nosh.recipeDetail.protein', {}, { defaultValue: 'Protein' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                  cm.tabularNumbers,
                )}
              >
                {Math.round(num(meal.total_protein))}g
              </p>
            </div>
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
                {t('nosh.recipeDetail.carbs', {}, { defaultValue: 'Carbs' })}
              </p>
              <p
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('semibold'),
                  cm.textColor('on-surface'),
                  cm.tabularNumbers,
                )}
              >
                {Math.round(num(meal.total_carbs))}g
              </p>
            </div>
          </div>
        </section>

        <aside
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
          )}
        >
          <h3
            className={cm.cn(cm.fontWeight('semibold'), cm.sp('mb', 4), cm.textColor('on-surface'))}
          >
            {t('nosh.recipeDetail.ingredientsTitle', {}, { defaultValue: 'Ingredients' })}
          </h3>
          {items.length === 0 ? (
            <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
              {t('nosh.recipeDetail.noItems', {}, { defaultValue: 'No ingredients listed yet.' })}
            </p>
          ) : (
            <ul
              className={cm.cn(
                cm.flex({ direction: 'col' }),
                cm.listStyle('none'),
                cm.divider('y'),
                cm.dividerColor('outline', 30),
              )}
            >
              {items.map((i) => (
                <li
                  key={i.id}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('py', 3),
                  )}
                >
                  <div>
                    <p className={cm.cn(cm.fontWeight('medium'), cm.textColor('on-surface'))}>
                      {i.food_name ??
                        t('nosh.recipeDetail.unnamed', {}, { defaultValue: 'Ingredient' })}
                    </p>
                    <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                      {Math.round(num(i.servings) * 100) / 100} {i.serving_unit}
                    </p>
                  </div>
                  {i.calories != null ? (
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                      )}
                    >
                      {Math.round(num(i.calories))} kcal
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </>
  )
}
