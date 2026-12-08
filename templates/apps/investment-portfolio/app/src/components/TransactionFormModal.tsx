import { useEffect, useState } from 'react'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface TransactionFormModalProps {
  open: boolean
  onClose: () => void
  onSuccess?: () => void
  defaultSymbol?: string
  defaultKind?: 'buy' | 'sell'
}

export function TransactionFormModal({
  open,
  onClose,
  onSuccess,
  defaultSymbol = '',
  defaultKind = 'buy',
}: TransactionFormModalProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const fields = useForm<{
    kind: 'buy' | 'sell'
    symbol: string
    shares: string
    price: string
    fees: string
    account: string
  }>({
    defaultValues: {
      kind: defaultKind,
      symbol: defaultSymbol,
      shares: '',
      price: '',
      fees: '',
      account: '',
    },
    values: { kind: defaultKind, symbol: defaultSymbol },
    resetKey: open,
  })
  const [kind, setKind] = fields.asState('kind')
  const [symbol, setSymbol] = fields.asState('symbol')
  const [shares, setShares] = fields.asState('shares')
  const [price, setPrice] = fields.asState('price')
  const [fees, setFees] = fields.asState('fees')
  const [account, setAccount] = fields.asState('account')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    const sharesNum = Number(shares)
    const priceNum = Number(price)
    const feesNum = fees ? Number(fees) : 0
    if (!symbol.trim()) {
      setError(t('tx.errSymbol', {}, { defaultValue: 'Symbol is required.' }))
      return
    }
    if (!Number.isFinite(sharesNum) || sharesNum <= 0) {
      setError(t('tx.errShares', {}, { defaultValue: 'Shares must be a positive number.' }))
      return
    }
    if (!Number.isFinite(priceNum) || priceNum <= 0) {
      setError(t('tx.errPrice', {}, { defaultValue: 'Price must be a positive number.' }))
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      await http.post('/api/transactions', {
        symbol: symbol.trim().toUpperCase(),
        kind,
        shares: sharesNum,
        price_per_share: priceNum,
        fees: feesNum,
        account: account.trim() || undefined,
      })
      void track({
        name: 'transaction.logged',
        properties: { symbol: symbol.trim().toUpperCase(), kind, shares: sharesNum },
      })
      onSuccess?.()
      onClose()
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setError(msg || t('tx.errGeneric', {}, { defaultValue: 'Could not save transaction.' }))
    } finally {
      setSubmitting(false)
    }
  }

  if (!open) return null

  return (
    <div
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.sp('p', 4),
        cm.position('fixed'),
        cm.inset(0),
        cm.zIndex(100),
        cm.bgColor('foreground', 40),
        cm.backdropBlur('sm'),
      )}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tx-modal-title"
        className={cm.cn(cm.w('full'), cm.maxW('md'))}
      >
        <form
          onSubmit={handleSubmit}
          className={cm.cn(
            cm.w('full'),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('2xl'),
            cm.overflow('hidden'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          <header
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('px', 6),
              cm.sp('py', 5),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant'),
            )}
          >
            <h3 id="tx-modal-title" className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'))}>
              {t(
                `tx.modal.${kind}Title`,
                {},
                {
                  defaultValue: kind === 'buy' ? 'Record buy' : 'Record sell',
                },
              )}
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label={t('common.close', {}, { defaultValue: 'Close' })}
              className={cm.cn(
                cm.sp('p', 2),
                cm.cornerRadius('md'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
              )}
            >
              <span className="material-symbols-outlined" aria-hidden="true">
                close
              </span>
            </button>
          </header>

          <div className={cm.cn(cm.sp('p', 6), cm.spaceBetween(4, 'vertical'))}>
            <div className={cm.cn(cm.flex({ gap: 'sm' }))}>
              {(['buy', 'sell'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontWeight('semibold'),
                    cm.textSize('sm'),
                    cm.cornerRadius('md'),
                    cm.borderWidth(),
                    kind === k
                      ? k === 'buy'
                        ? cm.cn(
                            cm.bgColor('success', 15),
                            cm.textColor('success'),
                            cm.borderColor('success', undefined, 40),
                          )
                        : cm.cn(
                            cm.bgColor('error', 15),
                            cm.textColor('error'),
                            cm.borderColor('error', undefined, 40),
                          )
                      : cm.cn(
                          cm.borderColor('outline-variant'),
                          cm.textColor('on-surface-variant'),
                          cm.when({ on: 'hover' }).bgColor('surface-container'),
                        ),
                  )}
                >
                  {t(`tx.modal.${k}`, {}, { defaultValue: k === 'buy' ? 'Buy' : 'Sell' })}
                </button>
              ))}
            </div>

            <Field
              label={t('tx.modal.symbol', {}, { defaultValue: 'Symbol' })}
              value={symbol}
              onChange={setSymbol}
              placeholder="AAPL"
              readOnly={Boolean(defaultSymbol)}
              uppercase
            />
            <div className={cm.grid({ cols: 2, gap: 'sm' })}>
              <Field
                label={t('tx.modal.shares', {}, { defaultValue: 'Shares' })}
                type="number"
                value={shares}
                onChange={setShares}
                placeholder="10"
              />
              <Field
                label={t('tx.modal.price', {}, { defaultValue: 'Price per share ($)' })}
                type="number"
                value={price}
                onChange={setPrice}
                placeholder="213.80"
              />
            </div>
            <div className={cm.grid({ cols: 2, gap: 'sm' })}>
              <Field
                label={t('tx.modal.fees', {}, { defaultValue: 'Fees ($)' })}
                type="number"
                value={fees}
                onChange={setFees}
                placeholder="0.00"
              />
              <Field
                label={t('settings.account', {}, { defaultValue: 'Account' })}
                value={account}
                onChange={setAccount}
                placeholder="Fidelity"
              />
            </div>

            {error ? (
              <p className={cm.cn(cm.textSize('sm'), cm.textColor('error'))}>{error}</p>
            ) : null}
          </div>

          <footer
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'end', gap: 'sm' }),
              cm.sp('px', 6),
              cm.sp('py', 4),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface-container', 40),
            )}
          >
            <button
              type="button"
              onClick={onClose}
              className={cm.cn(
                cm.sp('px', 4),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              )}
            >
              {t('common.cancel', {}, { defaultValue: 'Cancel' })}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={cm.cn(
                cm.sp('px', 5),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('md'),
                cm.when({ on: 'disabled' }).opacity(50),
                cm.when({ on: 'disabled' }).cursor('not-allowed'),
              )}
            >
              {submitting
                ? t('common.savingEllipsis', {}, { defaultValue: 'Saving…' })
                : t('tx.modal.save', {}, { defaultValue: 'Save transaction' })}
            </button>
          </footer>
        </form>
      </div>
    </div>
  )
}

