import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { NoshTopBar } from '../components/NoshTopBar.js'

interface SavedMeal {
  id: string
  name: string
  total_calories: number | string
  total_protein: number | string
  total_carbs: number | string
  total_fat: number | string
}

const num = (v: number | string | null | undefined): number => {
  const n = typeof v === 'string' ? Number.parseFloat(v) : (v ?? 0)
  return Number.isFinite(n) ? Number(n) : 0
}

const EMOJIS = ['🥗', '🥣', '🍜', '🫐', '🐟', '🍛', '🍲', '🥙', '🌮', '🍱']

export function Recipes() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [recipes, setRecipes] = useState<SavedMeal[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [showNewForm, setShowNewForm] = useState(false)
  const [newName, setNewName] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    setError(null)
    http
      .get<SavedMeal[]>('/api/meals')
      .then((res) => {
        if (cancelled) return
        const arr = Array.isArray(res.data) ? (res.data as SavedMeal[]) : []
        setRecipes(arr)
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(
          e instanceof Error
            ? e.message
            : t('nosh.recipes.fetchError', {}, { defaultValue: 'Could not load recipes.' }),
        )
        setRecipes([])
      })
    return () => {
      cancelled = true
    }
  }, [http, t, refreshTick])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim() || creating) return
    setCreating(true)
    try {
      await http.post('/api/meals', {
        name: newName.trim(),
        items: [
          {
            food_id: null,
            servings: 1,
            serving_unit: 'serving',
            calories: 0,
            protein: 0,
            carbs: 0,
            fat: 0,
          },
        ],
      })
      setNewName('')
      setShowNewForm(false)
      setRefreshTick((n) => n + 1)
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : t('nosh.recipes.createError', {}, { defaultValue: 'Could not create recipe.' }),
      )
    } finally {
      setCreating(false)
    }
  }

  return (
    <>
      <NoshTopBar
        title={t('nosh.recipes.heading', {}, { defaultValue: 'My recipes' })}
        eyebrow={t('nosh.recipes.eyebrow', {}, { defaultValue: 'Saved & favorites' })}
        actions={
          <button
            type="button"
            onClick={() => setShowNewForm((v) => !v)}
            aria-expanded={showNewForm}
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
              {showNewForm ? 'close' : 'add'}
            </span>
            {showNewForm
              ? t('common.cancel', {}, { defaultValue: 'Cancel' })
              : t('nosh.recipes.create', {}, { defaultValue: 'New recipe' })}
          </button>
        }
      />

      {showNewForm ? (
        <form
          onSubmit={handleCreate}
          className={cm.cn(
            cm.sp('p', 5),
            cm.flex({ direction: 'col', gap: 'sm' }),
            cm.bgColor('surface'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.borderWidth(),
            cm.borderColor('primary', undefined, 30),
          )}
        >
          <label
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('nosh.recipes.nameLabel', {}, { defaultValue: 'Recipe name' })}
          </label>
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
            placeholder={t(
              'nosh.recipes.recipeNameExample',
              {},
              { defaultValue: 'e.g. Mediterranean Bowl' },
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
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
              cm.outline('none'),
            )}
          />
          <div className={cm.cn(cm.flex({ gap: 'sm' }))}>
            <button
              type="submit"
              disabled={creating || !newName.trim()}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.fontWeight('semibold'),
                cm.bgColor('accent'),
                cm.textColor('on-accent'),
                cm.cornerRadius('full'),
                cm.when({ on: 'hover' }).bgColor('accent', 90),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
            >
              {creating
                ? t('common.creatingEllipsis', {}, { defaultValue: 'Creating…' })
                : t('nosh.recipes.save', {}, { defaultValue: 'Create recipe' })}
            </button>
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
          </div>
        </form>
      ) : null}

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
          {t('nosh.recipes.loading', {}, { defaultValue: 'Loading recipes…' })}
        </p>
      ) : recipes.length === 0 ? (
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
          <h3 className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
            {t('nosh.recipes.empty.title', {}, { defaultValue: 'No saved recipes yet' })}
          </h3>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('sm'))}
          >
            {t(
              'nosh.recipes.empty.body',
              {},
              { defaultValue: 'Create your first recipe to log a full meal in a single tap.' },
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
          {recipes.map((r, i) => {
            const calories = Math.round(num(r.total_calories))
            return (
              <button
                key={r.id}
                type="button"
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
                    {EMOJIS[i % EMOJIS.length]}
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
                    {t('common.saved', {}, { defaultValue: 'Saved' })}
                  </span>
                </div>
                <h3
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.sp('mt', 4),
                    cm.textColor('on-surface'),
                    cm.when({ group: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {r.name}
                </h3>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'lg' }),
                    cm.textSize('sm'),
                    cm.sp('mt', 2),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span className={cm.flex({ align: 'center', gap: 'xs' })}>
                    <span
                      aria-hidden="true"
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                    >
                      local_fire_department
                    </span>
                    <span className={cm.cn(cm.tabularNumbers)}>
                      {t(
                        'nosh.recipes.calorieValue',
                        { count: calories },
                        { defaultValue: '{{count}} kcal' },
                      )}
                    </span>
                  </span>
                </div>
              </button>
            )
          })}
          <button
            type="button"
            onClick={() => setShowNewForm(true)}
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
              {t('nosh.recipes.addCard', {}, { defaultValue: 'Add another recipe' })}
            </span>
          </button>
        </div>
      )}
    </>
  )
}
