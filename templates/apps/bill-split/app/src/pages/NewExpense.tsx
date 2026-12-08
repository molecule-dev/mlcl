/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatCents } from '../lib/money.js'

interface GroupListRow {
  id: string
  name: string
  members: { id: string; name: string; is_self: boolean }[]
}

type SplitMethod = 'equal' | 'exact' | 'shares'

const CATEGORIES = [
  { value: 'groceries', label: 'Groceries', icon: 'shopping_cart' },
  { value: 'meals', label: 'Meals', icon: 'restaurant' },
  { value: 'lodging', label: 'Lodging', icon: 'hotel' },
  { value: 'rent', label: 'Rent', icon: 'home' },
  { value: 'utilities', label: 'Utilities', icon: 'wifi' },
  { value: 'transport', label: 'Transport', icon: 'directions_car' },
  { value: 'activities', label: 'Activities', icon: 'downhill_skiing' },
  { value: 'other', label: 'Other', icon: 'receipt_long' },
] as const

const SPLIT_METHODS: { value: SplitMethod; label: string; hint: string }[] = [
  { value: 'equal', label: 'Equally', hint: 'Split the total evenly across participants' },
  {
    value: 'exact',
    label: 'Exact amounts',
    hint: 'Enter each share by hand — must sum to the total',
  },
  { value: 'shares', label: 'Shares', hint: 'Weight each participant (e.g. 2 for a couple)' },
]

/** Parse a user-typed decimal dollars string into integer cents (or null). */
function dollarsToCents(input: string): number | null {
  const trimmed = input.trim()
  if (trimmed.length === 0) return null
  const value = Number(trimmed)
  if (!Number.isFinite(value) || value < 0) return null
  return Math.round(value * 100)
}

