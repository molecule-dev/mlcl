/**
 * Editorial envelope row — category name + spent/assigned + progress bar.
 * Funded portion in primary (assigned), spent portion overlay, overspent
 * tinted error. Used inside grouped budget lists and dashboard digest.
 *
 * Translated from personal-finance's AccountRecentTransactions / ActivityRow
 * editorial-list treatment, retuned for envelope-budget semantics.
 */

import { useState } from 'react'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatMoney, getCurrency } from '../lib/format.js'

export interface CategoryProgress {
  category_id: string
  category_name: string
  group: string
  assigned_cents: number
  spent_cents: number
}

interface CategoryProgressRowProps {
  row: CategoryProgress
  showGroup?: boolean
  /** When provided, an "Assign" affordance appears that calls back with the
   *  user-typed dollars value when committed. Saving state and errors are
   *  surfaced on the row. */
  onAssign?: (categoryId: string, dollars: number) => Promise<void>
}

function fmt(cents: number): string {
  return formatMoney(cents, getCurrency())
}

export function CategoryProgressRow({
  row,
  showGroup = false,
  onAssign,
}: CategoryProgressRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState((row.assigned_cents / 100).toFixed(2))
  const [saving, setSaving] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const remaining = row.assigned_cents - row.spent_cents
  const over = remaining < 0
  const fully = !over && remaining === 0 && row.assigned_cents > 0
  const percent =
    row.assigned_cents === 0
      ? 0
      : Math.min(100, Math.round((row.spent_cents / row.assigned_cents) * 100))
  const overflowPct =
    over && row.assigned_cents > 0
      ? Math.min(
          100,
          Math.round(((row.spent_cents - row.assigned_cents) / row.assigned_cents) * 100),
        )
      : 0

  function startEdit() {
    if (!onAssign) return
    setDraft((row.assigned_cents / 100).toFixed(2))
    setErr(null)
    setEditing(true)
  }

  async function commit() {
    if (!onAssign) return
    const dollars = Number(draft)
    if (!Number.isFinite(dollars) || dollars < 0) {
      setErr(
        t(
          'categoryProgressRow.assign.invalid',
          {},
          { defaultValue: 'Enter a non-negative amount.' },
        ),
      )
      return
    }
    setSaving(true)
    setErr(null)
    try {
      await onAssign(row.category_id, dollars)
      setEditing(false)
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e)
      setErr(msg || t('categoryProgressRow.assign.error', {}, { defaultValue: 'Could not save.' }))
    } finally {
      setSaving(false)
    }
  }

  return (
    <li
      className={cm.cn(cm.sp('px', 5), cm.sp('py', 4), 'group')}
      data-mol-id={`category-row-${row.category_id}`}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          cm.sp('mb', 2),
        )}
      >
        <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
          <p
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.textTruncate,
              cm.textColor('on-surface'),
            )}
          >
            {row.category_name}
          </p>
          {showGroup ? (
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.sp('mt', 0),
                cm.textColor('on-surface-variant'),
              )}
            >
              {row.group}
            </p>
          ) : null}
        </div>
        <div className={cm.cn(cm.textAlign('right'), cm.flex({ align: 'center', gap: 'sm' }))}>
          {editing ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void commit()
              }}
              className={cm.flex({ align: 'center', gap: 'xs' })}
            >
              <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                $
              </span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setEditing(false)
                }}
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.sp('py', 1),
                  cm.textSize('sm'),
                  cm.tabularNumbers,
                  cm.w(24),
                  cm.textAlign('right'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('md'),
                )}
                data-testid={`assign-input-${row.category_id}`}
                aria-label={t(
                  'categoryProgressRow.assign.aria',
                  { name: row.category_name },
                  { defaultValue: 'Assigned to {{name}}' },
                )}
              />
              <button
                type="submit"
                disabled={saving || !onAssign}
                className={cm.cn(
                  cm.sp('px', 2),
                  cm.sp('py', 1),
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('md'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
                data-testid={`assign-save-${row.category_id}`}
              >
                {saving
                  ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                  : t('common.save', {}, { defaultValue: 'Save' })}
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className={cm.cn(
                  cm.sp('px', 1),
                  cm.textSize('xs'),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textDecoration('underline'),
                )}
              >
                {t('common.cancel', {}, { defaultValue: 'Cancel' })}
              </button>
            </form>
          ) : (
            <>
              <div>
                <p
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.tabularNumbers,
                    over
                      ? cm.textColor('error')
                      : fully
                        ? cm.textColor('on-surface-variant')
                        : cm.textColor('on-surface'),
                  )}
                >
                  {fmt(row.spent_cents)}{' '}
                  <span className={cm.textColor('on-surface-variant', 70)}>
                    / {fmt(row.assigned_cents)}
                  </span>
                </p>
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mt', 0),
                    over
                      ? cm.cn(cm.textColor('error'), cm.fontWeight('bold'))
                      : cm.textColor('on-surface-variant'),
                  )}
                >
                  {over
                    ? t(
                        'categoryProgressRow.over',
                        { amount: fmt(Math.abs(remaining)) },
                        { defaultValue: '{{amount}} over' },
                      )
                    : t(
                        'categoryProgressRow.left',
                        { amount: fmt(remaining) },
                        { defaultValue: '{{amount}} left' },
                      )}
                </p>
              </div>
              {onAssign ? (
                <button
                  type="button"
                  onClick={startEdit}
                  className={cm.cn(
                    cm.sp('px', 2),
                    cm.sp('py', 1),
                    cm.textSize('xs'),
                    cm.fontWeight('semibold'),
                    cm.textPrimary,
                    cm.cornerRadius('md'),
                    cm.when({ on: 'hover' }).bgColor('primary', 10),
                  )}
                  data-testid={`assign-edit-${row.category_id}`}
                  aria-label={t(
                    'categoryProgressRow.assign.editAria',
                    { name: row.category_name },
                    { defaultValue: 'Edit assigned amount for {{name}}' },
                  )}
                >
                  {t('categoryProgressRow.assign.edit', {}, { defaultValue: 'Assign' })}
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>
      {err ? (
        <p role="alert" className={cm.cn(cm.textSize('xs'), cm.textColor('error'), cm.sp('mb', 1))}>
          {err}
        </p>
      ) : null}
      <div
        className={cm.cn(
          cm.h(2),
          cm.cornerRadius('full'),
          cm.bgColor('surface-container'),
          cm.overflow('hidden'),
          cm.position('relative'),
        )}
      >
        <div
          className={cm.cn(
            cm.h('full'),
            cm.cornerRadius('full'),
            over ? cm.bgColor('error', 40) : cm.bgColor('primary', 30),
          )}
          style={{ width: `${percent}%` }}
        />
        {over ? (
          <div
            className={cm.cn(
              cm.position('absolute'),
              cm.offset('top', 0),
              cm.offset('left', 0),
              cm.h('full'),
              cm.cornerRadius('full'),
              cm.bgColor('error'),
            )}
            style={{ width: `${Math.max(8, overflowPct)}%` }}
            aria-hidden="true"
          />
        ) : null}
      </div>
    </li>
  )
}
