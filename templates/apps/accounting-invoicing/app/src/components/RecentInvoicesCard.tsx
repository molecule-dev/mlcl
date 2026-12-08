/**
 * Editorial activity feed — recent invoices with status pill, icon chip,
 * customer + due date meta, tabular amount on the right. Search filter
 * along the heading.
 *
 * Translated from personal-finance's AccountRecentTransactions.tsx
 * (icon-chip + meta + right-aligned amount + status pill at end).
 */
import { useState } from 'react'
import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export interface RecentInvoiceItem {
  id: string
  number: string
  customer_name: string
  due_date: string
  amount_cents: number
  status: 'draft' | 'sent' | 'paid' | 'overdue' | 'void'
}

export interface RecentInvoicesCardProps {
  invoices: RecentInvoiceItem[]
}

const STATUS_ICON: Record<RecentInvoiceItem['status'], string> = {
  draft: 'edit_note',
  sent: 'send',
  paid: 'task_alt',
  overdue: 'schedule',
  void: 'block',
}

const STATUS_TONE: Record<RecentInvoiceItem['status'], { bg: string; text: string }> = {
  draft: {
    get bg() {
      return getClassMap().bgColor('surface-container')
    },
    get text() {
      return getClassMap().textColor('on-surface-variant')
    },
  },
  sent: {
    get bg() {
      return getClassMap().bgColor('info', 15)
    },
    get text() {
      return getClassMap().textColor('info')
    },
  },
  paid: {
    get bg() {
      return getClassMap().bgColor('success', 15)
    },
    get text() {
      return getClassMap().textColor('success')
    },
  },
  overdue: {
    get bg() {
      return getClassMap().bgColor('error', 15)
    },
    get text() {
      return getClassMap().textColor('error')
    },
  },
  void: {
    get bg() {
      return getClassMap().bgColor('surface-container')
    },
    get text() {
      return getClassMap().textColor('on-surface-variant')
    },
  },
}

function fmtUsd(cents: number): string {
  return `$${(cents / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function RecentInvoicesCard({ invoices }: RecentInvoicesCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const [search, setSearch] = useState('')

  const filtered = search
    ? invoices.filter(
        (inv) =>
          inv.number.toLowerCase().includes(search.toLowerCase()) ||
          inv.customer_name.toLowerCase().includes(search.toLowerCase()),
      )
    : invoices

  return (
    <section
      className={cm.cn(
        cm.sp('p', 8),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius({ rem: 2 }),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
          cm.flexWrap('wrap'),
          cm.sp('mb', 6),
        )}
      >
        <div>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.2 }),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('recentInvoicesCard.eyebrow', {}, { defaultValue: 'Accounts receivable' })}
          </p>
          <h3
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('bold'),
              cm.sp('mt', 1),
              cm.textColor('on-surface'),
            )}
          >
            {t('recentInvoicesCard.title', {}, { defaultValue: 'Recent transactions' })}
          </h3>
        </div>
        {/* Max-w keeps the desktop 16rem footprint; w-full stops the fixed
            width clipping past the viewport at 390px. */}
        <div className={cm.cn(cm.position('relative'), cm.w('full'), cm.maxW(64))}>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('on-surface-variant'),
            )}
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={t(
              'recentInvoicesCard.searchAriaLabel',
              {},
              { defaultValue: 'Search invoices' },
            )}
            placeholder={t(
              'recentInvoicesCard.searchPlaceholder',
              {},
              { defaultValue: 'Search invoices…' },
            )}
            className={cm.cn(
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.roundedFull,
              cm.w('full'),
              cm.bgColor('surface-container'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 30),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
            )}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className={cm.cn(cm.sp('py', 12), cm.textCenter, cm.textColor('on-surface-variant'))}>
          {t('recentInvoicesCard.empty', {}, { defaultValue: 'No invoices match.' })}
        </p>
      ) : (
        <ul className={cm.cn(cm.spaceBetween(3, 'vertical'))}>
          {filtered.map((inv) => {
            const tone = STATUS_TONE[inv.status]
            const icon = STATUS_ICON[inv.status]
            const isPositive = inv.status === 'paid'
            return (
              <li key={inv.id}>
                <Link
                  to={`/invoices/${inv.id}`}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'between' }),
                    cm.sp('p', 4),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                    cm.when({ on: 'hover' }).shadow('sm'),
                    cm.when({ on: 'hover' }).shadowColor('on-surface', 5),
                    cm.transition('all'),
                    'group',
                  )}
                >
                  <div className={cm.flex({ align: 'center', gap: 'md' })}>
                    <div
                      className={cm.cn(
                        cm.w(11),
                        cm.h(11),
                        cm.cornerRadius('xl'),
                        cm.flex({ align: 'center', justify: 'center' }),
                        tone.bg,
                        tone.text,
                      )}
                      aria-hidden="true"
                    >
                      <span className="material-symbols-outlined">{icon}</span>
                    </div>
                    <div className={cm.cn(cm.minW(0))}>
                      <p
                        className={cm.cn(
                          cm.fontWeight('bold'),
                          cm.textColor('on-surface'),
                          cm.textTruncate,
                        )}
                      >
                        {inv.number}
                        <span
                          className={cm.cn(
                            cm.fontWeight('normal'),
                            cm.sp('ml', 2),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          · {inv.customer_name}
                        </span>
                      </p>
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.sp('mt', 0),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        {t(
                          'recentInvoicesCard.dueMeta',
                          { date: fmtDate(inv.due_date) },
                          { defaultValue: 'Due {{date}}' },
                        )}
                      </p>
                    </div>
                  </div>
                  <div className={cm.flex({ align: 'center', gap: 'md' })}>
                    <span
                      className={cm.cn(
                        cm.sp('px', 3),
                        cm.sp('py', 1),
                        cm.textSize('xs'),
                        cm.fontWeight('bold'),
                        cm.roundedFull,
                        cm.textTransform('uppercase'),
                        cm.letterSpacing('widest'),
                        tone.bg,
                        tone.text,
                      )}
                    >
                      {inv.status}
                    </span>
                    <span
                      className={cm.cn(
                        cm.fontWeight('bold'),
                        cm.tabularNumbers,
                        isPositive ? cm.textColor('success') : cm.textColor('on-surface'),
                      )}
                    >
                      {fmtUsd(inv.amount_cents)}
                    </span>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      <Link
        to="/invoices"
        className={cm.cn(
          cm.display('block'),
          cm.w('full'),
          cm.sp('mt', 6),
          cm.sp('py', 3),
          cm.textSize('sm'),
          cm.fontWeight('bold'),
          cm.textAlign('center'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).textColor('primary'),
          cm.transition('colors'),
        )}
      >
        {t('recentInvoicesCard.viewAll', {}, { defaultValue: 'View all invoices →' })}
      </Link>
    </section>
  )
}

export default RecentInvoicesCard
