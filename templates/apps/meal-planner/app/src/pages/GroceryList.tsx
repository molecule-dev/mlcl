import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useOptimisticValue, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { SimmerTopBar } from '../components/SimmerTopBar.js'
import { WeekNavigator } from '../components/WeekNavigator.js'
import { formatQuantityWithUnit, GROCERY_CATEGORY_LABELS, weekStartOf } from '../lib/plan.js'

interface GroceryRow {
  id: string
  name: string
  quantity: number | string
  unit: string
  category: string
  source: string
  checked: boolean
  in_pantry: boolean
  pantry_quantity: number | null
  pantry_unit: string | null
}

/** localStorage key shared with Settings' "Smart Pantry & Grocery Automation". */
const PANTRY_BADGES_KEY = 'simmer.settings.pantryBadges'

function pantryBadgesEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(PANTRY_BADGES_KEY)
    return raw === null ? true : raw === 'on'
  } catch (_error) {
    // Private mode / storage unavailable: badges default to on.
    return true
  }
}

export function GroceryList() {
  const [searchParams, setSearchParams] = useSearchParams()
  const weekStart = searchParams.get('week') ?? weekStartOf()
  const [manualName, setManualName] = useState('')
  return (
    <GroceryWeek
      key={weekStart}
      weekStart={weekStart}
      manualName={manualName}
      setManualName={setManualName}
      onChangeWeek={(week) =>
        setSearchParams(week === weekStartOf() ? {} : { week }, { replace: true })
      }
    />
  )
}

