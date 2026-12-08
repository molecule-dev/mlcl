import { useCallback, useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ConfirmButton } from '@molecule/app-ui-react'

interface BudgetItem {
  id: string
  category: string
  label: string
  estimated_cents: number
  actual_cents: number | null
  vendor: string | null
}

interface BudgetResponse {
  items: BudgetItem[]
  estimated_total_cents: number
  actual_total_cents: number
  by_category: Array<{
    category: string
    estimated_cents: number
    actual_cents: number
    count: number
  }>
}

const CATEGORIES = [
  'venue',
  'catering',
  'photography',
  'attire',
  'flowers',
  'music',
  'decor',
  'stationery',
  'gifts',
  'other',
] as const

function formatMoney(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(cents / 100)
}

function parseDollars(input: string): number | null {
  const trimmed = input.trim().replace(/[$,]/g, '')
  if (trimmed === '') return null
  const dollars = Number(trimmed)
  if (Number.isNaN(dollars) || dollars < 0) return null
  return Math.round(dollars * 100)
}

const EMPTY_FORM = {
  label: '',
  category: 'other' as (typeof CATEGORIES)[number],
  estimated: '',
  actual: '',
  vendor: '',
}

export function Budget() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [data, setData] = useState<BudgetResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({ estimated: '', actual: '' })

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await http.get('/api/budget')
      setData(res.data as BudgetResponse)
    } catch (e) {
      setError((e as Error).message ?? 'Failed to load budget')
    } finally {
      setLoading(false)
    }
  }, [http])

  useEffect(() => {
    load()
  }, [load])

  async function addItem(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await http.post('/api/budget', {
        label: form.label.trim(),
        category: form.category,
        estimated_cents: parseDollars(form.estimated) ?? 0,
        actual_cents: parseDollars(form.actual),
        vendor: form.vendor.trim() || null,
      })
      void track({ name: 'budget_line.created', properties: { category: form.category } })
      setForm(EMPTY_FORM)
      setShowForm(false)
      await load()
    } catch (e) {
      setError((e as Error).message ?? 'Could not add the line item')
    } finally {
      setSaving(false)
    }
  }

  async function saveEdit(id: string) {
    setSaving(true)
    setError(null)
    try {
      await http.put(`/api/budget/${id}`, {
        estimated_cents: parseDollars(editForm.estimated) ?? 0,
        actual_cents: parseDollars(editForm.actual),
      })
      void track({ name: 'budget_line.updated', properties: { line_id: id } })
      setEditingId(null)
      await load()
    } catch (e) {
      setError((e as Error).message ?? 'Could not save the line item')
    } finally {
      setSaving(false)
    }
  }

  async function removeItem(id: string) {
    try {
      await http.delete(`/api/budget/${id}`)
      void track({ name: 'budget_line.deleted', properties: { line_id: id } })
      await load()
    } catch (e) {
      setError((e as Error).message ?? 'Could not remove the line item')
    }
  }

  const inputCls = cm.cn(
    cm.w('full'),
    cm.cornerRadius('xl'),
    cm.borderWidth(),
    cm.borderColor('outline-variant', undefined, 60),
    cm.bgColor('input-background'),
    cm.sp('px', 3),
    cm.sp('py', 2),
    cm.when({ on: 'focus' }).outline('none'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringColor('primary', 40),
  )

  const estimatedTotal = data?.estimated_total_cents ?? 0
  const actualTotal = data?.actual_total_cents ?? 0
  const overBudget = actualTotal > estimatedTotal

  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.sp('px', 8),
        cm.maxW('6xl'),
        cm.w('full'),
        cm.sp('mx', 'auto'),
      )}
      data-mol-id="page-budget"
    >
      <header
        className={cm.cn(
          cm.flex({ align: 'end', justify: 'between' }),
          cm.flexWrap('wrap'),
          cm.gap(4),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
            )}
            style={{ color: 'var(--color-accent)' }}
          >
            {t('budget.eyebrow', {}, { defaultValue: 'Money' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {t('budget.title', {}, { defaultValue: 'Budget' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.sp('mt', 2),
              cm.textColor('on-surface-variant'),
              cm.maxW('xl'),
            )}
          >
            {t(
              'budget.subtitle',
              {},
              { defaultValue: 'Estimate every line, log what you actually pay, watch the total.' },
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          data-mol-id="budget-toggle-form"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2.5),
            cm.cornerRadius('xl'),
            cm.fontWeight('bold'),
            cm.textColor('white'),
            cm.shadow('md'),
            cm.shadowColor('primary', 30),
          )}
          style={{ background: 'var(--color-primary)' }}
        >
          {showForm
            ? t('budget.hideForm', {}, { defaultValue: 'Close' })
            : t('budget.addItem', {}, { defaultValue: 'Add line item' })}
        </button>
      </header>

      {error ? (
        <p
          className={cm.cn(
            cm.sp('p', 3),
            cm.sp('mt', 4),
            cm.cornerRadius('xl'),
            cm.bgColor('error-light'),
            cm.textColor('error'),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
          )}
          data-mol-id="budget-error"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      {/* Totals banner */}
      <section
        className={cm.cn(
          cm.sp('p', 6),
          cm.sp('mt', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.shadow('sm'),
        )}
        data-mol-id="budget-totals"
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', wrap: 'wrap' }),
            cm.gap(4),
          )}
        >
          <div>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              style={{ color: overBudget ? 'var(--color-error)' : 'var(--color-success)' }}
            >
              {overBudget
                ? t('budget.spentOver', {}, { defaultValue: 'Spent — over estimate' })
                : t('budget.spentWithin', {}, { defaultValue: 'Spent — within estimate' })}
            </p>
            <p
              className={cm.cn(
                cm.textSize('3xl'),
                cm.fontWeight('extrabold'),
                cm.tabularNumbers,
                cm.letterSpacing('tight'),
                cm.sp('mt', 1),
              )}
            >
              {formatMoney(actualTotal)}{' '}
              <span
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                / {formatMoney(estimatedTotal)}
              </span>
            </p>
          </div>
          <p
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 1.5),
              cm.cornerRadius('full'),
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wide'),
            )}
            style={{
              background: overBudget ? 'var(--color-budget-over-bg)' : 'var(--color-budget-ok-bg)',
              color: overBudget ? 'var(--color-budget-over)' : 'var(--color-budget-ok)',
            }}
            data-mol-id="budget-delta-chip"
          >
            {overBudget
              ? t(
                  'budget.overBy',
                  { amount: formatMoney(actualTotal - estimatedTotal) },
                  { defaultValue: '{{amount}} over' },
                )
              : t(
                  'budget.underBy',
                  { amount: formatMoney(estimatedTotal - actualTotal) },
                  { defaultValue: '{{amount}} to spend' },
                )}
          </p>
        </div>
        <div
          className={cm.cn(
            cm.sp('mt', 4),
            cm.h(2.5),
            cm.w('full'),
            cm.cornerRadius('full'),
            cm.overflow('hidden'),
          )}
          style={{ background: 'var(--color-toggle-off)' }}
          role="progressbar"
          aria-label={t('budget.progressAria', {}, { defaultValue: 'Budget spent' })}
          aria-valuenow={
            estimatedTotal > 0 ? Math.min(100, Math.round((actualTotal / estimatedTotal) * 100)) : 0
          }
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={cm.cn(cm.h('full'), cm.cornerRadius('full'))}
            style={{
              width: `${
                estimatedTotal > 0
                  ? Math.min(100, Math.round((actualTotal / estimatedTotal) * 100))
                  : 0
              }%`,
              background: overBudget ? 'var(--color-error)' : 'var(--color-success)',
            }}
          />
        </div>
      </section>

      {showForm ? (
        <form
          onSubmit={addItem}
          data-mol-id="budget-add-form"
          className={cm.cn(
            cm.sp('p', 6),
            cm.sp('mt', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.shadow('sm'),
            cm.display('grid'),
            cm.gap(4),
            cm.when({ from: 'sm' }).gridColumns(2),
            cm.when({ from: 'lg' }).gridColumns(5),
          )}
        >
          <label className={cm.cn(cm.stack(1))}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('budget.form.label', {}, { defaultValue: 'Line item' })}
            </span>
            <input
              type="text"
              required
              maxLength={200}
              value={form.label}
              onChange={(e) => setForm({ ...form, label: e.target.value })}
              data-mol-id="budget-form-label"
              className={inputCls}
            />
          </label>
          <label className={cm.cn(cm.stack(1))}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('budget.form.category', {}, { defaultValue: 'Category' })}
            </span>
            <select
              value={form.category}
              onChange={(e) =>
                setForm({ ...form, category: e.target.value as (typeof CATEGORIES)[number] })
              }
              data-mol-id="budget-form-category"
              className={inputCls}
            >
              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {t(`budget.category.${category}`, {}, { defaultValue: category })}
                </option>
              ))}
            </select>
          </label>
          <label className={cm.cn(cm.stack(1))}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('budget.form.estimated', {}, { defaultValue: 'Estimated ($)' })}
            </span>
            <input
              type="text"
              inputMode="decimal"
              placeholder="0"
              value={form.estimated}
              onChange={(e) => setForm({ ...form, estimated: e.target.value })}
              data-mol-id="budget-form-estimated"
              className={inputCls}
            />
          </label>
          <label className={cm.cn(cm.stack(1))}>
            <span
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('budget.form.actual', {}, { defaultValue: 'Actual ($)' })}
            </span>
            <input
              type="text"
              inputMode="decimal"
              placeholder="—"
              value={form.actual}
              onChange={(e) => setForm({ ...form, actual: e.target.value })}
              data-mol-id="budget-form-actual"
              className={inputCls}
            />
          </label>
          <div className={cm.cn(cm.flex({ align: 'end' }))}>
            <button
              type="submit"
              disabled={saving || !form.label.trim()}
              data-mol-id="budget-form-submit"
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 5),
                cm.sp('py', 2.5),
                cm.cornerRadius('xl'),
                cm.fontWeight('bold'),
                cm.textColor('white'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
              style={{ background: 'var(--color-primary)' }}
            >
              {saving
                ? t('budget.form.saving', {}, { defaultValue: 'Saving…' })
                : t('budget.form.submit', {}, { defaultValue: 'Add' })}
            </button>
          </div>
        </form>
      ) : null}

      {/* Category rollup */}
      {data && data.by_category.length > 0 ? (
        <section className={cm.cn(cm.sp('mt', 8))} data-mol-id="budget-categories">
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 3))}>
            {t('budget.byCategory', {}, { defaultValue: 'By category' })}
          </h2>
          <div
            className={cm.cn(
              cm.display('grid'),
              cm.gap(4),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {data.by_category.map((cat) => {
              const catOver = cat.actual_cents > cat.estimated_cents
              return (
                <div
                  key={cat.category}
                  data-mol-id={`budget-category-${cat.category}`}
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                  )}
                >
                  <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }))}>
                    <p
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('black'),
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('wide'),
                      )}
                    >
                      {t(`budget.category.${cat.category}`, {}, { defaultValue: cat.category })}
                    </p>
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                      )}
                    >
                      {t(
                        'budget.lines',
                        { count: cat.count },
                        { defaultValue: cat.count === 1 ? '1 line' : '{{count}} lines' },
                      )}
                    </span>
                  </div>
                  <p
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                      cm.sp('mt', 2),
                    )}
                  >
                    {formatMoney(cat.actual_cents)}
                    <span
                      className={cm.cn(
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {' '}
                      / {formatMoney(cat.estimated_cents)}
                    </span>
                  </p>
                  <div
                    className={cm.cn(
                      cm.sp('mt', 2),
                      cm.h(1.5),
                      cm.w('full'),
                      cm.cornerRadius('full'),
                      cm.overflow('hidden'),
                    )}
                    style={{ background: 'var(--color-toggle-off)' }}
                  >
                    <div
                      className={cm.cn(cm.h('full'), cm.cornerRadius('full'))}
                      style={{
                        width: `${
                          cat.estimated_cents > 0
                            ? Math.min(
                                100,
                                Math.round((cat.actual_cents / cat.estimated_cents) * 100),
                              )
                            : 0
                        }%`,
                        background: catOver ? 'var(--color-error)' : 'var(--color-tertiary)',
                      }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      ) : null}

      {/* Upcoming installments — remaining balances, largest first */}
      {data && data.items.some((item) => item.estimated_cents - (item.actual_cents ?? 0) > 0) ? (
        <section className={cm.cn(cm.sp('mt', 8))} data-mol-id="budget-installments">
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mb', 1))}>
            {t('budget.installmentsTitle', {}, { defaultValue: 'Upcoming installments' })}
          </h2>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mb', 3))}
          >
            {t(
              'budget.installmentsHelp',
              {},
              {
                defaultValue:
                  'Balances still owed on estimated lines — deposits, retainers, and final payments to schedule.',
              },
            )}
          </p>
          <ul
            className={cm.cn(
              cm.display('grid'),
              cm.gap(3),
              cm.when({ from: 'sm' }).gridColumns(2),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            {data.items
              .map((item) => ({ item, remaining: item.estimated_cents - (item.actual_cents ?? 0) }))
              .filter(({ remaining }) => remaining > 0)
              .sort((a, b) => b.remaining - a.remaining)
              .slice(0, 6)
              .map(({ item, remaining }) => (
                <li
                  key={item.id}
                  data-mol-id={`budget-installment-${item.id}`}
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant', undefined, 40),
                    cm.shadow('sm'),
                  )}
                >
                  <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'))}>{item.label}</p>
                  <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {t(`budget.category.${item.category}`, {}, { defaultValue: item.category })}
                  </p>
                  <p
                    className={cm.cn(
                      cm.sp('mt', 2),
                      cm.textSize('lg'),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                    )}
                    data-mol-id={`budget-installment-amount-${item.id}`}
                  >
                    {formatMoney(remaining)}
                  </p>
                  <p
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                      cm.sp('mt', 1),
                    )}
                  >
                    {t(
                      'budget.installmentsBalance',
                      { paid: formatMoney(item.actual_cents ?? 0) },
                      { defaultValue: '{{paid}} paid so far' },
                    )}
                  </p>
                </li>
              ))}
          </ul>
        </section>
      ) : null}

      {/* Line items table */}
      <div
        className={cm.cn(
          cm.sp('mt', 8),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.shadow('sm'),
          cm.overflow('auto', 'x'),
        )}
        data-mol-id="budget-table"
      >
        {loading ? (
          <p
            className={cm.cn(cm.sp('p', 6), cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          >
            {t('common.loading', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : !data || data.items.length === 0 ? (
          <p
            className={cm.cn(cm.sp('p', 6), cm.textSize('sm'), cm.textColor('on-surface-variant'))}
          >
            {t(
              'budget.empty',
              {},
              { defaultValue: 'No line items yet — add venue, catering, and florals to begin.' },
            )}
          </p>
        ) : (
          <table className={cm.cn(cm.w('full'), cm.textAlign('left'), cm.textSize('sm'))}>
            <thead>
              <tr
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('black'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                  cm.borderWidth(undefined, 'bottom'),
                  cm.borderColor('outline-variant', undefined, 40),
                )}
              >
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                  {t('budget.col.label', {}, { defaultValue: 'Item' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                  {t('budget.col.category', {}, { defaultValue: 'Category' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                  {t('budget.col.estimated', {}, { defaultValue: 'Estimated' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                  {t('budget.col.actual', {}, { defaultValue: 'Actual' })}
                </th>
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                  {t('budget.col.vendor', {}, { defaultValue: 'Vendor' })}
                </th>
                {/* `relative` pins the sr-only span's containing block to this
                    th — an abs-positioned sr-only child of a static ancestor
                    escapes every overflow clip up to the viewport and widens
                    the document's horizontal scroll area on mobile. */}
                <th className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.position('relative'))}>
                  <span className={cm.srOnly}>
                    {t('common.actions', {}, { defaultValue: 'Actions' })}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => {
                const editing = editingId === item.id
                return (
                  <tr
                    key={item.id}
                    data-mol-id={`budget-row-${item.id}`}
                    className={cm.cn(
                      cm.borderWidth(undefined, 'bottom'),
                      cm.borderColor('outline-variant', undefined, 20),
                      cm.when({ last: true }).borderWidth(0),
                    )}
                  >
                    <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.fontWeight('bold'))}>
                      {item.label}
                    </td>
                    <td
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textColor('on-surface-variant'),
                      )}
                    >
                      {t(`budget.category.${item.category}`, {}, { defaultValue: item.category })}
                    </td>
                    {editing ? (
                      <>
                        <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={editForm.estimated}
                            onChange={(e) =>
                              setEditForm({ ...editForm, estimated: e.target.value })
                            }
                            aria-label={t(
                              'budget.editEstimatedAria',
                              { label: item.label },
                              { defaultValue: 'Estimated dollars for {{label}}' },
                            )}
                            data-mol-id={`budget-edit-estimated-${item.id}`}
                            className={cm.cn(inputCls, cm.maxW({ rem: 7 }))}
                          />
                        </td>
                        <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={editForm.actual}
                            onChange={(e) => setEditForm({ ...editForm, actual: e.target.value })}
                            aria-label={t(
                              'budget.editActualAria',
                              { label: item.label },
                              { defaultValue: 'Actual dollars for {{label}}' },
                            )}
                            data-mol-id={`budget-edit-actual-${item.id}`}
                            className={cm.cn(inputCls, cm.maxW({ rem: 7 }))}
                          />
                        </td>
                        <td
                          className={cm.cn(
                            cm.sp('px', 4),
                            cm.sp('py', 3),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {item.vendor ?? '—'}
                        </td>
                        <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                          <div className={cm.flex({ align: 'center', gap: 'xs' })}>
                            <button
                              type="button"
                              onClick={() => saveEdit(item.id)}
                              disabled={saving}
                              data-mol-id={`budget-save-${item.id}`}
                              className={cm.cn(
                                cm.sp('px', 3),
                                cm.sp('py', 1.5),
                                cm.cornerRadius('lg'),
                                cm.textSize('xs'),
                                cm.fontWeight('bold'),
                                cm.textColor('white'),
                                cm.when({ on: 'disabled' }).opacity(50),
                              )}
                              style={{ background: 'var(--color-success)' }}
                            >
                              {t('common.save', {}, { defaultValue: 'Save' })}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              data-mol-id={`budget-cancel-${item.id}`}
                              className={cm.cn(
                                cm.sp('px', 3),
                                cm.sp('py', 1.5),
                                cm.cornerRadius('lg'),
                                cm.textSize('xs'),
                                cm.fontWeight('bold'),
                                cm.borderWidth(),
                                cm.borderColor('outline-variant', undefined, 60),
                              )}
                            >
                              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
                            </button>
                          </div>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.tabularNumbers)}>
                          {formatMoney(item.estimated_cents)}
                        </td>
                        <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3), cm.tabularNumbers)}>
                          {item.actual_cents == null ? (
                            <span className={cm.cn(cm.textColor('on-surface-variant'))}>—</span>
                          ) : item.actual_cents > item.estimated_cents ? (
                            <span
                              className={cm.cn(cm.fontWeight('bold'))}
                              style={{ color: 'var(--color-error)' }}
                            >
                              {formatMoney(item.actual_cents)}
                            </span>
                          ) : (
                            formatMoney(item.actual_cents)
                          )}
                        </td>
                        <td
                          className={cm.cn(
                            cm.sp('px', 4),
                            cm.sp('py', 3),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {item.vendor ?? '—'}
                        </td>
                        <td className={cm.cn(cm.sp('px', 4), cm.sp('py', 3))}>
                          <div className={cm.flex({ align: 'center', gap: 'xs' })}>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(item.id)
                                setEditForm({
                                  estimated: String(item.estimated_cents / 100),
                                  actual:
                                    item.actual_cents == null
                                      ? ''
                                      : String(item.actual_cents / 100),
                                })
                              }}
                              aria-label={t(
                                'budget.editAria',
                                { label: item.label },
                                { defaultValue: 'Edit {{label}}' },
                              )}
                              data-mol-id={`budget-edit-${item.id}`}
                              className={cm.cn(
                                cm.display('flex'),
                                cm.h(9),
                                cm.w(9),
                                cm.alignItems('center'),
                                cm.justifyContent('center'),
                                cm.cornerRadius('full'),
                                cm.textColor('on-surface-variant'),
                                cm.when({ on: 'hover' }).textColor('on-surface'),
                                cm.when({ on: 'hover' }).bgColor('surface-variant'),
                                cm.when({ on: 'focus-visible' }).outline(),
                                cm.when({ on: 'focus-visible' }).outline(2),
                                cm.when({ on: 'focus-visible' }).outlineColor('primary'),
                              )}
                            >
                              <span
                                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                                aria-hidden="true"
                              >
                                edit
                              </span>
                            </button>
                            <ConfirmButton
                              label={
                                <span
                                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                                  aria-hidden="true"
                                >
                                  delete
                                </span>
                              }
                              confirmLabel={t(
                                'budget.deleteConfirm',
                                { label: item.label },
                                { defaultValue: `Remove “${item.label}” from the budget?` },
                              )}
                              aria-label={t(
                                'budget.removeAria',
                                { label: item.label },
                                { defaultValue: 'Remove {{label}}' },
                              )}
                              onConfirm={() => removeItem(item.id)}
                              data-mol-id={`budget-remove-${item.id}`}
                              disarmSeconds={5}
                              size="sm"
                              color="error"
                              variant="ghost"
                            />
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

export default Budget