export function NewExpense() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [groups, setGroups] = useState<GroupListRow[]>([])
  const [groupId, setGroupId, fillGroupId] = useForm({
    defaultValues: { groupId: '' },
    resetOptions: { keepDirtyValues: true },
  }).asState('groupId')
  const [payerId, setPayerId, fillPayerId] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([searchParams.toString()]),
  }).asState('value')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [category, setCategory] = useState<string>('groceries')
  const [splitMethod, setSplitMethod] = useState<SplitMethod>('equal')
  const [participants, setParticipants] = useState<Set<string>>(new Set())
  const [exactAmounts, setExactAmounts] = useState<Record<string, string>>({})
  const [weights, setWeights] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [groupsLoaded, setGroupsLoaded] = useState(false)
  const [groupsError, setGroupsError] = useState(false)

  useEffect(() => {
    let cancelled = false
    http
      .get<GroupListRow[]>('/api/groups')
      .then((response) => {
        if (cancelled) return
        const rows = Array.isArray(response?.data) ? (response.data as GroupListRow[]) : []
        setGroups(rows)
        setGroupsError(false)
        const wanted = searchParams.get('group')
        const initial = rows.find((g) => g.id === wanted) ?? rows[0]
        if (initial) {
          fillGroupId(initial.id)
          fillPayerId(initial.members.find((m) => m.is_self)?.id ?? initial.members[0]?.id ?? '')
          setParticipants(new Set(initial.members.map((m) => m.id)))
        }
      })
      .catch(() => {
        if (cancelled) return
        setGroupsError(true)
      })
      .finally(() => {
        if (!cancelled) setGroupsLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [fillPayerId, http, searchParams, fillGroupId])

  const group = useMemo(() => groups.find((g) => g.id === groupId), [groups, groupId])
  const members = group?.members ?? []

  function handleGroupChange(nextGroupId: string): void {
    setGroupId(nextGroupId)
    const next = groups.find((g) => g.id === nextGroupId)
    const nextMembers = next?.members ?? []
    setPayerId(nextMembers.find((m) => m.is_self)?.id ?? nextMembers[0]?.id ?? '')
    setParticipants(new Set(nextMembers.map((m) => m.id)))
    setExactAmounts({})
    setWeights({})
  }

  function toggleParticipant(memberId: string): void {
    setParticipants((prev) => {
      const next = new Set(prev)
      if (next.has(memberId)) next.delete(memberId)
      else next.add(memberId)
      return next
    })
  }

  const amountCents = dollarsToCents(amount)
  const activeIds = members.filter((m) => participants.has(m.id)).map((m) => m.id)
  const exactSumCents = activeIds.reduce(
    (sum, id) => sum + (dollarsToCents(exactAmounts[id] ?? '') ?? 0),
    0,
  )
  const weightSum = activeIds.reduce((sum, id) => {
    const w = Number(weights[id] ?? '1')
    return sum + (Number.isFinite(w) && w >= 1 ? Math.floor(w) : 1)
  }, 0)
  const perPersonCents =
    activeIds.length > 0 && amountCents !== null && amountCents > 0
      ? Math.floor(amountCents / activeIds.length)
      : 0

  const exactMismatch =
    splitMethod === 'exact' && amountCents !== null && activeIds.length > 0
      ? exactSumCents !== amountCents
      : false

  async function handleSubmit(event: React.FormEvent): Promise<void> {
    event.preventDefault()
    setError(null)
    if (!groupId || !payerId) {
      setError(
        t(
          'newExpense.noGroup',
          {},
          { defaultValue: 'Create a group with at least one member first.' },
        ),
      )
      return
    }
    if (amountCents === null || amountCents <= 0) {
      setError(
        t('newExpense.badAmount', {}, { defaultValue: 'Enter an amount greater than zero.' }),
      )
      return
    }
    if (activeIds.length === 0) {
      setError(
        t(
          'newExpense.noParticipants',
          {},
          { defaultValue: 'Pick at least one member to split across.' },
        ),
      )
      return
    }
    if (exactMismatch) {
      setError(
        t(
          'newExpense.exactMismatch',
          { given: formatCents(exactSumCents), wanted: formatCents(amountCents ?? 0) },
          { defaultValue: 'Exact shares sum to {{given}} but the expense is {{wanted}}.' },
        ),
      )
      return
    }

    setSubmitting(true)
    try {
      const body: Record<string, unknown> = {
        group_id: groupId,
        payer_member_id: payerId,
        amount_cents: amountCents,
        description,
        category,
        date,
        split_method: splitMethod,
      }
      if (splitMethod === 'equal') {
        body.participants = activeIds
      } else {
        body.shares = activeIds.map((id) =>
          splitMethod === 'exact'
            ? { member_id: id, amount_cents: dollarsToCents(exactAmounts[id] ?? '') ?? 0 }
            : {
                member_id: id,
                weight: Math.max(1, Math.floor(Number(weights[id] ?? '1') || 1)),
              },
        )
      }
      await http.post('/api/expenses', body)
      track({
        name: 'expense.added',
        properties: {
          group_id: groupId,
          amount_cents: amountCents,
          split_method: splitMethod,
          participant_count: activeIds.length,
        },
      })
      navigate(`/groups/${groupId}`)
    } catch (err) {
      console.warn('Expense save failed', err)
      setError(
        t(
          'newExpense.saveFailed',
          {},
          { defaultValue: 'Could not save the expense. Please check your inputs and try again.' },
        ),
      )
    } finally {
      setSubmitting(false)
    }
  }

  const inputClass = cm.cn(
    cm.w('full'),
    cm.sp('px', 4),
    cm.sp('py', 3),
    cm.textSize('sm'),
    cm.cornerRadius('xl'),
    cm.bgColor('surface-container-low'),
    cm.borderWidth(),
    cm.borderColor('outline-variant'),
    cm.when({ on: 'focus' }).borderColor('primary'),
    cm.when({ on: 'focus' }).ring(2),
    cm.when({ on: 'focus' }).ringColor('primary', 20),
    cm.outline('none'),
  )
  const labelClass = cm.cn(
    cm.textSize('xs'),
    cm.fontWeight('bold'),
    cm.textTransform('uppercase'),
    cm.letterSpacing('widest'),
    cm.textColor('on-surface-variant'),
  )

  return (
    <div data-mol-id="page-new-expense" className={cm.stack(8)}>
      <header>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('newExpense.eyebrow', {}, { defaultValue: 'One receipt, everyone’s share' })}
        </p>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.sp('mt', 1),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('newExpense.title', {}, { defaultValue: 'Add an expense' })}
        </h1>
        <p
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 2),
            cm.textColor('on-surface-variant'),
            cm.maxW('2xl'),
          )}
        >
          {t(
            'newExpense.subtitle',
            {},
            {
              defaultValue:
                'Enter what was paid and how it splits — shares are computed to the cent, and every group always balances to zero.',
            },
          )}
        </p>
      </header>

      {groupsError ? (
        <div
          data-mol-id="new-expense-groups-error"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('warning-container', 40),
            cm.textColor('on-warning-container'),
          )}
        >
          {t(
            'newExpense.groupsLoadFailed',
            {},
            {
              defaultValue: 'Your groups could not be loaded — refresh the page to try again.',
            },
          )}
        </div>
      ) : null}

      {error ? (
        <div
          data-mol-id="new-expense-error"
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 3),
            cm.textSize('sm'),
            cm.cornerRadius('xl'),
            cm.bgColor('error-container', 40),
            cm.textColor('on-error-container'),
          )}
        >
          {error}
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        data-mol-id="form-new-expense"
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(3),
          cm.gap(6),
        )}
      >
        <section
          className={cm.cn(cm.when({ from: 'lg' }).columnSpan(2), cm.spaceBetween(6, 'vertical'))}
        >
          <div
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.shadow('sm'),
              cm.spaceBetween(5, 'vertical'),
            )}
          >
            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.gap(4),
              )}
            >
              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                <label htmlFor="expense-group" className={labelClass}>
                  {t('newExpense.group', {}, { defaultValue: 'Group' })}
                </label>
                <select
                  id="expense-group"
                  value={groupId}
                  onChange={(e) => handleGroupChange(e.target.value)}
                  required
                  className={inputClass}
                >
                  {!groupsLoaded ? (
                    <option value="">
                      {t('newExpense.groupsLoading', {}, { defaultValue: 'Loading groups…' })}
                    </option>
                  ) : null}
                  {groupsLoaded && groups.length === 0 ? (
                    <option value="">
                      {t('newExpense.noGroupsOption', {}, { defaultValue: 'No groups yet' })}
                    </option>
                  ) : null}
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                <label htmlFor="expense-payer" className={labelClass}>
                  {t('newExpense.payer', {}, { defaultValue: 'Paid by' })}
                </label>
                <select
                  id="expense-payer"
                  value={payerId}
                  onChange={(e) => setPayerId(e.target.value)}
                  required
                  className={inputClass}
                >
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.is_self ? t('newExpense.youOption', {}, { defaultValue: 'You' }) : m.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div
              className={cm.cn(
                cm.display('grid'),
                cm.gridColumns(1),
                cm.when({ from: 'sm' }).gridColumns(2),
                cm.gap(4),
              )}
            >
              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                <label htmlFor="expense-amount" className={labelClass}>
                  {t('newExpense.amount', {}, { defaultValue: 'Amount (USD)' })}
                </label>
                <div className={cm.cn(cm.position('relative'))}>
                  <span
                    className={cm.cn(
                      cm.position('absolute'),
                      cm.offset('left', 4),
                      cm.offset('top', '1/2'),
                      cm.translateY('-1/2'),
                      cm.textSize('sm'),
                      cm.textColor('on-surface-variant'),
                      cm.pointerEvents('none'),
                    )}
                  >
                    $
                  </span>
                  <input
                    id="expense-amount"
                    type="number"
                    step="0.01"
                    min="0"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    required
                    placeholder="0.00"
                    className={cm.cn(inputClass, cm.sp('pl', 8), cm.tabularNumbers)}
                  />
                </div>
              </div>

              <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
                <label htmlFor="expense-date" className={labelClass}>
                  {t('form.date', {}, { defaultValue: 'Date' })}
                </label>
                <input
                  id="expense-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className={cm.cn(inputClass, cm.tabularNumbers)}
                />
              </div>
            </div>

            <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
              <label htmlFor="expense-description" className={labelClass}>
                {t('newExpense.description', {}, { defaultValue: 'Description' })}
              </label>
              <input
                id="expense-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                maxLength={200}
                placeholder={t(
                  'newExpense.descriptionPlaceholder',
                  {},
                  { defaultValue: 'Groceries and firewood' },
                )}
                className={inputClass}
              />
            </div>

            <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
              <span className={labelClass}>
                {t('form.category', {}, { defaultValue: 'Category' })}
              </span>
              <ul className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'xs' }))}>
                {CATEGORIES.map((cat) => {
                  const active = category === cat.value
                  return (
                    <li key={cat.value}>
                      <button
                        type="button"
                        data-mol-id={`btn-category-${cat.value}`}
                        onClick={() => setCategory(cat.value)}
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 'xs' }),
                          cm.sp('px', 3),
                          cm.sp('py', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.cornerRadius('full'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.transition('colors'),
                          active
                            ? cm.cn(cm.bgColor('primary'), cm.textColor('white'), cm.shadow('sm'))
                            : cm.cn(
                                cm.bgColor('surface-container-low'),
                                cm.textColor('on-surface-variant'),
                                cm.when({ on: 'hover' }).textColor('on-surface'),
                              ),
                        )}
                      >
                        <span
                          className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                          aria-hidden="true"
                        >
                          {cat.icon}
                        </span>
                        {t(`newExpense.category.${cat.value}`, {}, { defaultValue: cat.label })}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          </div>

          <div
            data-mol-id="split-section"
            className={cm.cn(
              cm.sp('p', 6),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.shadow('sm'),
              cm.spaceBetween(5, 'vertical'),
            )}
          >
            <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
              <span className={labelClass}>
                {t('newExpense.splitMethod', {}, { defaultValue: 'How is it split?' })}
              </span>
              <ul className={cm.cn(cm.flex({ wrap: 'wrap', gap: 'xs' }))}>
                {SPLIT_METHODS.map((method) => {
                  const active = splitMethod === method.value
                  return (
                    <li key={method.value}>
                      <button
                        type="button"
                        data-mol-id={`btn-split-${method.value}`}
                        onClick={() => setSplitMethod(method.value)}
                        aria-pressed={active}
                        className={cm.cn(
                          cm.sp('px', 4),
                          cm.sp('py', 2),
                          cm.textSize('xs'),
                          cm.fontWeight('semibold'),
                          cm.cornerRadius('full'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('widest'),
                          cm.transition('colors'),
                          active
                            ? cm.cn(cm.bgColor('primary'), cm.textColor('white'), cm.shadow('sm'))
                            : cm.cn(
                                cm.bgColor('surface-container-low'),
                                cm.textColor('on-surface-variant'),
                                cm.when({ on: 'hover' }).textColor('on-surface'),
                              ),
                        )}
                      >
                        {t(`newExpense.split.${method.value}`, {}, { defaultValue: method.label })}
                      </button>
                    </li>
                  )
                })}
              </ul>
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  `newExpense.splitHint.${splitMethod}`,
                  {},
                  {
                    defaultValue: SPLIT_METHODS.find((m) => m.value === splitMethod)?.hint,
                  },
                )}
              </p>
            </div>

            <ul className={cm.cn(cm.stack(2))}>
              {members.map((member) => {
                const included = participants.has(member.id)
                return (
                  <li
                    key={member.id}
                    data-mol-id={`split-row-${member.id}`}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'md' }),
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-container-low'),
                      included ? '' : cm.opacity(50),
                    )}
                  >
                    <label
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'sm' }),
                        cm.textSize('sm'),
                        cm.fontWeight('semibold'),
                        cm.flex1,
                        cm.minW(0),
                        cm.cursor('pointer'),
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={included}
                        onChange={() => toggleParticipant(member.id)}
                        data-mol-id={`chk-participant-${member.id}`}
                        className={cm.cn(cm.h(4), cm.w(4), cm.accentColor('primary'))}
                      />
                      {member.is_self
                        ? t('newExpense.youOption', {}, { defaultValue: 'You' })
                        : member.name}
                    </label>
                    {included && splitMethod === 'equal' ? (
                      <span
                        className={cm.cn(
                          cm.textSize('sm'),
                          cm.textColor('on-surface-variant'),
                          cm.tabularNumbers,
                          cm.flexShrink(0),
                        )}
                      >
                        ≈ {formatCents(perPersonCents)}
                      </span>
                    ) : null}
                    {included && splitMethod === 'exact' ? (
                      <span className={cm.cn(cm.position('relative'), cm.w(32), cm.flexShrink(0))}>
                        <span
                          className={cm.cn(
                            cm.position('absolute'),
                            cm.offset('left', 3),
                            cm.offset('top', '1/2'),
                            cm.translateY('-1/2'),
                            cm.textSize('xs'),
                            cm.textColor('on-surface-variant'),
                            cm.pointerEvents('none'),
                          )}
                        >
                          $
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={exactAmounts[member.id] ?? ''}
                          onChange={(e) =>
                            setExactAmounts((prev) => ({
                              ...prev,
                              [member.id]: e.target.value,
                            }))
                          }
                          placeholder="0.00"
                          aria-label={t(
                            'newExpense.exactShareFor',
                            { name: member.name },
                            { defaultValue: 'Exact share for {{name}}' },
                          )}
                          className={cm.cn(
                            cm.w('full'),
                            cm.sp('pl', 6),
                            cm.sp('pr', 3),
                            cm.sp('py', 2),
                            cm.textSize('sm'),
                            cm.cornerRadius('lg'),
                            cm.bgColor('surface'),
                            cm.borderWidth(),
                            cm.borderColor('outline-variant'),
                            cm.when({ on: 'focus' }).borderColor('primary'),
                            cm.outline('none'),
                            cm.tabularNumbers,
                          )}
                        />
                      </span>
                    ) : null}
                    {included && splitMethod === 'shares' ? (
                      <span className={cm.cn(cm.position('relative'), cm.w(24), cm.flexShrink(0))}>
                        <input
                          type="number"
                          step="1"
                          min="1"
                          value={weights[member.id] ?? ''}
                          onChange={(e) =>
                            setWeights((prev) => ({ ...prev, [member.id]: e.target.value }))
                          }
                          placeholder="1"
                          aria-label={t(
                            'newExpense.weightFor',
                            { name: member.name },
                            { defaultValue: 'Share weight for {{name}}' },
                          )}
                          className={cm.cn(
                            cm.w('full'),
                            cm.sp('px', 3),
                            cm.sp('py', 2),
                            cm.textSize('sm'),
                            cm.cornerRadius('lg'),
                            cm.bgColor('surface'),
                            cm.borderWidth(),
                            cm.borderColor('outline-variant'),
                            cm.when({ on: 'focus' }).borderColor('primary'),
                            cm.outline('none'),
                            cm.tabularNumbers,
                            cm.textAlign('center'),
                          )}
                        />
                      </span>
                    ) : null}
                  </li>
                )
              })}
            </ul>

            {splitMethod === 'exact' && amountCents !== null && amountCents > 0 ? (
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  exactMismatch
                    ? cm.cn(cm.fontWeight('semibold'), cm.textColor('error'))
                    : cm.textColor('on-surface-variant'),
                )}
              >
                {exactMismatch
                  ? t(
                      'newExpense.exactMismatchShort',
                      { given: formatCents(exactSumCents), wanted: formatCents(amountCents) },
                      { defaultValue: 'Shares sum to {{given}} of {{wanted}} — adjust them.' },
                    )
                  : t(
                      'newExpense.exactMatches',
                      {},
                      { defaultValue: 'Shares match the total — exact.' },
                    )}
              </p>
            ) : null}
            {splitMethod === 'shares' &&
            weightSum > 0 &&
            amountCents !== null &&
            amountCents > 0 ? (
              <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                {t(
                  'newExpense.weightTotal',
                  { total: weightSum },
                  { defaultValue: '{{total}} total shares — remainders go to the largest share.' },
                )}
              </p>
            ) : null}
          </div>
        </section>

        <aside className={cm.cn(cm.spaceBetween(4, 'vertical'))}>
          {/* Stitch panel — "Live Balance Impact": the computed per-member
              share updates as the form changes. */}
          <div
            data-mol-id="new-expense-balance-impact"
            className={cm.cn(
              cm.sp('p', 5),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.spaceBetween(3, 'vertical'),
            )}
          >
            <h2 className={cm.cn(cm.textSize('base'), cm.fontWeight('bold'))}>
              {t('newExpense.liveImpact', {}, { defaultValue: 'Live Balance Impact' })}
            </h2>
            <div className={cm.flex({ align: 'center', justify: 'between' })}>
              <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t('newExpense.totalLabel', {}, { defaultValue: 'Expense total' })}
              </span>
              <span className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.tabularNumbers)}>
                {formatCents(amountCents ?? 0)}
              </span>
            </div>
            <div className={cm.flex({ align: 'center', justify: 'between' })}>
              <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                {t('newExpense.splitAcross', {}, { defaultValue: 'Split across' })}
              </span>
              <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                {t(
                  'newExpense.peopleCount',
                  { count: activeIds.length },
                  { defaultValue: '{{count}} people' },
                )}
              </span>
            </div>
            {activeIds.length > 0 && amountCents !== null && amountCents > 0 ? (
              <ul
                className={cm.cn(
                  cm.stack(1),
                  cm.sp('pt', 2),
                  cm.borderWidth(undefined, 'top'),
                  cm.borderColor('outline-variant', undefined, 30),
                )}
              >
                {members
                  .filter((m) => participants.has(m.id))
                  .map((m) => {
                    const share =
                      splitMethod === 'exact'
                        ? (dollarsToCents(exactAmounts[m.id] ?? '') ?? 0)
                        : splitMethod === 'shares'
                          ? Math.floor(
                              (amountCents *
                                Math.max(1, Math.floor(Number(weights[m.id] ?? '1') || 1))) /
                                Math.max(1, weightSum),
                            )
                          : perPersonCents
                    const isPayer = m.id === payerId
                    return (
                      <li
                        key={m.id}
                        className={cm.flex({ align: 'center', justify: 'between', gap: 2 })}
                      >
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.textColor('on-surface'),
                            cm.textTruncate,
                          )}
                        >
                          {m.is_self
                            ? t('newExpense.youOption', {}, { defaultValue: 'You' })
                            : m.name}
                          {isPayer ? (
                            <span
                              className={cm.cn(
                                cm.textSize('xs'),
                                cm.textColor('primary'),
                                cm.sp('ml', 1),
                              )}
                            >
                              · {t('newExpense.paysLabel', {}, { defaultValue: 'pays' })}
                            </span>
                          ) : null}
                        </span>
                        <span
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontWeight('semibold'),
                            cm.tabularNumbers,
                            cm.flexShrink(0),
                            isPayer ? cm.textColor('primary') : cm.textColor('on-surface'),
                          )}
                        >
                          {isPayer ? '+' : '−'}
                          {formatCents(share)}
                        </span>
                      </li>
                    )
                  })}
              </ul>
            ) : null}
            {splitMethod === 'equal' &&
            activeIds.length > 0 &&
            amountCents !== null &&
            amountCents > 0 ? (
              <div className={cm.flex({ align: 'center', justify: 'between' })}>
                <span className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
                  {t('newExpense.perPerson', {}, { defaultValue: 'Per person' })}
                </span>
                <span
                  className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.tabularNumbers)}
                >
                  ≈ {formatCents(perPersonCents)}
                </span>
              </div>
            ) : null}
          </div>

          {/* Stitch card — "Smart Debt Minimizer": what happens after save. */}
          <div
            data-mol-id="new-expense-minimizer"
            className={cm.cn(
              cm.sp('p', 5),
              cm.cornerRadius('2xl'),
              cm.gradientDirection('b'),
              cm.gradientFrom('surface-container-low'),
              cm.gradientTo('surface'),
              cm.borderWidth(),
              cm.borderColor('outline-variant', undefined, 40),
              cm.spaceBetween(2, 'vertical'),
            )}
          >
            <h2
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                cm.flex({ align: 'center', gap: 2 }),
              )}
            >
              <span
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.h(7),
                  cm.w(7),
                  cm.cornerRadius('full'),
                  cm.bgColor({ var: '--color-primary' }, 10),
                  cm.textColor('primary'),
                )}
                aria-hidden="true"
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>insights</span>
              </span>
              {t('newExpense.minimizerTitle', {}, { defaultValue: 'Smart Debt Minimizer' })}
            </h2>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.textColor('on-surface-variant'),
                cm.lineHeight('relaxed'),
              )}
            >
              {t(
                'newExpense.minimizerBody',
                {},
                {
                  defaultValue:
                    'After this expense lands, the minimizer immediately recomputes the fewest direct transfers that zero the group out — reciprocal debts cancel before anyone is asked to pay twice.',
                },
              )}
            </p>
          </div>

          <div
            className={cm.cn(
              cm.sp('p', 4),
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.cornerRadius('xl'),
              cm.bgColor('primary-container', 50),
              cm.textColor('on-primary-container'),
            )}
          >
            {t(
              'newExpense.hint',
              {},
              {
                defaultValue:
                  'Remainder cents are distributed deterministically so shares always sum exactly to the total.',
              },
            )}
          </div>
        </aside>

        <div
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(3),
            cm.flex({ align: 'center', justify: 'end', gap: 'sm', wrap: 'wrap' }),
          )}
        >
          <button
            type="button"
            data-mol-id="btn-cancel-expense"
            onClick={() => navigate(-1)}
            className={cm.cn(
              cm.sp('px', 5),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.transition('colors'),
            )}
          >
            {t('common.cancel', {}, { defaultValue: 'Cancel' })}
          </button>
          <button
            type="submit"
            data-mol-id="btn-submit-expense"
            disabled={submitting}
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.textColor('white'),
              cm.shadow('md'),
              cm.shadowColor('primary', 20),
              cm.transition('all'),
              cm.when({ on: 'disabled' }).opacity(60),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
            )}
            style={{
              background:
                'linear-gradient(135deg, var(--color-primary-hover), var(--color-gradient-end))',
            }}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              save
            </span>
            {submitting
              ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
              : t('newExpense.save', {}, { defaultValue: 'Save expense' })}
          </button>
        </div>
      </form>
    </div>
  )
}