interface FieldProps {
  label: string
  value: string
  onChange: (v: string) => void
  type?: 'text' | 'number' | 'email'
  placeholder?: string
  readOnly?: boolean
  uppercase?: boolean
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  readOnly,
  uppercase,
}: FieldProps) {
  const cm = getClassMap()
  return (
    <label className={cm.display('block')}>
      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.display('block'),
          cm.sp('mb', 1),
          cm.textColor('on-surface-variant'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wide'),
        )}
      >
        {label}
      </span>
      <input
        type={type}
        value={value}
        readOnly={readOnly}
        placeholder={placeholder}
        onChange={(e) => onChange(uppercase ? e.target.value.toUpperCase() : e.target.value)}
        className={cm.cn(
          cm.sp('px', 3),
          cm.sp('py', 2),
          cm.w('full'),
          cm.borderWidth(),
          cm.borderColor('outline-variant'),
          cm.cornerRadius('md'),
          cm.bgColor('surface-container-lowest'),
          readOnly
            ? cm.cn(cm.opacity(70), cm.cursor('not-allowed'))
            : cm.cn(
                cm.when({ on: 'focus' }).ring(2),
                cm.when({ on: 'focus' }).ringColor('primary', 20),
                cm.outline('none'),
              ),
        )}
        step={type === 'number' ? 'any' : undefined}
        min={type === 'number' ? 0 : undefined}
      />
    </label>
  )
}
