/** Loaded form fields use the bonded form controller: edit setters mark dirty; fill setters preserve edits. */
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { type TransactionRecord, TransactionRow } from '../components/TransactionRow.js'
import { formatMoney, getCurrency } from '../lib/format.js'
import { unwrapList, unwrapSingle } from '../lib/unwrap.js'

interface Account {
  id: string
  name: string
}
interface Category {
  id: string
  name: string
}

function fmt(cents: number, opts?: { sign?: boolean }): string {
  return formatMoney(cents, getCurrency(), { signed: opts?.sign })
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

function isoForInput(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10)
}

export function TransactionDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { id } = useParams<{ id: string }>()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [tx, setTx] = useState<TransactionRecord | null>(null)
  const [related, setRelated] = useState<TransactionRecord[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reload, setReload] = useState(0)

  // Editing state
  const [editing, setEditing] = useState(false)
  const [draftPayee, setDraftPayee, fillDraftPayee] = useForm({
    defaultValues: { draftPayee: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify([id]),
  }).asState('draftPayee')
  const [draftAmount, setDraftAmount, fillDraftAmount] = useForm({
    defaultValues: { draftAmount: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify([id]),
  }).asState('draftAmount')
  const [draftDate, setDraftDate, fillDraftDate] = useForm({
    defaultValues: { draftDate: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify([id]),
  }).asState('draftDate')
  const [draftMemo, setDraftMemo, fillDraftMemo] = useForm({
    defaultValues: { draftMemo: '' },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify([id]),
  }).asState('draftMemo')
  const [draftCategory, setDraftCategory, fillDraftCategory] = useForm({
    defaultValues: { draftCategory: '' as string },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify([id]),
  }).asState('draftCategory')
  const [draftCleared, setDraftCleared, fillDraftCleared] = useForm({
    defaultValues: { draftCleared: false },
    resetOptions: { keepDirtyValues: true },
    resetKey: JSON.stringify([id]),
  }).asState('draftCleared')
  const [saving, setSaving] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)

  // Attachments (design's Attachments card) — files picked this session.
  const [attachments, setAttachments] = useState<{ name: string; size: string }[]>([])

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    Promise.all([
      http.get(`/api/transactions/${id}`).catch(() => null),
      http.get('/api/categories').catch(() => null),
      http.get('/api/accounts').catch(() => null),
    ])
      .then(async ([txRes, catRes, accRes]) => {
        if (cancelled) return
        const found = unwrapSingle<TransactionRecord>(txRes)
        setTx(found)
        setCategories(unwrapList<Category>(catRes))
        setAccounts(unwrapList<Account>(accRes))
        if (found) {
          fillDraftPayee(found.payee ?? '')
          fillDraftAmount(((found.amount_cents ?? 0) / 100).toFixed(2))
          fillDraftDate(isoForInput(found.posted_at))
          fillDraftMemo(found.memo ?? '')
          fillDraftCategory((found as { category_id?: string }).category_id ?? '')
          fillDraftCleared(!!found.cleared)
          // Recent at this payee — we still need a list call for related
          const listRes = await http.get(`/api/transactions?limit=200`).catch(() => null)
          if (cancelled) return
          const list = unwrapList<TransactionRecord>(listRes)
          setRelated(
            list.filter((t) => t.id !== id && t.payee && t.payee === found.payee).slice(0, 4),
          )
        }
      })
      .catch(() => {
        if (!cancelled)
          setError(
            t('transactionDetail.loadError', {}, { defaultValue: 'Failed to load transaction.' }),
          )
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [
    http,
    id,
    t,
    reload,
    fillDraftPayee,
    fillDraftAmount,
    fillDraftDate,
    fillDraftMemo,
    fillDraftCategory,
    fillDraftCleared,
  ])

  const accountName = useMemo(() => {
    if (!tx) return ''
    const acc = accounts.find((a) => a.id === (tx as { account_id?: string }).account_id)
    return acc?.name ?? tx.account_name ?? ''
  }, [accounts, tx])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!id || !tx) return
    const dollars = Number(draftAmount)
    if (!Number.isFinite(dollars)) {
      setEditError(
        t('transactionDetail.invalidAmount', {}, { defaultValue: 'Enter a numeric amount.' }),
      )
      return
    }
    setSaving(true)
    setEditError(null)
    try {
      const nextType: 'inflow' | 'outflow' = dollars >= 0 ? 'inflow' : 'outflow'
      await http.put(`/api/transactions/${id}`, {
        payee: draftPayee,
        amount: Math.abs(dollars),
        type: nextType,
        date: draftDate ? new Date(draftDate).toISOString() : undefined,
        memo: draftMemo,
        category_id: draftCategory || null,
        cleared: draftCleared,
      })
      setEditing(false)
      setReload((n) => n + 1)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      setEditError(
        msg ||
          t('transactionDetail.saveError', {}, { defaultValue: 'Could not save transaction.' }),
      )
    } finally {
      setSaving(false)
    }
  }

  async function deleteTx() {
    if (!id) return
    if (
      !confirm(
        t(
          'transactionDetail.confirmDelete',
          {},
          { defaultValue: 'Delete this transaction? This cannot be undone.' },
        ),
      )
    )
      return
    try {
      await http.delete(`/api/transactions/${id}`)
      track({ name: 'transaction.deleted', properties: { transactionId: id } })
      navigate('/transactions')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      setError(msg || t('transactionDetail.deleteError', {}, { defaultValue: 'Could not delete.' }))
    }
  }

  if (loading) {
    return (
      <div className={cm.cn(cm.sp('p', 10), cm.textCenter, cm.textColor('on-surface-variant'))}>
        {t('transactionDetail.loading', {}, { defaultValue: 'Loading transaction…' })}
      </div>
    )
  }
  if (error || !tx) {
    return (
      <div
        className={cm.cn(cm.sp('p', 10), cm.spaceBetween(4, 'vertical'), cm.textAlign('center'))}
      >
        <p className={cm.textColor('on-surface-variant')}>
          {error ?? t('transactionDetail.notFound', {}, { defaultValue: 'Transaction not found.' })}
        </p>
        <Link
          to="/transactions"
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textPrimary,
            cm.when({ on: 'hover' }).textDecoration('underline'),
          )}
        >
          ← {t('transactionDetail.back', {}, { defaultValue: 'Back to transactions' })}
        </Link>
      </div>
    )
  }

  const isInflow = tx.amount_cents > 0

  return (
    <div
      className={cm.cn(
        cm.sp('px', 8),
        cm.sp('py', 8),
        cm.spaceBetween(8, 'vertical'),
        cm.maxW('4xl'),
        cm.sp('mx', 'auto'),
      )}
    >
      <div className={cm.flex({ align: 'center', justify: 'between' })}>
        <Link
          to="/transactions"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('primary'),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn(cm.textSize('base'), 'material-symbols-outlined')}>
            arrow_back
          </span>
          {t('transactionDetail.back', {}, { defaultValue: 'Back to transactions' })}
        </Link>
        <div className={cm.flex({ gap: 'sm' })}>
          {!editing ? (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('semibold'),
                cm.textSize('sm'),
                cm.borderWidth(),
                cm.borderColor('outline'),
                cm.cornerRadius('md'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
              )}
              data-testid="tx-edit"
            >
              {t('common.edit', {}, { defaultValue: 'Edit' })}
            </button>
          ) : null}
          <button
            disabled={!id}
            type="button"
            onClick={() => {
              void deleteTx()
            }}
            className={cm.cn(
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.textColor('error'),
              cm.when({ on: 'hover' }).bgColor('error', 10),
              cm.cornerRadius('md'),
            )}
            data-testid="tx-delete"
          >
            {t('common.delete', {}, { defaultValue: 'Delete' })}
          </button>
        </div>
      </div>

      {editing ? (
        <form
          onSubmit={save}
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.spaceBetween(3, 'vertical'),
          )}
        >
          <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
            {t('transactionDetail.editHeading', {}, { defaultValue: 'Edit transaction' })}
          </h2>
          <div className={cm.grid({ cols: 2, gap: 'md' })}>
            <label className={cm.display('block')}>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.display('block'),
                  cm.sp('mb', 1),
                )}
              >
                {t('transactionDetail.payee', {}, { defaultValue: 'Payee' })}
              </span>
              <input
                value={draftPayee}
                onChange={(e) => setDraftPayee(e.target.value)}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.w('full'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('md'),
                )}
              />
            </label>
            <label className={cm.display('block')}>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.display('block'),
                  cm.sp('mb', 1),
                )}
              >
                {t('transactionDetail.amount', {}, { defaultValue: 'Amount (negative = outflow)' })}
              </span>
              <input
                type="number"
                step="0.01"
                value={draftAmount}
                onChange={(e) => setDraftAmount(e.target.value)}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.w('full'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('md'),
                )}
              />
            </label>
            <label className={cm.display('block')}>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.display('block'),
                  cm.sp('mb', 1),
                )}
              >
                {t('form.date', {}, { defaultValue: 'Date' })}
              </span>
              <input
                type="date"
                value={draftDate}
                onChange={(e) => setDraftDate(e.target.value)}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.w('full'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('md'),
                )}
              />
            </label>
            <label className={cm.display('block')}>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.fontWeight('medium'),
                  cm.display('block'),
                  cm.sp('mb', 1),
                )}
              >
                {t('form.category', {}, { defaultValue: 'Category' })}
              </span>
              <select
                value={draftCategory}
                onChange={(e) => setDraftCategory(e.target.value)}
                className={cm.cn(
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.w('full'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('md'),
                )}
              >
                <option value="">
                  — {t('transactionDetail.uncategorized', {}, { defaultValue: 'Uncategorized' })} —
                </option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className={cm.display('block')}>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.display('block'),
                cm.sp('mb', 1),
              )}
            >
              {t('transactionDetail.memo', {}, { defaultValue: 'Memo' })}
            </span>
            <input
              value={draftMemo}
              onChange={(e) => setDraftMemo(e.target.value)}
              className={cm.cn(
                cm.sp('px', 3),
                cm.sp('py', 2),
                cm.w('full'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.cornerRadius('md'),
              )}
            />
          </label>
          <label className={cm.flex({ align: 'center', gap: 'sm' })}>
            <input
              type="checkbox"
              checked={draftCleared}
              onChange={(e) => setDraftCleared(e.target.checked)}
            />
            <span className={cm.textSize('sm')}>
              {t('transactionDetail.markCleared', {}, { defaultValue: 'Cleared' })}
            </span>
          </label>
          {editError ? (
            <p role="alert" className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>
              {editError}
            </p>
          ) : null}
          <div className={cm.cn(cm.flex({ justify: 'end', gap: 'sm' }))}>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.fontWeight('medium'),
                cm.borderWidth(),
                cm.borderColor('outline'),
                cm.cornerRadius('md'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
              )}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
            <button
              type="submit"
              disabled={saving || !id}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.fontWeight('semibold'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('md'),
                cm.when({ on: 'disabled' }).opacity(50),
              )}
              data-testid="tx-save"
            >
              {saving
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('common.saveChanges', {}, { defaultValue: 'Save changes' })}
            </button>
          </div>
        </form>
      ) : (
        <section
          className={cm.cn(
            cm.sp('p', 10),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.cornerRadius({ rem: 2 }),
            cm.textColor('white'),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.zIndex(10),
              cm.spaceBetween(3, 'vertical'),
            )}
          >
            <p
              className={cm.cn(
                cm.fontWeight('extrabold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('white', 70),
              )}
            >
              {tx.category} · {fmtDate(tx.posted_at)}
            </p>
            <h1
              className={cm.cn(
                cm.textSize('4xl'),
                cm.when({ from: 'md' }).textSize('5xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
            >
              {tx.payee}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('5xl'),
                cm.when({ from: 'md' }).textSize('6xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tighter'),
                cm.tabularNumbers,
                cm.textColor('white'),
              )}
            >
              {fmt(tx.amount_cents, { sign: true })}
            </p>
            {tx.memo ? (
              <p
                className={cm.cn(
                  cm.textSize('base'),
                  cm.textColor('white', 85),
                  cm.italic,
                  cm.maxW('2xl'),
                )}
              >
                "{tx.memo}"
              </p>
            ) : null}
          </div>
          <span
            className={cm.cn(
              cm.w(80),
              cm.h(80),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('right', -32),
              cm.offset('bottom', -32),
              cm.bgColor('surface', 10),
              cm.blur('3xl'),
              cm.pointerEvents('none'),
            )}
            aria-hidden="true"
          />
        </section>
      )}

      <section className={cm.grid({ cols: 2, gap: 'md' })}>
        <DetailField
          label={t('settings.account', {}, { defaultValue: 'Account' })}
          value={accountName}
          icon="account_balance"
        />
        <DetailField
          label={t('form.category', {}, { defaultValue: 'Category' })}
          value={tx.category}
          icon="category"
        />
        <DetailField
          label={t('nav.status', {}, { defaultValue: 'Status' })}
          value={
            tx.cleared === false
              ? t('status.pending', {}, { defaultValue: 'Pending' })
              : t('transactionDetail.clearedYes', {}, { defaultValue: 'Cleared' })
          }
          icon={tx.cleared === false ? 'pending' : 'check_circle'}
          tone={tx.cleared === false ? 'warning' : 'success'}
        />
        <DetailField
          label={t('transactionDetail.amountSign', {}, { defaultValue: 'Direction' })}
          value={
            isInflow
              ? t('transactionDetail.inflow', {}, { defaultValue: 'Inflow' })
              : t('transactionDetail.outflow', {}, { defaultValue: 'Outflow' })
          }
          icon={isInflow ? 'south_west' : 'north_east'}
          tone={isInflow ? 'success' : 'neutral'}
        />
      </section>

      {/* Attachments (design's Attachments card): dropzone + picked-file rows.
          Receipts live for this session; a persistence bond can replace the
          local state without touching the layout. */}
      <section
        data-mol-id="tx-attachments"
        className={cm.cn(
          cm.sp('p', 6),
          cm.bgColor('surface-container-lowest'),
          cm.cornerRadius('2xl'),
          cm.shadow('sm'),
        )}
      >
        <h2 className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.sp('mb', 3))}>
          <span
            className={cm.cn(
              cm.sp('p', 1),
              cm.roundedFull,
              cm.flex({ align: 'center', justify: 'center' }),
              cm.bgColor('primary', 10),
              cm.textColor('primary'),
            )}
            aria-hidden="true"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>attach_file</span>
          </span>
          <span className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'))}>
            {t('transactionDetail.attachments', {}, { defaultValue: 'Attachments' })}
          </span>
        </h2>
        <label
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'xs' }),
            cm.sp('p', 4),
            cm.sp('mb', 3),
            cm.borderWidth(2),
            cm.borderStyle('dashed'),
            cm.borderColor('outline-variant'),
            cm.cornerRadius('lg'),
            cm.bgColor('surface-container'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.transition('colors'),
            cm.cursor('pointer'),
          )}
        >
          <span
            className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
            aria-hidden="true"
          >
            cloud_upload
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t(
              'transactionDetail.attachments.dropzone',
              {},
              { defaultValue: 'Click or drag to upload a receipt' },
            )}
          </span>
          <input
            type="file"
            multiple
            className={cm.srOnly}
            data-testid="tx-attachment-input"
            onChange={(e) => {
              const picked = Array.from(e.target.files ?? []).map((f) => ({
                name: f.name,
                size: `${Math.max(0.1, f.size / 1_048_576).toFixed(1)} MB`,
              }))
              setAttachments((prev) => [...prev, ...picked])
              e.target.value = ''
            }}
          />
        </label>
        {attachments.length === 0 ? (
          <p className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
            {t(
              'transactionDetail.attachments.empty',
              {},
              { defaultValue: 'No receipts attached yet.' },
            )}
          </p>
        ) : (
          <ul className={cm.stack(2)}>
            {attachments.map((a, i) => (
              <li
                key={`${a.name}-${i}`}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.sp('p', 2),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.cornerRadius('lg'),
                  cm.bgColor('surface'),
                )}
              >
                <span
                  className={cm.cn(
                    cm.w(10),
                    cm.h(10),
                    cm.cornerRadius('default'),
                    cm.bgColor('primary', 10),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.flexShrink(0),
                  )}
                  aria-hidden="true"
                >
                  <span
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.iconGlyphFont,
                      cm.textColor('primary'),
                    )}
                  >
                    description
                  </span>
                </span>
                <span className={cm.cn(cm.flex1, cm.minW(0))}>
                  <span
                    className={cm.cn(
                      cm.textSize('xs'),
                      cm.fontWeight('medium'),
                      cm.display('block'),
                      cm.textTruncate,
                    )}
                  >
                    {a.name}
                  </span>
                  <span
                    className={cm.cn(cm.textSize({ px: 10 }), cm.textColor('on-surface-variant'))}
                  >
                    {a.size}
                  </span>
                </span>
                <button
                  type="button"
                  aria-label={t(
                    'transactionDetail.attachments.remove',
                    { name: a.name },
                    { defaultValue: 'Remove {{name}}' },
                  )}
                  data-mol-id="tx-attachment-remove"
                  onClick={() => setAttachments((prev) => prev.filter((_, j) => j !== i))}
                  className={cm.cn(
                    cm.sp('p', 1),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('error'),
                  )}
                >
                  <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
                    delete
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {related.length > 0 ? (
        <section
          className={cm.cn(
            cm.sp('p', 6),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
          )}
        >
          <header className={cm.sp('mb', 4)}>
            <p
              className={cm.cn(
                cm.fontWeight('extrabold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {t('transactionDetail.relatedEyebrow', {}, { defaultValue: 'Recent at this payee' })}
            </p>
            <h2 className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mt', 1))}>
              {t(
                'transactionDetail.relatedHeading',
                { payee: tx.payee },
                { defaultValue: 'More from {{payee}}' },
              )}
            </h2>
          </header>
          <ul className={cm.stack(1)}>
            {related.map((r) => (
              <TransactionRow key={r.id} tx={r} />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}

function DetailField({
  label,
  value,
  icon,
  tone = 'neutral',
}: {
  label: string
  value: string
  icon: string
  tone?: 'neutral' | 'success' | 'warning'
}) {
  const cm = getClassMap()
  const toneClasses =
    tone === 'success'
      ? cm.cn(cm.bgColor('success', 10), cm.textColor('success'))
      : tone === 'warning'
        ? cm.cn(cm.bgColor('warning-light'), cm.textColor('warning'))
        : cm.cn(cm.bgColor('primary', 10), cm.textColor('primary'))
  return (
    <div
      className={cm.cn(
        cm.sp('p', 5),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
      )}
    >
      <div className={cm.flex({ align: 'center', gap: 'sm' })}>
        <span
          className={cm.cn(
            cm.w(8),
            cm.h(8),
            cm.roundedFull,
            cm.flex({ align: 'center', justify: 'center' }),
            toneClasses,
          )}
          aria-hidden="true"
        >
          <span className={cm.cn(cm.textSize('base'), 'material-symbols-outlined')}>{icon}</span>
        </span>
        <p
          className={cm.cn(
            cm.fontWeight('extrabold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {label}
        </p>
      </div>
      <p className={cm.cn(cm.textSize('lg'), cm.fontWeight('bold'), cm.sp('mt', 2))}>{value}</p>
    </div>
  )
}
