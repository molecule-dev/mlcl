import { useEffect, useMemo, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { NoshTopBar } from '../components/NoshTopBar.js'

interface MacroGoal {
  key: 'protein' | 'carbs' | 'fat' | 'fiber'
  label: string
  defaultGrams: number
  tone: string
  /** The accent bar color (a CSS color or variable). */
  accent: string
}

const MACROS: MacroGoal[] = [
  {
    key: 'protein',
    label: 'Protein',
    defaultGrams: 120,
    get tone() {
      return getClassMap().bgColor('protein', 5)
    },
    accent: 'var(--color-protein)',
  },
  {
    key: 'carbs',
    label: 'Carbs',
    defaultGrams: 240,
    get tone() {
      return getClassMap().bgColor('carbs', 5)
    },
    accent: 'var(--color-carbs)',
  },
  {
    key: 'fat',
    label: 'Fat',
    defaultGrams: 70,
    get tone() {
      return getClassMap().bgColor('fat', 5)
    },
    accent: 'var(--color-fat)',
  },
  {
    key: 'fiber',
    label: 'Fiber',
    defaultGrams: 35,
    get tone() {
      return getClassMap().bgColor('fiber', 5)
    },
    accent: 'var(--color-fiber)',
  },
]

interface GoalResponse {
  calories: number | string
  protein: number | string
  carbs: number | string
  fat: number | string
  fiber?: number | string
}

const num = (v: number | string | null | undefined): number => {
  const n = typeof v === 'string' ? Number.parseFloat(v) : (v ?? 0)
  return Number.isFinite(n) ? Number(n) : 0
}

export function Goals() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [calories, setCalories, fillCalories] = useForm({ defaultValues: { value: 2000 } }).asState(
    'value',
  )
  const [activity, setActivity] = useState<'sedentary' | 'light' | 'moderate' | 'active'>(
    'moderate',
  )
  const [grams, setGrams] = useState<Record<MacroGoal['key'], number>>(() => ({
    protein: 120,
    carbs: 240,
    fat: 70,
    fiber: 35,
  }))
  const [editing, setEditing] = useState<MacroGoal['key'] | null>(null)
  const [editValue, setEditValue] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    http
      .get<GoalResponse>('/api/goals')
      .then((r) => {
        if (cancelled || !r.data) return
        const g = r.data as GoalResponse
        fillCalories(Math.round(num(g.calories)) || 2000)
        setGrams({
          protein: Math.round(num(g.protein)) || 120,
          carbs: Math.round(num(g.carbs)) || 240,
          fat: Math.round(num(g.fat)) || 70,
          fiber: Math.round(num(g.fiber ?? 35)) || 35,
        })
      })
      .catch(() => {
        // Defaults already set
      })
    return () => {
      cancelled = true
    }
  }, [fillCalories, http])

  const persistGoal = async (next: {
    calories?: number
    protein?: number
    carbs?: number
    fat?: number
    fiber?: number
  }) => {
    setSaving(true)
    setError(null)
    setInfo(null)
    try {
      await http.post('/api/goals', {
        calories: next.calories ?? calories,
        protein: next.protein ?? grams.protein,
        carbs: next.carbs ?? grams.carbs,
        fat: next.fat ?? grams.fat,
        fiber: next.fiber ?? grams.fiber,
      })
      track({
        name: 'calorie.goal_updated',
        properties: {
          calories: next.calories ?? calories,
          protein: next.protein ?? grams.protein,
          carbs: next.carbs ?? grams.carbs,
          fat: next.fat ?? grams.fat,
        },
      })
      setInfo(t('nosh.goals.saved', {}, { defaultValue: 'Goals saved.' }))
    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : t('nosh.goals.saveError', {}, { defaultValue: 'Could not save goals.' }),
      )
    } finally {
      setSaving(false)
    }
  }

  const handleCalorieCommit = () => {
    persistGoal({ calories })
  }

  const handleActivity = async (level: typeof activity) => {
    // Re-scale the user's CURRENT calorie target (never a hardcoded base, or a
    // custom target would be clobbered) relative to the previous activity
    // level, so switching levels is stable and switching back restores.
    const multipliers: Record<typeof activity, number> = {
      sedentary: 0.9,
      light: 0.95,
      moderate: 1,
      active: 1.1,
    }
    const targetCalories = Math.min(
      3500,
      Math.max(1200, Math.round((calories / multipliers[activity]) * multipliers[level])),
    )
    setActivity(level)
    setCalories(targetCalories)
    setInfo(
      t(`nosh.goals.activity.set.${level}`, {}, { defaultValue: `Activity set to ${level}.` }),
    )
    await persistGoal({ calories: targetCalories })
  }

  const startEdit = (key: MacroGoal['key']) => {
    setEditing(key)
    setEditValue(String(grams[key]))
    setInfo(t(`nosh.goals.macros.editing.${key}`, {}, { defaultValue: `Editing ${key} target.` }))
  }

  const commitEdit = async () => {
    if (editing == null) return
    const parsed = Number.parseInt(editValue, 10)
    if (!Number.isFinite(parsed) || parsed < 0) {
      setEditing(null)
      return
    }
    const nextGrams = { ...grams, [editing]: parsed }
    setGrams(nextGrams)
    const macroKey = editing
    setEditing(null)
    await persistGoal({ [macroKey]: parsed })
  }

  const cancelEdit = () => setEditing(null)

  const stepCalories = useMemo(() => Math.max(50, Math.round(calories * 0.025)), [calories])

  return (
    <>
      <NoshTopBar
        title={t('nosh.goals.heading', {}, { defaultValue: 'Your goals' })}
        eyebrow={t('nosh.goals.eyebrow', {}, { defaultValue: 'Personalized · Updated weekly' })}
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

      <section
        className={cm.cn(
          cm.sp('p', 8),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary-container'),
          cm.gradientTo('surface'),
          cm.cornerRadius('2xl'),
          cm.borderWidth(),
          cm.borderColor('primary', undefined, 20),
          cm.shadow('sm'),
        )}
      >
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('primary'),
          )}
        >
          {t('nosh.goals.calorie.label', {}, { defaultValue: 'Daily calorie target' })}
        </p>
        <div className={cm.cn(cm.flex({ align: 'baseline', gap: 'sm' }), cm.sp('mt', 2))}>
          <span
            className={cm.cn(
              cm.textSize('6xl'),
              cm.fontWeight('extrabold'),
              cm.textColor('on-surface'),
              cm.tabularNumbers,
            )}
          >
            {calories.toLocaleString()}
          </span>
          <span
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface-variant'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
          >
            {t('nosh.goals.kcal', {}, { defaultValue: 'kcal' })}
          </span>
        </div>
        <input
          type="range"
          min={1200}
          max={3500}
          step={50}
          value={calories}
          onChange={(e) => setCalories(Number(e.target.value))}
          onMouseUp={handleCalorieCommit}
          onTouchEnd={handleCalorieCommit}
          className={cm.cn(cm.w('full'), cm.sp('mt', 6), cm.accentColor('primary'))}
          aria-label={t('nosh.goals.calorie.label', {}, { defaultValue: 'Daily calorie target' })}
        />
        <div
          className={cm.cn(
            cm.flex({ justify: 'between' }),
            cm.textSize('xs'),
            cm.fontWeight('medium'),
            cm.textColor('on-surface-variant'),
          )}
        >
          <span>1,200</span>
          <span>3,500</span>
        </div>
        <div className={cm.cn(cm.flex({ gap: 'sm' }), cm.sp('mt', 4))}>
          <button
            type="button"
            onClick={() => {
              const next = Math.max(1200, calories - stepCalories)
              setCalories(next)
              persistGoal({ calories: next })
            }}
            disabled={saving}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.bgColor('surface'),
              cm.textColor('on-surface'),
              cm.borderWidth(),
              cm.borderColor('outline'),
              cm.when({ on: 'hover' }).bgColor('surface-variant'),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.verticalAlign('middle'))}
            >
              remove
            </span>
            <span className={cm.cn(cm.sp('ml', 1))}>
              {t('nosh.goals.lower', {}, { defaultValue: 'Lower' })}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              const next = Math.min(3500, calories + stepCalories)
              setCalories(next)
              persistGoal({ calories: next })
            }}
            disabled={saving}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.when({ on: 'hover' }).bgColor('primary-light'),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(cm.iconGlyphFont, cm.textSize('base'), cm.verticalAlign('middle'))}
            >
              add
            </span>
            <span className={cm.cn(cm.sp('ml', 1))}>
              {t('nosh.goals.raise', {}, { defaultValue: 'Raise' })}
            </span>
          </button>
        </div>
      </section>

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
          {t('nosh.goals.activity.title', {}, { defaultValue: 'Activity level' })}
        </h3>
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(2),
            cm.when({ from: 'md' }).gridColumns(4),
            cm.gap(3),
          )}
        >
          {(['sedentary', 'light', 'moderate', 'active'] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => handleActivity(level)}
              className={cm.cn(
                cm.sp('p', 4),
                cm.flex({ direction: 'col', align: 'center', gap: 'xs' }),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.borderWidth(2),
                cm.transition('colors'),
                activity === level
                  ? cm.cn(
                      cm.borderColor('primary'),
                      cm.bgColor('primary-container'),
                      cm.textColor('on-primary-container'),
                    )
                  : cm.cn(
                      cm.borderColor('outline'),
                      cm.bgColor('surface'),
                      cm.textColor('on-surface'),
                      cm.when({ on: 'hover' }).borderColor('primary', undefined, 50),
                    ),
              )}
            >
              <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))}>
                {level === 'sedentary'
                  ? 'chair'
                  : level === 'light'
                    ? 'directions_walk'
                    : level === 'moderate'
                      ? 'directions_run'
                      : 'fitness_center'}
              </span>
              {t(
                `nosh.goals.activity.${level}`,
                {},
                { defaultValue: level[0].toUpperCase() + level.slice(1) },
              )}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3
          className={cm.cn(cm.fontWeight('semibold'), cm.sp('mb', 4), cm.textColor('on-surface'))}
        >
          {t('nosh.goals.macros.title', {}, { defaultValue: 'Macronutrient targets' })}
        </h3>
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.gap(4),
          )}
        >
          {MACROS.map((m) => {
            const isEditing = editing === m.key
            return (
              <div
                key={m.key}
                className={cm.cn(
                  cm.sp('p', 5),
                  cm.flex({ align: 'center', justify: 'between' }),
                  cm.accentCard({ tone: 'custom' }),
                  cm.bgColor('surface'),
                  cm.cornerRadius('2xl'),
                  cm.shadow('sm'),
                  m.tone,
                )}
                style={{ ['--mol-accent' as string]: m.accent }}
              >
                <div>
                  <p className={cm.accentCardLabel({ tone: 'custom' })}>
                    {t(`nosh.goals.macros.${m.key}`, {}, { defaultValue: m.label })}
                  </p>
                  {isEditing ? (
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitEdit()
                        if (e.key === 'Escape') cancelEdit()
                      }}
                      className={cm.cn(
                        cm.textSize('3xl'),
                        cm.fontWeight('extrabold'),
                        cm.textColor('on-surface'),
                        cm.tabularNumbers,
                        cm.sp('mt', 1),
                        cm.bgColor('transparent'),
                        cm.borderWidth(2, 'bottom'),
                        cm.borderColor('primary'),
                        cm.outline('none'),
                        cm.w(32),
                      )}
                    />
                  ) : (
                    <p
                      className={cm.cn(
                        cm.textSize('3xl'),
                        cm.fontWeight('extrabold'),
                        cm.textColor('on-surface'),
                        cm.tabularNumbers,
                        cm.sp('mt', 1),
                      )}
                    >
                      {grams[m.key]}
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.fontWeight('medium'),
                          cm.textColor('on-surface-variant'),
                          cm.sp('ml', 1),
                        )}
                      >
                        g
                      </span>
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => (isEditing ? commitEdit() : startEdit(m.key))}
                  aria-label={t(
                    'nosh.goals.macros.edit',
                    { name: m.label },
                    { defaultValue: 'Edit {{name}}' },
                  )}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('full'),
                    cm.bgColor('surface-variant'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('primary-container'),
                    cm.when({ on: 'hover' }).textColor('on-primary-container'),
                    cm.transition('colors'),
                  )}
                >
                  <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
                    {isEditing ? 'check' : 'tune'}
                  </span>
                </button>
              </div>
            )
          })}
        </div>
      </section>
    </>
  )
}
