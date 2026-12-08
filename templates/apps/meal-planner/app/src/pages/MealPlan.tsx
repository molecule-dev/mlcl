import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { RecipePicker } from '../components/RecipePicker.js'
import { SimmerTopBar } from '../components/SimmerTopBar.js'
import { WeekNavigator } from '../components/WeekNavigator.js'
import {
  dateOfDay,
  DAY_LABELS,
  DAY_SHORT_LABELS,
  formatDayLabel,
  MEAL_SLOTS,
  type MealSlot,
  num,
  SLOT_META,
  weekStartOf,
} from '../lib/plan.js'

interface PlanEntry {
  id: string
  week_start: string
  day: number
  meal_slot: string
  recipe_id: string
  servings: number | string
  recipe: {
    id: string
    title: string
    servings: number | string
    prep_minutes: number | string
    cook_minutes: number | string
    image_emoji: string
  } | null
}

export function MealPlan() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [weekStart, setWeekStart] = useState<string>(() => weekStartOf())
  const [entries, setEntries] = useState<PlanEntry[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [picker, setPicker] = useState<{ day: number; mealSlot: MealSlot } | null>(null)
  const [regenerating, setRegenerating] = useState(false)

  const loadWeek = useCallback(
    (week: string) => {
      let cancelled = false
      setError(null)
      http
        .get<PlanEntry[]>(`/api/meal-plan?week_start=${week}`)
        .then((res) => {
          if (cancelled) return
          setEntries(Array.isArray(res.data) ? (res.data as PlanEntry[]) : [])
        })
        .catch((e: unknown) => {
          if (cancelled) return
          setError(
            e instanceof Error
              ? e.message
              : t('simmer.plan.fetchError', {}, { defaultValue: 'Could not load the plan.' }),
          )
          setEntries([])
        })
      return () => {
        cancelled = true
      }
    },
    [http, t],
  )

  useEffect(() => loadWeek(weekStart), [loadWeek, weekStart])

  const byCell = useMemo(() => {
    const map = new Map<string, PlanEntry[]>()
    for (const entry of entries ?? []) {
      const key = `${entry.day}|${entry.meal_slot}`
      const list = map.get(key) ?? []
      list.push(entry)
      map.set(key, list)
    }
    return map
  }, [entries])

  const plannedCount = (entries ?? []).length

  const removeEntry = async (entryId: string): Promise<void> => {
    // Optimistic removal; a failure reloads the week from the server.
    setEntries((prev) => prev?.filter((e) => e.id !== entryId) ?? prev)
    try {
      await http.delete(`/api/meal-plan/${entryId}`)
      void track({
        name: 'meal-plan.removed',
        properties: { entry_id: entryId, week_start: weekStart },
      })
    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : t(
              'simmer.plan.removeError',
              {},
              { defaultValue: 'Could not remove the planned meal.' },
            ),
      )
      loadWeek(weekStart)
    }
  }

  const regenerateGroceryList = async (): Promise<void> => {
    setRegenerating(true)
    setError(null)
    try {
      await http.post('/api/grocery-list/regenerate', { week_start: weekStart })
      void track({
        name: 'grocery-list.generated',
        properties: { week_start: weekStart, source: 'plan', items: plannedCount },
      })
      navigate(`/groceries?week=${weekStart}`)
    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : t(
              'simmer.plan.regenerateError',
              {},
              { defaultValue: 'Could not regenerate the grocery list.' },
            ),
      )
    } finally {
      setRegenerating(false)
    }
  }

  const todayIso = new Date().toISOString().slice(0, 10)

  return (
    <>
      <SimmerTopBar
        title={t('simmer.plan.heading', {}, { defaultValue: 'This week' })}
        eyebrow={t(
          'simmer.plan.eyebrow',
          { count: plannedCount },
          { defaultValue: '{{count}} meals planned' },
        )}
      />

      <WeekNavigator weekStart={weekStart} onChange={setWeekStart}>
        <button
          type="button"
          data-mol-id="plan-regenerate-list"
          disabled={regenerating || plannedCount === 0}
          onClick={() => void regenerateGroceryList()}
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).bgColor('primary-light'),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
        >
          <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
            shopping_cart
          </span>
          {regenerating
            ? t('simmer.plan.regenerating', {}, { defaultValue: 'Building list…' })
            : t('simmer.plan.regenerate', {}, { defaultValue: 'Grocery list' })}
        </button>
      </WeekNavigator>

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

      {entries === null ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('simmer.plan.loading', {}, { defaultValue: 'Loading the week…' })}
        </p>
      ) : (
        <div className={cm.cn(cm.overflow('auto', 'x'), cm.sp('pb', 2))}>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gridColumns(7),
              cm.minW({ rem: 56 }),
              cm.gap(2),
            )}
          >
            {/* Day header row */}
            {DAY_SHORT_LABELS.map((label, i) => {
              const isToday = dateOfDay(weekStart, i) === todayIso
              return (
                <div
                  key={label}
                  className={cm.cn(
                    cm.flex({ direction: 'col', align: 'center' }),
                    cm.sp('py', 2),
                    cm.cornerRadius('lg'),
                    isToday
                      ? cm.cn(cm.bgColor('primary-container'), cm.textColor('on-primary-container'))
                      : cm.textColor('on-surface-variant'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('bold'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('wide'),
                    )}
                  >
                    {t(`simmer.plan.days.${i}`, {}, { defaultValue: label })}
                  </span>
                  <span className={cm.cn(cm.textSize('xs'))}>
                    {formatDayLabel(weekStart, i).slice(-2)}
                  </span>
                </div>
              )
            })}

            {/* One row per meal slot */}
            {MEAL_SLOTS.map((slot) => (
              <div key={slot} className={cm.cn(cm.display('contents'))}>
                {DAY_SHORT_LABELS.map((_, day) => {
                  const cellEntries = byCell.get(`${day}|${slot}`) ?? []
                  return (
                    <div
                      key={`${slot}-${day}`}
                      className={cm.cn(
                        cm.flex({ direction: 'col', gap: 'xs' }),
                        cm.sp('p', 2),
                        cm.cornerRadius('xl'),
                        cm.bgColor('surface'),
                        cm.borderWidth(),
                        cm.borderColor('outline', undefined, 20),
                        cm.minH({ rem: 7.5 }),
                      )}
                    >
                      {cellEntries.length === 0 ? (
                        <button
                          type="button"
                          data-mol-id={`cell-add-${slot}-${day}`}
                          aria-label={t(
                            'simmer.plan.addCell',
                            {
                              slot: t(
                                `simmer.slots.${slot}`,
                                {},
                                { defaultValue: SLOT_META[slot].defaultLabel },
                              ),
                              day: t(
                                `simmer.plan.days.${day}`,
                                {},
                                { defaultValue: DAY_LABELS[day] },
                              ),
                            },
                            { defaultValue: 'Add a recipe to {{slot}} on {{day}}' },
                          )}
                          onClick={() => setPicker({ day, mealSlot: slot })}
                          className={cm.cn(
                            cm.flex({
                              direction: 'col',
                              align: 'center',
                              justify: 'center',
                              gap: 'xs',
                            }),
                            cm.w('full'),
                            cm.flexFactor(1),
                            cm.cornerRadius('lg'),
                            cm.borderWidth(),
                            cm.borderStyle('dashed'),
                            cm.borderColor('outline', undefined, 40),
                            cm.textColor('on-surface-variant', 60),
                            cm.when({ on: 'hover' }).borderColor('primary', undefined, 60),
                            cm.when({ on: 'hover' }).textColor('primary'),
                            cm.transition('colors'),
                            cm.minH({ rem: 6 }),
                          )}
                        >
                          <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
                            {SLOT_META[slot].icon}
                          </span>
                          <span
                            aria-hidden="true"
                            className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                          >
                            add
                          </span>
                        </button>
                      ) : (
                        cellEntries.map((entry) => (
                          <div
                            key={entry.id}
                            className={cm.cn(
                              cm.flex({ direction: 'col', gap: 'xs' }),
                              cm.sp('p', 2),
                              cm.cornerRadius('lg'),
                              cm.bgColor('surface-variant', 70),
                              'group',
                              cm.position('relative'),
                            )}
                          >
                            <button
                              disabled={!entry.recipe}
                              type="button"
                              data-mol-id={`entry-open-${entry.id}`}
                              onClick={() =>
                                entry.recipe && navigate(`/recipes/${entry.recipe.id}`)
                              }
                              className={cm.cn(
                                cm.flex({ direction: 'col', gap: 'xs' }),
                                cm.textAlign('left'),
                              )}
                            >
                              <span className={cm.cn(cm.textSize('2xl'))} aria-hidden="true">
                                {entry.recipe?.image_emoji ?? '🍽️'}
                              </span>
                              <span
                                className={cm.cn(
                                  cm.textSize('xs'),
                                  cm.fontWeight('semibold'),
                                  cm.textColor('on-surface'),
                                  cm.lineClamp(3),
                                  cm.sp('pr', 5),
                                )}
                              >
                                {entry.recipe?.title ??
                                  t(
                                    'simmer.plan.unavailable',
                                    {},
                                    { defaultValue: 'Recipe unavailable' },
                                  )}
                              </span>
                              <span
                                className={cm.cn(
                                  cm.textSize('xs'),
                                  cm.textColor('on-surface-variant'),
                                )}
                              >
                                {t(
                                  'simmer.plan.serves',
                                  { count: num(entry.servings) },
                                  { defaultValue: 'serves {{count}}' },
                                )}
                              </span>
                            </button>
                            <button
                              type="button"
                              data-mol-id={`entry-remove-${entry.id}`}
                              aria-label={t(
                                'simmer.plan.removeEntry',
                                {},
                                { defaultValue: 'Remove from plan' },
                              )}
                              onClick={() => void removeEntry(entry.id)}
                              className={cm.cn(
                                cm.flex({ align: 'center', justify: 'center' }),
                                cm.position('absolute'),
                                cm.offset('top', 1),
                                cm.offset('right', 1),
                                cm.w(8),
                                cm.h(8),
                                cm.cornerRadius('full'),
                                cm.bgColor('surface', 80),
                                cm.textColor('on-surface-variant'),
                                cm.opacity(100),
                                cm.when({ from: 'md' }).opacity(0),
                                cm.when({ from: 'md', group: 'hover' }).opacity(100),
                                cm.when({ on: 'hover' }).textColor('error'),
                                cm.when({ on: 'focus' }).opacity(100),
                                cm.transition('opacity'),
                              )}
                            >
                              <span
                                aria-hidden="true"
                                className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                              >
                                close
                              </span>
                            </button>
                          </div>
                        ))
                      )}
                      {cellEntries.length > 0 ? (
                        <button
                          type="button"
                          data-mol-id={`cell-append-${slot}-${day}`}
                          aria-label={t(
                            'simmer.plan.addMore',
                            {
                              slot: t(
                                `simmer.slots.${slot}`,
                                {},
                                { defaultValue: SLOT_META[slot].defaultLabel },
                              ),
                            },
                            { defaultValue: 'Add another recipe to {{slot}}' },
                          )}
                          onClick={() => setPicker({ day, mealSlot: slot })}
                          className={cm.cn(
                            cm.flex({ align: 'center', justify: 'center' }),
                            cm.w('full'),
                            cm.h(8),
                            cm.cornerRadius('md'),
                            cm.borderWidth(),
                            cm.borderStyle('dashed'),
                            cm.borderColor('outline', undefined, 30),
                            cm.textColor('on-surface-variant', 50),
                            cm.when({ on: 'hover' }).borderColor('primary', undefined, 50),
                            cm.when({ on: 'hover' }).textColor('primary'),
                            cm.transition('colors'),
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}
                          >
                            add
                          </span>
                        </button>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mobile-friendly slot legend */}
      <div className={cm.cn(cm.flex({ align: 'center', wrap: 'wrap', gap: 'sm' }))}>
        {MEAL_SLOTS.map((slot) => (
          <span
            key={slot}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
              {SLOT_META[slot].icon}
            </span>
            {t(`simmer.slots.${slot}`, {}, { defaultValue: SLOT_META[slot].defaultLabel })}
          </span>
        ))}
      </div>

      <RecipePicker
        open={picker !== null}
        weekStart={weekStart}
        day={picker?.day ?? 0}
        mealSlot={picker?.mealSlot ?? 'dinner'}
        onClose={() => setPicker(null)}
        onAssigned={() => loadWeek(weekStart)}
      />
    </>
  )
}
