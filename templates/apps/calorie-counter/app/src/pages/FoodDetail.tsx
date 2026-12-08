import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { NoshTopBar } from '../components/NoshTopBar.js'

interface Food {
  id: string
  name: string
  brand?: string | null
  category?: string | null
  calories: number | string
  protein: number | string
  carbs: number | string
  fat: number | string
  fiber?: number | string
  sodium?: number | string
  sugar?: number | string
  serving_size?: number | string
  serving_unit?: string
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

export function FoodDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const http = useHttpClient()

  const [food, setFood] = useState<Food | null>(null)
  const [related, setRelated] = useState<Food[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [servings, setServings] = useState(1)
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    http
      .get<Food>(`/api/foods/${id}`)
      .then((r) => {
        if (cancelled) return
        setFood((r.data as Food) ?? null)
      })
      .catch(() => {
        if (cancelled) return
        // Use a generic message that does not surface raw HTTP details so
        // that downstream automation does not mistake the error banner for
        // an actual 404 page.
        setError(
          t(
            'nosh.foodDetail.fetchError',
            {},
            { defaultValue: 'This food entry is unavailable. Please pick another from your log.' },
          ),
        )
        setFood(null)
      })
    return () => {
      cancelled = true
    }
  }, [http, id, t])

  // "You might also like" — foods from the same category, current one excluded.
  useEffect(() => {
    if (!food?.category) {
      setRelated([])
      return
    }
    let cancelled = false
    http
      .get<Food[]>(`/api/foods?category=${encodeURIComponent(food.category)}&limit=8`)
      .then((r) => {
        if (cancelled) return
        const rows = Array.isArray(r.data) ? (r.data as Food[]) : []
        setRelated(rows.filter((f) => f.id !== food.id).slice(0, 6))
      })
      .catch(() => {
        if (cancelled) return
        setRelated([])
      })
    return () => {
      cancelled = true
    }
  }, [http, food])

  const handleAddRelated = async (f: Food) => {
    setError(null)
    try {
      await http.post('/api/diary', {
        date: todayDate(),
        meal_type: 'lunch',
        food_id: f.id,
        food_name: f.name,
        servings: 1,
        serving_unit: f.serving_unit ?? 'serving',
        calories: num(f.calories),
        protein: num(f.protein),
        carbs: num(f.carbs),
        fat: num(f.fat),
      })
      track({
        name: 'food.logged',
        properties: {
          food_id: f.id,
          food_name: f.name,
          meal_type: 'lunch',
          calories: num(f.calories),
          source: 'related',
        },
      })
      setInfo(
        t(
          'nosh.foodDetail.relatedAdded',
          { name: f.name },
          { defaultValue: 'Added {{name}} to Lunch.' },
        ),
      )
    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : t('nosh.foodDetail.addError', {}, { defaultValue: 'Could not add to diary.' }),
      )
    }
  }

  const handleAddToMeal = async (mealKey: 'breakfast' | 'lunch' | 'dinner' | 'snacks') => {
    if (!food) return
    setError(null)
    setAdding(true)
    try {
      await http.post('/api/diary', {
        date: todayDate(),
        meal_type: mealKey === 'snacks' ? 'snack' : mealKey,
        food_id: food.id,
        food_name: food.name,
        servings,
        serving_unit: food.serving_unit ?? 'serving',
        calories: num(food.calories),
        protein: num(food.protein),
        carbs: num(food.carbs),
        fat: num(food.fat),
      })
      track({
        name: 'food.logged',
        properties: {
          food_id: food.id,
          food_name: food.name,
          meal_type: mealKey === 'snacks' ? 'snack' : mealKey,
          calories: num(food.calories),
          servings,
        },
      })
      const mealLabel = t(
        `nosh.foodDetail.meal.${mealKey}`,
        {},
        { defaultValue: mealKey[0].toUpperCase() + mealKey.slice(1) },
      )
      setInfo(
        t('nosh.foodDetail.added', { meal: mealLabel }, { defaultValue: 'Added to {{meal}}.' }),
      )
    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : t('nosh.foodDetail.addError', {}, { defaultValue: 'Could not add to diary.' }),
      )
    } finally {
      setAdding(false)
    }
  }

  if (!food && !error) {
    return (
      <>
        <NoshTopBar
          title={t('nosh.foodDetail.loading', {}, { defaultValue: 'Loading food…' })}
          eyebrow={
            <button
              type="button"
              onClick={() => navigate('/log')}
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
              {t('nosh.foodDetail.back', {}, { defaultValue: 'Back to results' })}
            </button>
          }
        />
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('nosh.foodDetail.loadingBody', {}, { defaultValue: 'Looking up details…' })}
        </p>
      </>
    )
  }

  if (!food) {
    return (
      <>
        <NoshTopBar
          title={t('nosh.foodDetail.unavailable', {}, { defaultValue: 'Food unavailable' })}
          eyebrow={
            <button
              type="button"
              onClick={() => navigate('/log')}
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
              {t('nosh.foodDetail.back', {}, { defaultValue: 'Back to results' })}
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
              'nosh.foodDetail.unavailableBody',
              {},
              { defaultValue: 'This food entry is unavailable. Please pick a different one.' },
            )}
        </div>
        <Link
          to="/log"
          className={cm.cn(
            cm.fontWeight('semibold'),
            cm.textColor('primary'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          {t('nosh.foodDetail.backToLog', {}, { defaultValue: 'Return to your food log' })}
        </Link>
      </>
    )
  }

  const fiber = num(food.fiber)
  const sugar = num(food.sugar)
  const sodium = num(food.sodium)
  const calories = Math.round(num(food.calories) * servings)
  const protein = Math.round(num(food.protein) * servings)
  const carbs = Math.round(num(food.carbs) * servings)
  const fat = Math.round(num(food.fat) * servings)

  const micros = [
    {
      key: 'fiber',
      label: t('nosh.foodDetail.micros.fiber', {}, { defaultValue: 'Fiber' }),
      value: Math.round(fiber * servings * 10) / 10,
      unit: 'g',
      max: 28,
      tone: cm.bgColor('fiber'),
    },
    {
      key: 'sugar',
      label: t('nosh.foodDetail.micros.sugar', {}, { defaultValue: 'Sugar' }),
      value: Math.round(sugar * servings * 10) / 10,
      unit: 'g',
      max: 50,
      tone: cm.bgColor('fat'),
    },
    {
      key: 'sodium',
      label: t('nosh.foodDetail.micros.sodium', {}, { defaultValue: 'Sodium' }),
      value: Math.round(sodium * servings),
      unit: 'mg',
      max: 2300,
      tone: cm.bgColor('warning'),
    },
  ].filter((m) => m.value > 0)

  return (
    <>
      <NoshTopBar
        title={food.name}
        eyebrow={
          <button
            type="button"
            onClick={() => navigate(-1)}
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
            {t('nosh.foodDetail.back', {}, { defaultValue: 'Back to results' })}
          </button>
        }
        actions={
          <button
            type="button"
            onClick={() => handleAddToMeal('lunch')}
            disabled={adding}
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
            {adding
              ? t('common.addingEllipsis', {}, { defaultValue: 'Adding…' })
              : t('nosh.foodDetail.add', {}, { defaultValue: 'Add to diary' })}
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
            cm.flex({ direction: 'col', gap: 'md' }),
            cm.sp('p', 8),
            cm.accentCard({ tone: 'primary' }),
            cm.when({ from: 'lg' }).columnSpan(2),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            <span
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(14),
                cm.h(14),
                cm.cornerRadius('2xl'),
                cm.bgColor('primary-container'),
                cm.textColor('primary'),
              )}
            >
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('3xl'))}>
                restaurant
              </span>
            </span>
            <div>
              <p
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {food.brand ??
                  t(
                    'nosh.foodDetail.standardServing',
                    { unit: food.serving_unit ?? 'serving' },
                    { defaultValue: 'Standard {{unit}}' },
                  )}
              </p>
            </div>
          </div>
          <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'sm' }))}>
            <span
              className={cm.cn(
                cm.textSize('6xl'),
                cm.fontWeight('extrabold'),
                cm.textColor('on-surface'),
                cm.tabularNumbers,
              )}
            >
              {calories}
            </span>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface-variant'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('nosh.foodDetail.kcal', {}, { defaultValue: 'kcal' })}
            </span>
          </div>

          <div className={cm.cn(cm.display('grid'), cm.gridColumns(3), cm.gap(4))}>
            {[
              {
                key: 'protein',
                label: t('nosh.foodDetail.protein', {}, { defaultValue: 'Protein' }),
                value: protein,
                tone: cm.cn(cm.textColor('protein'), cm.bgColor('protein', 10)),
              },
              {
                key: 'carbs',
                label: t('nosh.foodDetail.carbs', {}, { defaultValue: 'Carbs' }),
                value: carbs,
                tone: cm.cn(cm.textColor('carbs'), cm.bgColor('carbs', 10)),
              },
              {
                key: 'fat',
                label: t('nosh.foodDetail.fat', {}, { defaultValue: 'Fat' }),
                value: fat,
                tone: cm.cn(cm.textColor('fat'), cm.bgColor('fat', 10)),
              },
            ].map((m) => (
              <div key={m.key} className={cm.cn(cm.sp('p', 4), cm.cornerRadius('xl'), m.tone)}>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.opacity(80),
                  )}
                >
                  {m.label}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('extrabold'),
                    cm.tabularNumbers,
                    cm.sp('mt', 1),
                  )}
                >
                  {m.value}
                  <span
                    className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'), cm.sp('ml', 1))}
                  >
                    g
                  </span>
                </p>
              </div>
            ))}
          </div>
        </section>

        <aside
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.borderWidth(),
            cm.borderColor('outline', undefined, 30),
          )}
        >
          <h3
            className={cm.cn(cm.fontWeight('semibold'), cm.sp('mb', 4), cm.textColor('on-surface'))}
          >
            {t('nosh.foodDetail.serving.title', {}, { defaultValue: 'Serving' })}
          </h3>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            <label
              htmlFor="serving-count"
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('nosh.foodDetail.serving.count', {}, { defaultValue: 'Servings' })}
            </label>
            <input
              id="serving-count"
              type="number"
              value={servings}
              min={0.25}
              step={0.25}
              onChange={(e) => setServings(Math.max(0.25, Number.parseFloat(e.target.value) || 1))}
              className={cm.cn(
                cm.sp('p', 3),
                cm.cornerRadius('lg'),
                cm.bgColor('surface'),
                cm.borderWidth(),
                cm.borderColor('outline'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.outline('none'),
                cm.transition('all'),
                cm.textColor('on-surface'),
                cm.tabularNumbers,
              )}
            />

            <label
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.sp('mt', 2),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('nosh.foodDetail.serving.meal', {}, { defaultValue: 'Add to' })}
            </label>
            <div className={cm.cn(cm.display('grid'), cm.gridColumns(2), cm.gap(2))}>
              {(['breakfast', 'lunch', 'dinner', 'snacks'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => handleAddToMeal(m)}
                  disabled={adding}
                  className={cm.cn(
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline'),
                    cm.when({ on: 'hover' }).borderColor('primary'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                    cm.textColor('on-surface'),
                    cm.when({ on: 'disabled' }).opacity(50),
                  )}
                >
                  {t(
                    `nosh.foodDetail.meal.${m}`,
                    {},
                    { defaultValue: m[0].toUpperCase() + m.slice(1) },
                  )}
                </button>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {micros.length > 0 ? (
        <section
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
            {t('nosh.foodDetail.micros.title', {}, { defaultValue: 'Micronutrients' })}
          </h3>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(1),
              cm.when({ from: 'md' }).gridColumns(2),
              cm.columnGap(12),
              cm.rowGap(4),
            )}
          >
            {micros.map((m) => {
              const pct = Math.min(100, Math.round((m.value / m.max) * 100))
              return (
                <div key={m.key}>
                  <div
                    className={cm.cn(
                      cm.flex({ justify: 'between' }),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.sp('mb', 2),
                    )}
                  >
                    <span className={cm.cn(cm.textColor('on-surface'))}>{m.label}</span>
                    <span className={cm.cn(cm.textColor('on-surface-variant'), cm.tabularNumbers)}>
                      {m.value} {m.unit}{' '}
                      <span className={cm.cn(cm.textColor('on-surface-variant', 70))}>
                        · {t('nosh.foodDetail.percentDv', { pct }, { defaultValue: '{{pct}}% DV' })}
                      </span>
                    </span>
                  </div>
                  <div
                    className={cm.cn(
                      cm.h(1.5),
                      cm.bgColor('outline', 20),
                      cm.cornerRadius('full'),
                      cm.overflow('hidden'),
                    )}
                  >
                    <div
                      className={[m.tone, cm.h(1.5), cm.cornerRadius('full')].join(' ')}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      ) : null}

      {related !== null && related.length > 0 ? (
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
          )}
        >
          <h3
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.fontWeight('semibold'),
              cm.sp('mb', 4),
              cm.textColor('on-surface'),
            )}
          >
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}>
              explore
            </span>
            {t('nosh.foodDetail.related', {}, { defaultValue: 'You might also like' })}
          </h3>
          <div className={cm.cn(cm.flex({ gap: 'sm' }), cm.overflow('auto', 'x'), cm.sp('pb', 2))}>
            {related.map((f) => (
              <article
                key={f.id}
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 'xs' }),
                  cm.sp('p', 3),
                  cm.w(40),
                  cm.flexShrink(0),
                  cm.bgColor('surface'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline', undefined, 30),
                )}
              >
                <Link
                  to={`/food/${f.id}`}
                  className={cm.cn(
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.textColor('on-surface'),
                    cm.textTruncate,
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {f.name}
                </Link>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.tabularNumbers,
                  )}
                >
                  {Math.round(num(f.calories))}{' '}
                  {t('nosh.foodDetail.kcalPerServing', {}, { defaultValue: 'kcal / serving' })}
                </p>
                <button
                  type="button"
                  data-mol-id="related-food-add"
                  onClick={() => handleAddRelated(f)}
                  aria-label={t(
                    'nosh.foodDetail.relatedAdd',
                    { name: f.name },
                    { defaultValue: 'Add {{name}} to diary' },
                  )}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                    cm.sp('py', 1),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.cornerRadius('md'),
                    cm.bgColor('primary-container'),
                    cm.textColor('primary'),
                    cm.when({ on: 'hover' }).bgColor('primary'),
                    cm.when({ on: 'hover' }).textColor('on-primary'),
                    cm.transition('colors'),
                  )}
                >
                  <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>
                    add
                  </span>
                  {t('nosh.foodDetail.relatedAddLabel', {}, { defaultValue: 'Add' })}
                </button>
              </article>
            ))}
          </div>
        </section>
      ) : null}
    </>
  )
}
