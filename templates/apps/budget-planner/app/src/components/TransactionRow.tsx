/**
 * Editorial transaction row — payee + category pill + account meta + amount.
 * Inflows render in success, outflows in on-surface, transfers in transfer
 * (purple) per Coffer's DESIGN.md semantic palette. Tabular-num amounts.
 *
 * Translated from personal-finance's ActivityRow + AccountRecentTransactions
 * — kept the round avatar, category-pill chip, and meta-line treatment.
 */

import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { formatMoney, getCurrency } from '../lib/format.js'

export interface TransactionRecord {
  id: string
  posted_at: string
  payee: string
  category: string
  account_name: string
  amount_cents: number
  memo?: string
  cleared?: boolean
}

interface TransactionRowProps {
  tx: TransactionRecord
  showAccount?: boolean
}

function fmt(cents: number): string {
  return formatMoney(cents, getCurrency(), { signed: true })
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function categoryTone(category: string): { pill: string; avatar: string; icon: string } {
  const cm = getClassMap()
  if (category === 'Income')
    return {
      pill: cm.cn(cm.bgColor('success', 15), cm.textColor('success')),
      avatar: cm.cn(cm.bgColor('success', 10), cm.textColor('success')),
      icon: 'south_west',
    }
  if (category === 'Transfer')
    return {
      pill: cm.cn(cm.bgColor('primary', 15), cm.textColor('primary')),
      avatar: cm.cn(cm.bgColor('primary', 10), cm.textColor('primary')),
      icon: 'swap_horiz',
    }
  if (category === 'Payment')
    return {
      pill: cm.cn(cm.bgColor('secondary', 15), cm.textColor('secondary')),
      avatar: cm.cn(cm.bgColor('secondary', 10), cm.textColor('secondary')),
      icon: 'credit_card',
    }
  return {
    pill: cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant')),
    avatar: cm.cn(cm.bgColor('primary', 10), cm.textColor('primary')),
    icon: 'shopping_bag',
  }
}

export function TransactionRow({ tx, showAccount = true }: TransactionRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const tone = categoryTone(tx.category)
  const isInflow = tx.amount_cents > 0
  const amountColor =
    tx.category === 'Transfer'
      ? cm.textColor('primary')
      : isInflow
        ? cm.textColor('success')
        : cm.textColor('on-surface')

  return (
    <Link
      to={`/transactions/${tx.id}`}
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
        cm.sp('px', 4),
        cm.sp('py', 3),
        cm.cornerRadius('xl'),
        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
        cm.transition('colors'),
        'group',
      )}
      data-mol-id={`transaction-row-${tx.id}`}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.minW(0), cm.flexFactor(1))}>
        <span
          className={cm.cn(
            cm.w(10),
            cm.h(10),
            cm.roundedFull,
            cm.flex({ align: 'center', justify: 'center' }),
            cm.flexShrink(0),
            tone.avatar,
          )}
          aria-hidden="true"
        >
          <span className={cm.cn(cm.textSize('base'), 'material-symbols-outlined')}>
            {tone.icon}
          </span>
        </span>
        <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
          <p
            className={cm.cn(
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.textTruncate,
              cm.textColor('on-surface'),
            )}
          >
            {tx.payee}
          </p>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('mt', 0),
              cm.textSize({ px: 11 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            <span
              className={cm.cn(
                cm.sp('px', 2),
                cm.cornerRadius('full'),
                cm.textSize({ px: 10 }),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
                tone.pill,
              )}
            >
              {tx.category}
            </span>
            <span>{fmtDate(tx.posted_at)}</span>
            {showAccount ? <span className={cm.textTruncate}>· {tx.account_name}</span> : null}
            {tx.cleared === false ? (
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.fontWeight('bold'),
                  cm.textColor('warning'),
                )}
              >
                {t('status.pending', {}, { defaultValue: 'Pending' })}
              </span>
            ) : null}
          </div>
        </div>
      </div>
      <span
        className={cm.cn(
          cm.textSize('sm'),
          cm.fontWeight('extrabold'),
          cm.tabularNumbers,
          cm.flexShrink(0),
          amountColor,
        )}
      >
        {fmt(tx.amount_cents)}
      </span>
    </Link>
  )
}