/** A week's pending saves retain that week's identity after navigating away. */
function GroceryWeek({
  weekStart,
  manualName,
  setManualName,
  onChangeWeek,
}: {
  weekStart: string
  manualName: string
  setManualName: (name: string) => void
  onChangeWeek: (week: string) => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [items, setItems] = useState<GroceryRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [regenerating, setRegenerating] = useState(false)
  // Settings → Smart Pantry & Grocery Automation: when off, the "you already
  // have this" badges stay hidden (the server still merges the quantities).
  const [showPantryBadges, setShowPantryBadges] = useState<boolean>(() => pantryBadgesEnabled())

  // Re-read the setting when the tab regains focus — Settings may have
  // flipped it in another view of the same app.
  useEffect(() => {
    const sync = (): void => setShowPantryBadges(pantryBadgesEnabled())
    window.addEventListener('focus', sync)
    return () => window.removeEventListener('focus', sync)
  }, [])

  const loadList = useCallback(
    (week: string, clearError = true) => {
      let cancelled = false
      if (clearError) setError(null)
      http
        .get<GroceryRow[]>(`/api/grocery-list?week_start=${week}`)
        .then((res) => {
          if (cancelled) return
          setItems(Array.isArray(res.data) ? (res.data as GroceryRow[]) : [])
        })
        .catch((e: unknown) => {
          if (cancelled) return
          setError(
            e instanceof Error
              ? e.message
              : t('simmer.groceries.fetchError', {}, { defaultValue: 'Could not load the list.' }),
          )
          setItems([])
        })
      return () => {
        cancelled = true
      }
    },
    [http, t],
  )

  useEffect(() => loadList(weekStart), [loadList, weekStart])

  const grouped = useMemo(() => {
    const map = new Map<string, GroceryRow[]>()
    for (const item of items ?? []) {
      const list = map.get(item.category) ?? []
      list.push(item)
      map.set(item.category, list)
    }
    // Known aisles in canonical order, then unknown categories by name.
    const orderedKeys = [
      ...GROCERY_CATEGORY_LABELS.filter((c) => map.has(c.id)).map((c) => c.id),
      ...[...map.keys()].filter((k) => !GROCERY_CATEGORY_LABELS.some((c) => c.id === k)).sort(),
    ]
    return orderedKeys.map((key) => ({
      key,
      label: GROCERY_CATEGORY_LABELS.find((c) => c.id === key)?.label ?? key,
      icon: GROCERY_CATEGORY_LABELS.find((c) => c.id === key)?.icon ?? 'shopping_basket',
      items: map.get(key) ?? [],
    }))
  }, [items])

  // A tick shows at once and the ticks are saved in order, so a quick tick-untick never leaves
  // an item showing a state the server does not hold.
  const serverChecks = useMemo<Record<string, boolean>>(
    () => Object.fromEntries((items ?? []).map((i) => [i.id, i.checked])),
    [items],
  )
  const checks = useOptimisticValue<Record<string, boolean>>({
    value: serverChecks,
    commit: async (next, previous, confirm) => {
      confirm((current) => current)
      for (const [id, checked] of Object.entries(next)) {
        if (previous[id] === checked) continue
        await http.put(`/api/grocery-list/${id}`, { checked })
        confirm((current) => ({ ...current, [id]: checked }))
        void track({
          name: 'grocery-list.item-checked',
          properties: { item_id: id, checked, week_start: weekStart },
        })
      }
    },
    onError: (e) => {
      setError(
        e instanceof Error
          ? e.message
          : t('simmer.groceries.toggleError', {}, { defaultValue: 'Could not update the item.' }),
      )
      loadList(weekStart, false)
    },
  })
  const isChecked = (item: GroceryRow): boolean => checks.value[item.id] ?? item.checked

  const checkedCount = (items ?? []).filter(isChecked).length
  const totalCount = (items ?? []).length

  const toggleItem = (item: GroceryRow): void => {
    checks.update((current) => ({ ...current, [item.id]: !(current[item.id] ?? item.checked) }))
  }

  const removeItem = async (item: GroceryRow): Promise<void> => {
    setItems((prev) => prev?.filter((i) => i.id !== item.id) ?? prev)
    try {
      await http.delete(`/api/grocery-list/${item.id}`)
    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : t('simmer.groceries.removeError', {}, { defaultValue: 'Could not remove the item.' }),
      )
      loadList(weekStart, false)
    }
  }

  const addManual = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    const name = manualName.trim()
    if (!name || adding) return
    setAdding(true)
    try {
      await http.post('/api/grocery-list', {
        week_start: weekStart,
        name,
        quantity: 1,
        unit: '',
        category: 'other',
      })
      setManualName('')
      void track({ name: 'grocery-list.item-added', properties: { name, week_start: weekStart } })
      loadList(weekStart)
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : t('simmer.groceries.addError', {}, { defaultValue: 'Could not add the item.' }),
      )
    } finally {
      setAdding(false)
    }
  }

  const regenerate = async (): Promise<void> => {
    setRegenerating(true)
    setError(null)
    try {
      await http.post('/api/grocery-list/regenerate', { week_start: weekStart })
      void track({
        name: 'grocery-list.generated',
        properties: { week_start: weekStart, source: 'groceries' },
      })
      loadList(weekStart)
    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : t(
              'simmer.groceries.regenerateError',
              {},
              { defaultValue: 'Could not regenerate the list.' },
            ),
      )
    } finally {
      setRegenerating(false)
    }
  }

  const clearChecked = async (): Promise<void> => {
    if (checks.pending) return
    setItems((prev) => prev?.filter((i) => !isChecked(i)) ?? prev)
    try {
      await http.delete('/api/grocery-list/checked')
    } catch (e: unknown) {
      setError(
        e instanceof Error
          ? e.message
          : t(
              'simmer.groceries.clearError',
              {},
              { defaultValue: 'Could not clear checked items.' },
            ),
      )
      loadList(weekStart, false)
    }
  }

  return (
    <>
      <SimmerTopBar
        title={t('simmer.groceries.heading', {}, { defaultValue: 'Grocery list' })}
        eyebrow={t(
          'simmer.groceries.eyebrow',
          { checked: checkedCount, total: totalCount },
          { defaultValue: '{{checked}} of {{total}} items bagged' },
        )}
      />

      <WeekNavigator weekStart={weekStart} onChange={onChangeWeek}>
        <button
          type="button"
          data-mol-id="groceries-regenerate"
          disabled={regenerating}
          onClick={() => void regenerate()}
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
            refresh
          </span>
          {regenerating
            ? t('simmer.groceries.regenerating', {}, { defaultValue: 'Rebuilding…' })
            : t('simmer.groceries.regenerate', {}, { defaultValue: 'Rebuild from plan' })}
        </button>
        {checkedCount > 0 ? (
          <button
            type="button"
            data-mol-id="groceries-clear-checked"
            onClick={() => void clearChecked()}
            // The server clears what it has saved as checked, so wait for the ticks to land.
            disabled={checks.pending}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).borderColor('error'),
              cm.when({ on: 'hover' }).textColor('error'),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(60),
            )}
          >
            {t('simmer.groceries.clearChecked', {}, { defaultValue: 'Clear checked' })}
          </button>
        ) : null}
      </WeekNavigator>

      {/* Progress bar */}
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.flex({ direction: 'col', gap: 'xs' }),
          cm.bgColor('surface'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
          cm.borderWidth(),
          cm.borderColor('outline', undefined, 20),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('simmer.groceries.progress', {}, { defaultValue: 'Shopping progress' })}
          </span>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.tabularNumbers,
            )}
          >
            {checkedCount} / {totalCount}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.h(2),
            cm.cornerRadius('full'),
            cm.bgColor('surface-variant'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.h('full'),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
              cm.transition('all'),
            )}
            style={{ width: totalCount === 0 ? '0%' : `${(checkedCount / totalCount) * 100}%` }}
          />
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

      {/* Manual add */}
      <form onSubmit={addManual} className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
        <input
          type="text"
          data-mol-id="groceries-add-name"
          value={manualName}
          onChange={(e) => setManualName(e.target.value)}
          placeholder={t(
            'simmer.groceries.addPlaceholder',
            {},
            { defaultValue: 'Add something else… (e.g. dish soap)' },
          )}
          className={cm.cn(
            cm.flexFactor(1),
            cm.h(12),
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
        <button
          type="submit"
          data-mol-id="groceries-add-submit"
          disabled={adding || manualName.trim().length === 0}
          aria-label={t('simmer.groceries.addCta', {}, { defaultValue: 'Add item' })}
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(12),
            cm.h(12),
            cm.flexFactor('none'),
            cm.cornerRadius('xl'),
            cm.bgColor('accent'),
            cm.textColor('on-accent'),
            cm.when({ on: 'hover' }).bgColor('accent', 90),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
        >
          <span aria-hidden="true" className={cm.cn('material-symbols-outlined')}>
            add
          </span>
        </button>
      </form>

      {items === null ? (
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {t('simmer.groceries.loading', {}, { defaultValue: 'Loading the list…' })}
        </p>
      ) : totalCount === 0 ? (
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
            shopping_cart
          </span>
          <h2 className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}>
            {t('simmer.groceries.empty.title', {}, { defaultValue: 'Nothing to shop for yet' })}
          </h2>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.maxW('sm'))}
          >
            {t(
              'simmer.groceries.empty.body',
              {},
              { defaultValue: 'Plan a few meals for this week, then rebuild the list.' },
            )}
          </p>
        </div>
      ) : (
        <div
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'md' }).gridColumns(2),
            cm.gap(4),
            cm.alignItems('start'),
          )}
        >
          {grouped.map((group) => (
            <section
              key={group.key}
              data-mol-id={`grocery-group-${group.key}`}
              className={cm.cn(
                cm.sp('p', 5),
                cm.flex({ direction: 'col', gap: 'xs' }),
                cm.bgColor('surface'),
                cm.cornerRadius('2xl'),
                cm.shadow('sm'),
              )}
            >
              <h2
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.textSize('sm'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wide'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                  {group.icon}
                </span>
                {t(`simmer.categories.${group.key}`, {}, { defaultValue: group.label })}
                <span
                  className={cm.cn(cm.sp('ml', 'auto'), cm.textColor('on-surface-variant', 70))}
                >
                  {group.items.length}
                </span>
              </h2>
              <ul
                className={cm.cn(
                  cm.flex({ direction: 'col' }),
                  cm.listStyle('none'),
                  cm.divider('y'),
                  cm.dividerColor('outline', 20),
                )}
              >
                {group.items.map((item) => (
                  <li
                    key={item.id}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                      cm.sp('py', 2),
                      'group',
                    )}
                  >
                    <label
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.cursor('pointer'),
                        cm.minW(0),
                      )}
                    >
                      <input
                        type="checkbox"
                        data-mol-id={`grocery-check-${item.id}`}
                        checked={isChecked(item)}
                        onChange={() => toggleItem(item)}
                        className={cm.cn(
                          cm.w(5),
                          cm.h(5),
                          cm.cornerRadius('sm'),
                          cm.borderColor('outline'),
                          cm.textColor('primary'),
                          cm.when({ on: 'focus' }).ringColor('primary', 30),
                        )}
                      />
                      <span className={cm.cn(cm.flex({ direction: 'col' }), cm.minW(0))}>
                        <span
                          className={cm.cn(
                            cm.textSize('sm'),
                            isChecked(item)
                              ? cm.cn(
                                  cm.textDecoration('line-through'),
                                  cm.textColor('on-surface-variant'),
                                )
                              : cm.textColor('on-surface'),
                          )}
                        >
                          {item.name}
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.textColor('on-surface-variant'),
                            cm.tabularNumbers,
                          )}
                        >
                          {formatQuantityWithUnit(item.quantity, item.unit)}
                          {item.source === 'manual' ? ' · ' : ''}
                          {item.source === 'manual'
                            ? t('simmer.groceries.manualTag', {}, { defaultValue: 'added by you' })
                            : ''}
                        </span>
                        {showPantryBadges && item.in_pantry ? (
                          <span
                            className={cm.cn(
                              cm.sp('mt', 1),
                              cm.sp('px', 2),
                              cm.textSize('xs'),
                              cm.fontWeight('semibold'),
                              cm.w('fit'),
                              cm.cornerRadius('full'),
                              cm.bgColor('have-it-light'),
                              cm.textColor('have-it'),
                            )}
                          >
                            {t(
                              'simmer.groceries.inPantry',
                              {},
                              { defaultValue: 'You already have this' },
                            )}
                          </span>
                        ) : null}
                      </span>
                    </label>
                    <button
                      type="button"
                      data-mol-id={`grocery-remove-${item.id}`}
                      aria-label={t(
                        'simmer.groceries.removeItem',
                        {},
                        { defaultValue: 'Remove item' },
                      )}
                      onClick={() => void removeItem(item)}
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.w(8),
                        cm.h(8),
                        cm.flexFactor('none'),
                        cm.cornerRadius('full'),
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
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      >
                        close
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
