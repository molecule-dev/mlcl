import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Editorial expense row — category icon chip, merchant + date stack, category
 * pill, amount right-aligned tabular-nums, dashed-border receipt thumbnail.
 *
 * Translated from personal-finance's TransactionRow / AccountRecentTransactions
 * editorial list pattern. DESIGN.md "Expense Row" + "Receipt Thumbnail" specs
 * are honoured (8px radius thumbnail, dashed fallback for missing receipt).
 */
export interface ExpenseRowItem {
  id: string
  merchant: string
  category: string
  date: string
  amountCents: number
  receiptUrl?: string | null
  status?: string
}

interface ExpenseRowProps {
  item: ExpenseRowItem
  onSelect?: (id: string) => void
}

const CATEGORY_ICON: Record<string, string> = {
  meals: 'restaurant',
  travel: 'flight',
  lodging: 'hotel',
  transport: 'directions_car',
  supplies: 'inventory_2',
  software: 'memory',
  entertainment: 'theater_comedy',
  other: 'receipt_long',
}

const formatUsd = (cents: number): string =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(cents / 100)

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

export function ExpenseRow({ item, onSelect }: ExpenseRowProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const icon = CATEGORY_ICON[item.category.toLowerCase()] ?? 'receipt_long'
  const Tag: 'button' | 'div' = onSelect ? 'button' : 'div'

  return (
    <Tag
      data-mol-id={`expense-row-${item.id}`}
      type={onSelect ? 'button' : undefined}
      onClick={onSelect ? () => onSelect(item.id) : undefined}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'md' }),
        cm.sp('px', 4),
        cm.sp('py', 3),
        cm.w('full'),
        cm.textAlign('left'),
        cm.cornerRadius('xl'),
        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
        cm.transition('colors'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.h(10),
          cm.w(10),
          cm.flexShrink(0),
          cm.cornerRadius('lg'),
          cm.bgColor('primary-container'),
          cm.textColor('on-primary-container'),
        )}
        aria-hidden="true"
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))}>{icon}</span>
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
          {item.merchant}
        </span>
        <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}>
          {formatDate(item.date)} ·{' '}
          {t(
            `expenseRow.category.${item.category.toLowerCase()}`,
            {},
            { defaultValue: item.category },
          )}
        </span>
      </div>

      <div
        className={cm.cn(
          cm.h(12),
          cm.w(12),
          cm.flexShrink(0),
          cm.cornerRadius('lg'),
          cm.overflow('hidden'),
          item.receiptUrl
            ? cm.cn(cm.borderWidth(), cm.borderColor('outline-variant'))
            : cm.cn(
                cm.borderWidth(2),
                cm.borderStyle('dashed'),
                cm.borderColor('outline-variant', undefined, 60),
                cm.display('flex'),
                cm.alignItems('center'),
                cm.justifyContent('center'),
              ),
        )}
        aria-hidden="true"
      >
        {item.receiptUrl ? (
          <img
            src={item.receiptUrl}
            alt=""
            className={cm.cn(cm.h('full'), cm.w('full'), cm.objectFit('cover'))}
            loading="lazy"
          />
        ) : (
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('base'),
              cm.textColor('on-surface-variant'),
            )}
          >
            receipt_long
          </span>
        )}
      </div>

      <span
        className={cm.cn(
          cm.textSize('base'),
          cm.fontWeight('bold'),
          cm.tabularNumbers,
          cm.textColor('on-surface'),
          cm.letterSpacing('tight'),
          cm.whiteSpace('nowrap'),
        )}
      >
        {formatUsd(item.amountCents)}
      </span>
    </Tag>
  )
}

export default ExpenseRow
