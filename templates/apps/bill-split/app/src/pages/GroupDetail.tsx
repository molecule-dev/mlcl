import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatCents, formatDate } from '../lib/money.js'

interface MemberBalance {
  member_id: string
  name: string
  is_self: boolean
  paid_cents: number
  owed_cents: number
  sent_cents: number
  received_cents: number
  net_cents: number
}

interface Transfer {
  from_member_id: string
  to_member_id: string
  amount_cents: number
}

interface GroupDetailData {
  id: string
  name: string
  description: string | null
  currency: string
  members: { id: string; name: string; email: string | null; is_self: boolean }[]
  balances: MemberBalance[]
  suggestions: Transfer[]
}

interface ExpenseRow {
  id: string
  payer_member_id: string
  payer_name: string
  amount_cents: number
  description: string
  category: string
  date: string | null
  split_method: string
  shares: { member_id: string; amount_cents: number }[]
}

interface SettlementRow {
  id: string
  from_member_id: string
  from_name: string
  to_member_id: string
  to_name: string
  amount_cents: number
  method: string
  date: string | null
  note: string | null
}

interface ActivityRow {
  id: string
  kind: string
  payload: Record<string, unknown>
  created_at: string | null
}

const SPLIT_LABELS: Record<string, string> = {
  equal: 'Equal split',
  exact: 'Exact amounts',
  shares: 'Weighted shares',
}

const CATEGORY_ICONS: Record<string, string> = {
  groceries: 'shopping_cart',
  meals: 'restaurant',
  lodging: 'hotel',
  rent: 'home',
  utilities: 'wifi',
  transport: 'directions_car',
  activities: 'downhill_skiing',
  other: 'receipt_long',
}

const AUDIT_ICONS: Record<string, string> = {
  group_created: 'group_add',
  member_added: 'person_add',
  member_removed: 'person_remove',
  expense_added: 'receipt',
  expense_deleted: 'delete',
  settlement_recorded: 'check_circle',
}

/** One-line audit-trail prose for an activity payload. */
function auditLine(row: ActivityRow, t: ReturnType<typeof useTranslation>['t']): string {
  const p = row.payload ?? {}
  const actor = String(p.actor ?? p.payer_name ?? p.from_name ?? '')
  const amount = Number(p.amount_cents ?? 0)
  switch (row.kind) {
    case 'group_created':
      return t('group.audit.created', { actor }, { defaultValue: '{{actor}} created the group' })
    case 'member_added':
      return t(
        'group.audit.memberAdded',
        { actor, member: String(p.member_name ?? 'a member') },
        { defaultValue: '{{actor}} added {{member}}' },
      )
    case 'expense_added':
      return t(
        'group.audit.expenseAdded',
        { actor, description: String(p.description ?? '') },
        { defaultValue: '{{actor}} logged “{{description}}”' },
      )
    case 'expense_deleted':
      return t(
        'group.audit.expenseDeleted',
        { actor, description: String(p.description ?? '') },
        { defaultValue: '{{actor}} deleted “{{description}}”' },
      )
    case 'settlement_recorded':
      return t(
        'group.audit.settlement',
        {
          from: String(p.from_name ?? 'someone'),
          to: String(p.to_name ?? 'someone'),
          amount: formatCents(amount),
        },
        { defaultValue: '{{from}} settled {{amount}} with {{to}}' },
      )
    default:
      return actor.length > 0 ? actor : String(p.description ?? row.kind)
  }
}

