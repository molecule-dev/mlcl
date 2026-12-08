import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { RecipePicker } from '../components/RecipePicker.js'
import { SimmerTopBar } from '../components/SimmerTopBar.js'
import { formatQuantityWithUnit, num, weekStartOf } from '../lib/plan.js'

interface RecipeDetailRow {
  id: string
  user_id: string | null
  title: string
  description: string
  servings: number | string
  prep_minutes: number | string
  cook_minutes: number | string
  tags: string[]
  image_emoji: string
  ingredients: Array<{ id: string; item_name: string; quantity: number | string; unit: string }>
  steps: Array<{ id: string; position: number; text: string }>
}

export function RecipeDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { id } = useParams<{ id: string }>()
  const [recipe, setRecipe] = useState<RecipeDetailRow | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [scaler, setScaler] = useState<number>(1)
  const [pantryNames, setPantryNames] = useState<Set<string>>(new Set())
  const [pickerOpen, setPickerOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setNotFound(false)
    http
      .get<RecipeDetailRow>(`/api/recipes/${id}`)
      .then((res) => {
        if (cancelled) return
        const row = res.data as RecipeDetailRow
        setRecipe(row)
        setScaler(num(row.servings) || 1)
      })
      .catch(() => {
        if (cancelled) return
        setNotFound(true)
      })
    return () => {
      cancelled = true
    }
  }, [http, id])

  useEffect(() => {
    let cancelled = false
    http
      .get<Array<{ name: string }>>('/api/pantry?limit=500')
      .then((res) => {
        if (cancelled) return
        const rows = Array.isArray(res.data) ? (res.data as Array<{ name: string }>) : []
        setPantryNames(
          new Set(rows.map((r) => r.name.trim().toLowerCase()).filter((n) => n.length > 0)),
        )
      })
      .catch(() => {
        // Pantry badges are a nicety; an empty set renders none.
      })
    return () => {
      cancelled = true
    }
  }, [http])

  if (notFound) {
    return (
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
          {t('simmer.recipe.notFound', {}, { defaultValue: 'Recipe not found' })}
        </h2>
        <button
          type="button"
          data-mol-id="recipe-notfound-back"
          onClick={() => navigate('/recipes')}
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.fontWeight('semibold'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.cornerRadius('full'),
            cm.when({ on: 'hover' }).bgColor('primary-light'),
            cm.transition('colors'),
          )}
        >
          {t('simmer.recipe.backToBox', {}, { defaultValue: 'Back to the recipe box' })}
        </button>
      </div>
    )
  }

  if (!recipe) {
    return (
      <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
        {error ?? t('simmer.recipe.loading', {}, { defaultValue: 'Loading recipe…' })}
      </p>
    )
  }

  const baseServings = num(recipe.servings) || 1
  const owned = recipe.user_id !== null

  const handleDelete = async (): Promise<void> => {
    if (!id) return
    try {
      await http.delete(`/api/recipes/${id}`)
      void track({ name: 'recipe.deleted', properties: { recipe_id: id } })
      navigate('/recipes', { replace: true })
    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : t('simmer.recipe.deleteError', {}, { defaultValue: 'Could not delete recipe.' }),
      )
    }
  }

  const ingredientIsInPantry = (name: string): boolean => pantryNames.has(name.trim().toLowerCase())

  return (
    <>
      <SimmerTopBar
        title={recipe.title}
        eyebrow={
          <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
            <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
              schedule
            </span>
            {t(
              'simmer.recipe.meta',
              {
                prep: num(recipe.prep_minutes),
                cook: num(recipe.cook_minutes),
                total: num(recipe.prep_minutes) + num(recipe.cook_minutes),
              },
              { defaultValue: '{{prep}} min prep · {{cook}} min cook · {{total}} total' },
            )}
          </span>
        }
        actions={
          <span className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            {owned ? (
              <button
                type="button"
                data-mol-id="recipe-edit"
                onClick={() => navigate(`/recipes/${recipe.id}/edit`)}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  cm.cornerRadius('full'),
                  cm.borderWidth(),
                  cm.borderColor('outline'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).borderColor('primary'),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                  edit
                </span>
                {t('common.edit', {}, { defaultValue: 'Edit' })}
              </button>
            ) : null}
            <button
              type="button"
              data-mol-id="recipe-add-to-week"
              onClick={() => setPickerOpen(true)}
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
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                calendar_add_on
              </span>
              {t('simmer.recipe.addToWeek', {}, { defaultValue: 'Add to week' })}
            </button>
          </span>
        }
      />

      <RecipePicker
        open={pickerOpen}
        weekStart={weekStartOf()}
        day={0}
        mealSlot="dinner"
        onClose={() => setPickerOpen(false)}
        onAssigned={() => undefined}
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

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
          cm.gap(6),
          cm.alignItems('start'),
        )}
      >
        {/* Ingredients + scaler */}
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.when({ from: 'lg' }).position('sticky'),
            cm.when({ from: 'lg' }).offset('top', 6),
            cm.accentCard({ tone: 'primary' }),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}>
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.textColor('on-surface'),
              )}
            >
              {t('simmer.recipe.ingredients', {}, { defaultValue: 'Ingredients' })}
            </h2>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.borderColor('outline'),
                cm.sp('px', 1),
                cm.sp('py', 1),
              )}
            >
              <button
                type="button"
                data-mol-id="scaler-decrease"
                aria-label={t('simmer.recipe.scaler.less', {}, { defaultValue: 'Fewer servings' })}
                onClick={() => setScaler((s) => Math.max(1, s - 1))}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(8),
                  cm.h(8),
                  cm.cornerRadius('full'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('primary-container', 50),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                  remove
                </span>
              </button>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface'),
                  cm.sp('px', 1),
                  cm.minW({ rem: 4.5 }),
                  cm.textAlign('center'),
                )}
                data-mol-id="scaler-servings"
              >
                {t(
                  'simmer.recipe.scaler.servings',
                  { count: scaler },
                  { defaultValue: '{{count}} servings' },
                )}
              </span>
              <button
                type="button"
                data-mol-id="scaler-increase"
                aria-label={t('simmer.recipe.scaler.more', {}, { defaultValue: 'More servings' })}
                onClick={() => setScaler((s) => Math.min(50, s + 1))}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(8),
                  cm.h(8),
                  cm.cornerRadius('full'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('primary-container', 50),
                  cm.when({ on: 'hover' }).textColor('primary'),
                  cm.transition('colors'),
                )}
              >
                <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                  add
                </span>
              </button>
            </div>
          </div>
          <ul
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.listStyle('none'),
              cm.divider('y'),
              cm.dividerColor('outline', 20),
            )}
          >
            {(recipe.ingredients ?? []).map((ing) => {
              const scaled = (num(ing.quantity) * scaler) / baseServings
              const have = ingredientIsInPantry(ing.item_name)
              return (
                <li
                  key={ing.id}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                    cm.sp('py', 3),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      have
                        ? cm.cn(
                            cm.textDecoration('line-through'),
                            cm.textColor('on-surface-variant'),
                          )
                        : cm.textColor('on-surface'),
                    )}
                  >
                    {ing.item_name}
                    {have ? (
                      <span
                        className={cm.cn(
                          cm.sp('ml', 2),
                          cm.sp('px', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.cornerRadius('full'),
                          cm.bgColor('have-it-light'),
                          cm.textColor('have-it'),
                          cm.textDecoration('none'),
                        )}
                        title={t(
                          'simmer.recipe.inPantry',
                          {},
                          { defaultValue: 'You already have this' },
                        )}
                      >
                        {t('simmer.recipe.inPantryShort', {}, { defaultValue: 'in pantry' })}
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface-variant'),
                      cm.tabularNumbers,
                    )}
                  >
                    {formatQuantityWithUnit(scaled, ing.unit)}
                  </span>
                </li>
              )
            })}
          </ul>
          <p
            className={cm.cn(cm.textSize('xs'), cm.sp('mt', 3), cm.textColor('on-surface-variant'))}
          >
            {t(
              'simmer.recipe.scaler.hint',
              {},
              { defaultValue: 'Quantities rescale to the servings you pick.' },
            )}
          </p>
        </section>

        {/* Hero + description + steps */}
        <section
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'lg' }),
            cm.when({ from: 'lg' }).columnSpan(2),
          )}
        >
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.flex({ direction: 'col', gap: 'md' }),
              cm.bgColor('surface'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
            )}
          >
            <div className={cm.cn(cm.flex({ align: 'start', justify: 'between', gap: 'md' }))}>
              <span className={cm.cn(cm.textSize('6xl'))} aria-hidden="true">
                {recipe.image_emoji}
              </span>
              <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexWrap('wrap'))}>
                {(recipe.tags ?? []).map((tag) => (
                  <span
                    key={tag}
                    className={cm.cn(
                      cm.sp('px', 3),
                      cm.sp('py', 1),
                      cm.textSize('xs'),
                      cm.fontWeight('medium'),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary-container'),
                      cm.textColor('on-primary-container'),
                    )}
                  >
                    #{tag}
                  </span>
                ))}
              </span>
            </div>
            <p className={cm.cn(cm.textSize('lg'), cm.textColor('on-surface-variant'))}>
              {recipe.description}
            </p>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'lg' }),
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              <span>
                {t(
                  'simmer.recipe.baseServings',
                  { count: baseServings },
                  { defaultValue: 'Recipe serves {{count}}' },
                )}
              </span>
              {!owned ? (
                <span className={cm.cn(cm.textSize('xs'), cm.italic)}>
                  {t(
                    'simmer.recipe.catalogNote',
                    {},
                    { defaultValue: 'From the starter catalog — save a copy to edit it.' },
                  )}
                </span>
              ) : null}
            </div>
          </div>

          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.bgColor('surface'),
              cm.cornerRadius('2xl'),
              cm.shadow('sm'),
            )}
          >
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.sp('mb', 4),
                cm.textColor('on-surface'),
              )}
            >
              {t('simmer.recipe.steps', {}, { defaultValue: 'Steps' })}
            </h2>
            {(recipe.steps ?? []).length === 0 ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t(
                  'simmer.recipe.noSteps',
                  {},
                  { defaultValue: 'No written steps yet — cook it your way.' },
                )}
              </p>
            ) : (
              <ol
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 'md' }),
                  cm.listStyle('decimal'),
                  cm.sp('pl', 6),
                )}
              >
                {(recipe.steps ?? []).map((step) => (
                  <li
                    key={step.id}
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.textColor('on-surface'),
                      cm.lineHeight('relaxed'),
                    )}
                  >
                    {step.text}
                  </li>
                ))}
              </ol>
            )}
          </section>

          {/* Kitchen Notes & Carryover Prep — the design's editorial bento */}
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.bgColor('surface-container-low'),
              cm.cornerRadius('2xl'),
              cm.borderWidth(),
              cm.borderColor('outline', undefined, 30),
            )}
          >
            <h3
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.textColor('primary'),
                cm.sp('mb', 4),
              )}
            >
              <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
                auto_stories
              </span>
              {t(
                'simmer.recipe.notes.title',
                {},
                { defaultValue: 'Kitchen Notes & Carryover Prep' },
              )}
            </h3>
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'md' }).gridColumns(2),
                cm.gap(4),
              )}
            >
              <div
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.flex({ direction: 'col', gap: 'xs' }),
                  cm.bgColor('surface'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline', undefined, 30),
                )}
              >
                <p
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('secondary'),
                  )}
                >
                  <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                    recycling
                  </span>
                  {t('simmer.recipe.notes.batch', {}, { defaultValue: 'Batch cooking strategy' })}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.flexFactor(1),
                  )}
                >
                  {t(
                    'simmer.recipe.notes.batchBody',
                    {},
                    {
                      defaultValue:
                        "Cooking for plan-night? Double the pot and stash the extra — tomorrow's lunch or Tuesday's grain bowl assembles itself from the leftovers.",
                    },
                  )}
                </p>
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor('primary'),
                  )}
                >
                  <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>
                    calendar_add_on
                  </span>
                  {t(
                    'simmer.recipe.notes.batchHint',
                    {},
                    { defaultValue: 'Plan the leftovers onto any open slot →' },
                  )}
                </span>
              </div>
              <div
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.flex({ direction: 'col', gap: 'xs' }),
                  cm.bgColor('surface'),
                  cm.cornerRadius('xl'),
                  cm.borderWidth(),
                  cm.borderColor('outline', undefined, 30),
                )}
              >
                <p
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.textColor('tertiary'),
                  )}
                >
                  <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                    kitchen
                  </span>
                  {t('simmer.recipe.notes.pantry', {}, { defaultValue: 'Pantry check' })}
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                    cm.flexFactor(1),
                  )}
                >
                  {t(
                    'simmer.recipe.notes.pantryBody',
                    {},
                    {
                      defaultValue:
                        'Ingredients you already stock are struck through on the list — check the pantry before you shop and the grocery list does the deduping.',
                    },
                  )}
                </p>
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>
                    shopping_basket
                  </span>
                  {t(
                    'simmer.recipe.notes.pantryHint',
                    {},
                    { defaultValue: 'Keeps staples off the list automatically' },
                  )}
                </span>
              </div>
            </div>
          </section>

          {owned ? (
            <section
              className={cm.cn(
                cm.sp('p', 6),
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
                cm.borderWidth(),
                cm.borderColor('error', undefined, 30),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.gap(4),
                cm.flexWrap('wrap'),
              )}
            >
              <div>
                <h3 className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
                  {t('simmer.recipe.delete.title', {}, { defaultValue: 'Delete this recipe' })}
                </h3>
                <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'simmer.recipe.delete.body',
                    {},
                    {
                      defaultValue: 'Removes it from your box and from any week it is planned on.',
                    },
                  )}
                </p>
              </div>
              {confirmDelete ? (
                <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
                  <button
                    disabled={!id}
                    type="button"
                    data-mol-id="recipe-delete-confirm"
                    onClick={() => void handleDelete()}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.fontWeight('semibold'),
                      cm.textSize('sm'),
                      cm.cornerRadius('lg'),
                      cm.bgColor('error'),
                      cm.textColor('on-error'),
                      cm.when({ on: 'hover' }).bgColor('error', 90),
                      cm.transition('colors'),
                    )}
                  >
                    {t('common.delete', {}, { defaultValue: 'Delete' })}
                  </button>
                  <button
                    type="button"
                    data-mol-id="recipe-delete-cancel"
                    onClick={() => setConfirmDelete(false)}
                    className={cm.cn(
                      cm.sp('px', 4),
                      cm.sp('py', 2),
                      cm.fontWeight('medium'),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('on-surface'),
                      cm.transition('colors'),
                    )}
                  >
                    {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  data-mol-id="recipe-delete"
                  onClick={() => setConfirmDelete(true)}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('lg'),
                    cm.bgColor('error-container'),
                    cm.textColor('on-error-container'),
                    cm.when({ on: 'hover' }).bgColor('error'),
                    cm.when({ on: 'hover' }).textColor('on-error'),
                    cm.transition('colors'),
                  )}
                >
                  {t('common.delete', {}, { defaultValue: 'Delete' })}
                </button>
              )}
            </section>
          ) : null}
        </section>
      </div>
    </>
  )
}