export function GroupDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()

  const [group, setGroup] = useState<GroupDetailData | null>(null)
  const [expenses, setExpenses] = useState<ExpenseRow[]>([])
  const [settlements, setSettlements] = useState<SettlementRow[]>([])
  const [auditTrail, setAuditTrail] = useState<ActivityRow[]>([])
  const [loaded, setLoaded] = useState(false)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [memberName, setMemberName] = useState('')
  const [addingMember, setAddingMember] = useState(false)
  const [recordingId, setRecordingId] = useState<string | null>(null)
  /** Two-step delete: the row id awaiting its confirm click. */
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  /** Quick Add Expense panel state — Stitch's inline mini form. */
  const [quickDescription, setQuickDescription] = useState('')
  const [quickAmount, setQuickAmount] = useState('')
  const [quickPayerId, setQuickPayerId, fillQuickPayerId] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([id]),
  }).asState('value')
  const [quickSaving, setQuickSaving] = useState(false)

  const reload = useCallback(async () => {
    if (!id) return
    try {
      const [groupRes, expensesRes, settlementsRes, auditRes] = await Promise.all([
        http.get<GroupDetailData>(`/api/groups/${id}`),
        http.get<ExpenseRow[]>(`/api/expenses?group_id=${id}`),
        http.get<SettlementRow[]>(`/api/settlements?group_id=${id}`),
        http.get<ActivityRow[]>(`/api/activities?group_id=${id}&limit=12`),
      ])
      setGroup((groupRes?.data as GroupDetailData) ?? null)
      setExpenses(Array.isArray(expensesRes?.data) ? (expensesRes.data as ExpenseRow[]) : [])
      setSettlements(
        Array.isArray(settlementsRes?.data) ? (settlementsRes.data as SettlementRow[]) : [],
      )
      setAuditTrail(Array.isArray(auditRes?.data) ? (auditRes.data as ActivityRow[]) : [])
      setNotFound(false)
    } catch (err) {
      console.warn('Group detail load failed', err)
      setNotFound(true)
    } finally {
      setLoaded(true)
    }
  }, [http, id])

  useEffect(() => {
    void reload()
  }, [reload])

  // Keep the quick-add payer valid whenever the group (members) changes.
  useEffect(() => {
    if (!group) return
    const self = group.members.find((m) => m.is_self)
    const stillValid = group.members.some((m) => m.id === quickPayerId)
    if (!stillValid) fillQuickPayerId(self?.id ?? group.members[0]?.id ?? '')
  }, [fillQuickPayerId, group, quickPayerId])

  async function handleQuickAddExpense(event: React.FormEvent): Promise<void> {
    event.preventDefault()
    if (!id || !quickPayerId) return
    const cents = Math.round(Number(quickAmount) * 100)
    if (!Number.isFinite(cents) || cents <= 0) return
    setQuickSaving(true)
    setError(null)
    try {
      await http.post('/api/expenses', {
        group_id: id,
        payer_member_id: quickPayerId,
        amount_cents: cents,
        description: quickDescription,
        split_method: 'equal',
      })
      track({
        name: 'expense.added',
        properties: {
          group_id: id,
          amount_cents: cents,
          split_method: 'equal',
          source: 'quick-add',
        },
      })
      setQuickDescription('')
      setQuickAmount('')
      await reload()
    } catch (err) {
      console.warn('Quick add expense failed', err)
      setError(t('group.quickAddFailed', {}, { defaultValue: 'Could not add that expense.' }))
    } finally {
      setQuickSaving(false)
    }
  }

  async function handleAddMember(event: React.FormEvent): Promise<void> {
    event.preventDefault()
    if (!id || memberName.trim().length === 0) return
    setAddingMember(true)
    setError(null)
    try {
      await http.post(`/api/groups/${id}/members`, { name: memberName.trim() })
      track({ name: 'member.added', properties: { group_id: id, name: memberName.trim() } })
      setMemberName('')
      await reload()
    } catch (err) {
      console.warn('Add member failed', err)
      setError(t('group.addMemberFailed', {}, { defaultValue: 'Could not add that member.' }))
    } finally {
      setAddingMember(false)
    }
  }

  async function handleRecordSettlement(transfer: Transfer): Promise<void> {
    if (!id) return
    setRecordingId(`${transfer.from_member_id}->${transfer.to_member_id}`)
    setError(null)
    try {
      await http.post('/api/settlements', {
        group_id: id,
        from_member_id: transfer.from_member_id,
        to_member_id: transfer.to_member_id,
        amount_cents: transfer.amount_cents,
        method: 'cash',
      })
      track({
        name: 'settlement.recorded',
        properties: {
          group_id: id,
          from_member_id: transfer.from_member_id,
          to_member_id: transfer.to_member_id,
          amount_cents: transfer.amount_cents,
        },
      })
      await reload()
    } catch (err) {
      console.warn('Settlement record failed', err)
      setError(t('group.settleFailed', {}, { defaultValue: 'Could not record that settlement.' }))
    } finally {
      setRecordingId(null)
    }
  }

  async function handleDeleteExpense(expenseId: string): Promise<void> {
    setError(null)
    setDeletingId(expenseId)
    try {
      await http.delete(`/api/expenses/${expenseId}`)
      track({ name: 'expense.deleted', properties: { expense_id: expenseId, group_id: id } })
      setConfirmDeleteId(null)
      await reload()
    } catch (err) {
      console.warn('Expense delete failed', err)
      setError(t('group.deleteFailed', {}, { defaultValue: 'Could not delete that expense.' }))
    } finally {
      setDeletingId(null)
    }
  }

  if (loaded && notFound) {
    return (
      <div
        data-mol-id="group-not-found"
        className={cm.cn(
          cm.sp('p', 10),
          cm.textCenter,
          cm.cornerRadius('2xl'),
          cm.bgColor('surface'),
          cm.borderWidth(),
          cm.borderStyle('dashed'),
          cm.borderColor('outline-variant'),
        )}
      >
        <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('semibold'))}>
          {t('group.notFoundTitle', {}, { defaultValue: 'Group not found' })}
        </p>
        <Link
          to="/groups"
          data-mol-id="btn-back-to-groups"
          className={cm.cn(
            cm.textSize('sm'),
            cm.sp('mt', 3),
            cm.fontWeight('semibold'),
            cm.textColor('primary-dark'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
            cm.display('inline-block'),
          )}
        >
          {t('group.backToGroups', {}, { defaultValue: 'Back to all groups' })}
        </Link>
      </div>
    )
  }

  if (!group) {
    return (
      <div
        data-mol-id="group-loading"
        className={cm.cn(
          cm.sp('p', 10),
          cm.textCenter,
          cm.textSize('sm'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('common.loading', {}, { defaultValue: 'Loading…' })}
      </div>
    )
  }

  const memberNameById = new Map(group.members.map((m) => [m.id, m.name]))
  const settled = group.suggestions.length === 0

  return (
    <div data-mol-id="page-group-detail" className={cm.stack(8)}>
      <header className={cm.flex({ align: 'start', justify: 'between', wrap: 'wrap', gap: 'md' })}>
        <div>
          <Link
            to="/groups"
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
            )}
          >
            {t('group.allGroups', {}, { defaultValue: '← Groups' })}
          </Link>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.sp('mt', 1),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
            )}
          >
            {group.name}
          </h1>
          {group.description ? (
            <p
              className={cm.cn(
                cm.textSize('sm'),
                cm.sp('mt', 2),
                cm.textColor('on-surface-variant'),
              )}
            >
              {group.description}
            </p>
          ) : null}
        </div>
        <Link
          to={`/expenses/new?group=${group.id}`}
          data-mol-id="btn-group-add-expense"
          className={cm.cn(
            cm.sp('px', 5),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('semibold'),
            cm.cornerRadius('full'),
            cm.textColor('white'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.transition('colors'),
            cm.shadow('sm'),
          )}
          style={{
            background:
              'linear-gradient(135deg, var(--color-primary-hover), var(--color-gradient-end))',
          }}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
            add
          </span>
          {t('group.addExpense', {}, { defaultValue: 'Add expense' })}
        </Link>
      </header>

      {error ? (
        <div
          data-mol-id="group-error"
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

      <div
        className={cm.cn(
          cm.display('grid'),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(2),
          cm.gap(6),
        )}
      >
        <section
          data-mol-id="group-balances"
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.stack(4),
          )}
        >
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
            {t(
              'group.balances',
              { count: group.balances.length },
              { defaultValue: 'Member Balances ({{count}})' },
            )}
          </h2>
          <ul className={cm.cn(cm.stack(2))}>
            {group.balances.map((balance) => (
              <li
                key={balance.member_id}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md' }),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-low'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(8),
                    cm.w(8),
                    cm.flexShrink(0),
                    cm.cornerRadius('full'),
                    cm.textSize({ px: 11 }),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    balance.is_self
                      ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                      : cm.cn(
                          cm.bgColor('secondary-container'),
                          cm.textColor('on-secondary-container'),
                        ),
                  )}
                  aria-hidden="true"
                >
                  {balance.name.slice(0, 2)}
                </span>
                <div className={cm.cn(cm.flex({ direction: 'col' }), cm.flex1, cm.minW(0))}>
                  <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                    {/* The API names the self member exactly "You" (see
                        groups.ts POST / and _seed.ts) — never append a
                        redundant "(you)" suffix to it. */}
                    {balance.is_self
                      ? t('group.youLabel', {}, { defaultValue: 'You' })
                      : balance.name}
                  </span>
                  <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'group.paidVsOwed',
                      {
                        paid: formatCents(balance.paid_cents),
                        owed: formatCents(balance.owed_cents),
                      },
                      { defaultValue: 'Paid {{paid}} · owes share {{owed}}' },
                    )}
                  </span>
                </div>
                <span
                  className={cm.cn(
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.tabularNumbers,
                    cm.flexShrink(0),
                    balance.net_cents < 0
                      ? cm.textColor('error')
                      : balance.net_cents > 0
                        ? cm.textColor('primary')
                        : cm.textColor('on-surface-variant'),
                  )}
                >
                  {balance.net_cents === 0
                    ? t('group.settled', {}, { defaultValue: 'settled' })
                    : (balance.net_cents > 0
                        ? t('group.getsBack', {}, { defaultValue: 'gets back' })
                        : t('group.owes', {}, { defaultValue: 'owes' })) +
                      ' ' +
                      formatCents(Math.abs(balance.net_cents))}
                </span>
              </li>
            ))}
          </ul>

          <form
            onSubmit={handleAddMember}
            data-mol-id="form-add-member"
            className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('pt', 2))}
          >
            <input
              id="new-member-name"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              maxLength={80}
              placeholder={t(
                'group.newMemberPlaceholder',
                {},
                { defaultValue: 'Add someone by name…' },
              )}
              className={cm.cn(
                cm.flex1,
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.outline('none'),
                cm.minW(0),
              )}
            />
            <button
              type="submit"
              data-mol-id="btn-add-member"
              disabled={addingMember || memberName.trim().length === 0 || !id}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.cornerRadius('full'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
                cm.when({ on: 'disabled' }).opacity(60),
                cm.display('inline-flex'),
                cm.alignItems('center'),
                cm.gap(1),
                cm.flexShrink(0),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                person_add
              </span>
              {t('group.addMember', {}, { defaultValue: 'Add' })}
            </button>
          </form>
        </section>

        <section
          data-mol-id="group-settle-up"
          className={cm.cn(
            cm.sp('p', 6),
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.stack(4),
          )}
        >
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
            {t('group.settleUp', {}, { defaultValue: 'Settle up' })}
          </h2>
          {settled ? (
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'md' }),
                cm.sp('p', 5),
                cm.cornerRadius('xl'),
                cm.bgColor('primary-container', 40),
                cm.textColor('on-surface'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'), cm.textColor('primary'))}
                aria-hidden="true"
              >
                task_alt
              </span>
              <div>
                <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'))}>
                  {t('group.allSquare', {}, { defaultValue: 'Everyone is square' })}
                </p>
                <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                  {t(
                    'group.allSquareBody',
                    {},
                    { defaultValue: 'No outstanding balances in this group.' },
                  )}
                </p>
              </div>
            </div>
          ) : (
            <ul className={cm.cn(cm.stack(2))}>
              {group.suggestions.map((transfer) => {
                const key = `${transfer.from_member_id}->${transfer.to_member_id}`
                return (
                  <li
                    key={key}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'md' }),
                      cm.sp('px', 4),
                      cm.sp('py', 3),
                      cm.cornerRadius('xl'),
                      cm.bgColor('surface-container-low'),
                    )}
                  >
                    <span className={cm.cn(cm.textSize('sm'), cm.flex1, cm.minW(0))}>
                      <strong className={cm.fontWeight('semibold')}>
                        {memberNameById.get(transfer.from_member_id) ?? 'Member'}
                      </strong>{' '}
                      {t('group.pays', {}, { defaultValue: 'pays' })}{' '}
                      <strong className={cm.fontWeight('semibold')}>
                        {memberNameById.get(transfer.to_member_id) ?? 'Member'}
                      </strong>{' '}
                      <span className={cm.cn(cm.tabularNumbers, cm.fontWeight('bold'))}>
                        {formatCents(transfer.amount_cents)}
                      </span>
                    </span>
                    <button
                      type="button"
                      data-mol-id={`btn-record-settle-${transfer.from_member_id}`}
                      disabled={recordingId === key || !id}
                      onClick={() => void handleRecordSettlement(transfer)}
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.cornerRadius('full'),
                        cm.textColor('white'),
                        cm.transition('colors'),
                        cm.when({ on: 'disabled' }).opacity(60),
                        cm.flexShrink(0),
                      )}
                      style={{
                        background:
                          'linear-gradient(135deg, var(--color-primary-hover), var(--color-gradient-end))',
                      }}
                    >
                      {recordingId === key
                        ? t('common.recordingEllipsis', {}, { defaultValue: 'Recording…' })
                        : t('group.recordPayment', {}, { defaultValue: 'Record payment' })}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'group.settleHint',
              {},
              {
                defaultValue:
                  'The fewest transfers that zero this group out. Recording one marks the money as moved — no payment is sent.',
              },
            )}
          </p>

          {settlements.length > 0 ? (
            <div className={cm.stack(2)}>
              <h3
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor('on-surface-variant'),
                )}
              >
                {t('group.settlementHistory', {}, { defaultValue: 'Recorded payments' })}
              </h3>
              <ul className={cm.cn(cm.stack(1))}>
                {settlements.map((settlement) => (
                  <li
                    key={settlement.id}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'md' }),
                      cm.textSize('xs'),
                      cm.textColor('on-surface-variant'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'), cm.flexShrink(0))}
                      aria-hidden="true"
                    >
                      handshake
                    </span>
                    <span className={cm.flex1}>
                      {settlement.from_name} → {settlement.to_name}
                      {settlement.note ? ` · ${settlement.note}` : ''}
                    </span>
                    <span
                      className={cm.cn(
                        cm.tabularNumbers,
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface'),
                      )}
                    >
                      {formatCents(settlement.amount_cents)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </div>

      {/* Quick Add Expense — Stitch's inline mini form (equal split). */}
      <section
        data-mol-id="group-quick-add-expense"
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('base'),
            cm.fontWeight('bold'),
            cm.flex({ align: 'center', gap: 2 }),
          )}
        >
          <span
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.h(8),
              cm.w(8),
              cm.cornerRadius('lg'),
              cm.bgColor({ var: '--color-primary' }, 10),
              cm.textColor('primary'),
            )}
            aria-hidden="true"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>flash_on</span>
          </span>
          {t('group.quickAddTitle', {}, { defaultValue: 'Quick Add Expense' })}
        </h2>
        <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'), cm.sp('mt', 1))}>
          {t(
            'group.quickAddHint',
            {},
            { defaultValue: 'Split equally across every member — refine the split any time.' },
          )}
        </p>
        <form
          onSubmit={handleQuickAddExpense}
          data-mol-id="form-quick-add-expense"
          className={cm.cn(
            cm.display('grid'),
            cm.gridColumns(1),
            cm.when({ from: 'sm' }).gridTemplate([{ fr: 1 }, { px: 140 }, { px: 150 }, 'auto']),
            cm.gap(3),
            cm.alignItems('end'),
            cm.sp('mt', 4),
          )}
        >
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <label
              htmlFor="quick-expense-description"
              className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}
            >
              {t('group.quickAddDescription', {}, { defaultValue: 'Description' })}
            </label>
            <input
              id="quick-expense-description"
              value={quickDescription}
              onChange={(e) => setQuickDescription(e.target.value)}
              required
              maxLength={200}
              placeholder={t(
                'group.quickAddDescriptionPlaceholder',
                {},
                { defaultValue: 'e.g. Firewood run' },
              )}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.outline('none'),
              )}
            />
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <label
              htmlFor="quick-expense-amount"
              className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}
            >
              {t('group.quickAddAmount', {}, { defaultValue: 'Amount (USD)' })}
            </label>
            <input
              id="quick-expense-amount"
              type="number"
              step="0.01"
              min="0"
              value={quickAmount}
              onChange={(e) => setQuickAmount(e.target.value)}
              required
              placeholder="0.00"
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.outline('none'),
                cm.tabularNumbers,
              )}
            />
          </div>
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
            <label
              htmlFor="quick-expense-payer"
              className={cm.cn(cm.textSize('xs'), cm.fontWeight('semibold'))}
            >
              {t('group.quickAddPayer', {}, { defaultValue: 'Paid by' })}
            </label>
            <select
              id="quick-expense-payer"
              value={quickPayerId}
              onChange={(e) => setQuickPayerId(e.target.value)}
              className={cm.cn(
                cm.w('full'),
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.cornerRadius('xl'),
                cm.bgColor('surface-container-low'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.outline('none'),
              )}
            >
              {group.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.is_self ? t('newExpense.youOption', {}, { defaultValue: 'You' }) : m.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            data-mol-id="btn-quick-add-expense"
            disabled={quickSaving || quickDescription.trim().length === 0 || !id || !quickPayerId}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.cornerRadius('full'),
              cm.textColor('white'),
              cm.shadow('sm'),
              cm.transition('all'),
              cm.when({ on: 'disabled' }).opacity(60),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1),
              cm.justifyContent('center'),
            )}
            style={{
              background:
                'linear-gradient(135deg, var(--color-primary-hover), var(--color-gradient-end))',
            }}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              bolt
            </span>
            {quickSaving
              ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
              : t('group.quickAddSubmit', {}, { defaultValue: 'Add equally' })}
          </button>
        </form>
      </section>

      <section data-mol-id="group-expenses" className={cm.stack(4)}>
        <header className={cm.flex({ align: 'baseline', justify: 'between' })}>
          <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
            {t('group.expenses', {}, { defaultValue: 'Expenses' })}
          </h2>
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'group.expenseCount',
              { count: expenses.length },
              { defaultValue: '{{count}} expenses' },
            )}
          </span>
        </header>
        <div
          className={cm.cn(
            cm.cornerRadius('2xl'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
            cm.overflow('hidden'),
          )}
        >
          <ul className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 40))}>
            {expenses.map((expense) => (
              <li
                key={expense.id}
                data-mol-id={`expense-row-${expense.id}`}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md' }),
                  cm.sp('px', 5),
                  cm.sp('py', 4),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                  cm.transition('colors'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(9),
                    cm.w(9),
                    cm.flexShrink(0),
                    cm.cornerRadius('lg'),
                    cm.bgColor('primary-container'),
                    cm.textColor('on-primary-container'),
                  )}
                  aria-hidden="true"
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>
                    {CATEGORY_ICONS[expense.category] ?? 'receipt_long'}
                  </span>
                </div>
                <div className={cm.cn(cm.flex({ direction: 'col' }), cm.flex1, cm.minW(0))}>
                  <span
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textColor('on-surface'),
                      cm.textTruncate,
                    )}
                  >
                    {expense.description}
                  </span>
                  <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
                    {t(
                      'group.paidBy',
                      { payer: expense.payer_name },
                      { defaultValue: '{{payer}} paid' },
                    )}{' '}
                    · {SPLIT_LABELS[expense.split_method] ?? expense.split_method}
                    {expense.date ? ` · ${expense.date.slice(0, 10)}` : ''}
                  </span>
                </div>
                <span
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.fontWeight('bold'),
                    cm.tabularNumbers,
                    cm.textColor('on-surface'),
                    cm.letterSpacing('tight'),
                    cm.flexShrink(0),
                  )}
                >
                  {formatCents(expense.amount_cents)}
                </span>
                {confirmDeleteId === expense.id ? (
                  <span
                    className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexShrink(0))}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface-variant'),
                        cm.whiteSpace('nowrap'),
                      )}
                    >
                      {t('group.deleteConfirmLabel', {}, { defaultValue: 'Delete?' })}
                    </span>
                    <button
                      type="button"
                      data-mol-id={`btn-confirm-delete-expense-${expense.id}`}
                      disabled={deletingId === expense.id}
                      onClick={() => void handleDeleteExpense(expense.id)}
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.cornerRadius('lg'),
                        cm.bgColor('error'),
                        cm.textColor('on-error'),
                        cm.transition('opacity'),
                        cm.when({ on: 'disabled' }).opacity(60),
                      )}
                    >
                      {deletingId === expense.id
                        ? t('common.deletingEllipsis', {}, { defaultValue: 'Deleting…' })
                        : t('group.deleteConfirm', {}, { defaultValue: 'Yes, delete' })}
                    </button>
                    <button
                      type="button"
                      data-mol-id={`btn-cancel-delete-expense-${expense.id}`}
                      onClick={() => setConfirmDeleteId(null)}
                      aria-label={t(
                        'group.deleteCancel',
                        { description: expense.description },
                        { defaultValue: 'Keep expense {{description}}' },
                      )}
                      className={cm.cn(
                        cm.sp('px', 2),
                        cm.sp('py', 2),
                        cm.cornerRadius('lg'),
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                        cm.transition('colors'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                        aria-hidden="true"
                      >
                        close
                      </span>
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    data-mol-id={`btn-delete-expense-${expense.id}`}
                    onClick={() => setConfirmDeleteId(expense.id)}
                    aria-label={t(
                      'group.deleteExpense',
                      { description: expense.description },
                      { defaultValue: 'Delete expense {{description}}' },
                    )}
                    className={cm.cn(
                      cm.sp('px', 2),
                      cm.sp('py', 2),
                      cm.cornerRadius('lg'),
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).textColor('error'),
                      cm.when({ on: 'hover' }).bgColor('error-container', 40),
                      cm.transition('colors'),
                      cm.flexShrink(0),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}
                      aria-hidden="true"
                    >
                      delete
                    </span>
                  </button>
                )}
              </li>
            ))}
          </ul>
          {expenses.length === 0 ? (
            <div
              className={cm.cn(
                cm.sp('p', 6),
                cm.textCenter,
                cm.textSize('sm'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t(
                'group.expensesEmpty',
                {},
                { defaultValue: 'No expenses yet — add the first one above.' },
              )}
            </div>
          ) : null}
        </div>
      </section>

      {/* Group Audit Trail — Stitch's event log, driven by the real
          per-group activity feed. */}
      <section
        data-mol-id="group-audit-trail"
        className={cm.cn(
          cm.sp('p', 6),
          cm.cornerRadius('2xl'),
          cm.bgColor('surface'),
          cm.borderWidth(),
          cm.borderColor('outline-variant', undefined, 40),
          cm.stack(4),
        )}
      >
        <h2
          className={cm.cn(
            cm.textSize('base'),
            cm.fontWeight('bold'),
            cm.flex({ align: 'center', gap: 2 }),
          )}
        >
          <span
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.h(8),
              cm.w(8),
              cm.cornerRadius('lg'),
              cm.bgColor('surface-container-high'),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>history</span>
          </span>
          {t('group.auditTitle', {}, { defaultValue: 'Group Audit Trail' })}
        </h2>
        {auditTrail.length > 0 ? (
          <ol className={cm.stack(2)}>
            {auditTrail.map((row) => (
              <li
                key={row.id}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md' }),
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface-container-low'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(7),
                    cm.w(7),
                    cm.flexShrink(0),
                    cm.cornerRadius('full'),
                    cm.bgColor('primary-container', 50),
                    cm.textColor('on-primary-container'),
                  )}
                  aria-hidden="true"
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>
                    {AUDIT_ICONS[row.kind] ?? 'info'}
                  </span>
                </span>
                <span
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface'),
                    cm.flex1,
                    cm.minW(0),
                  )}
                >
                  {auditLine(row, t)}
                </span>
                <time
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.textColor('on-surface-variant'),
                    cm.flexShrink(0),
                    cm.tabularNumbers,
                  )}
                >
                  {row.created_at ? formatDate(row.created_at) : ''}
                </time>
              </li>
            ))}
          </ol>
        ) : (
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'group.auditEmpty',
              {},
              { defaultValue: 'Every expense, member change, and settlement is logged here.' },
            )}
          </p>
        )}
      </section>
    </div>
  )
}
