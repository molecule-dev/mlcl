import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Pick list line item — DESIGN.md "Pick List Item" component.
 *
 * Big tap targets for warehouse operators. 24px rounded checkbox, mono SKU,
 * mono bin-location chip, primary tabular quantity, and a subtle teal
 * background tint when checked. Use inside a `divide-y` list within a card.
 *
 * Bespoke signature component for the warehouse-fulfillment app — there is
 * no direct analogue in the polished cluster, so the pattern is built from
 * DESIGN.md spec + the bin-tag/SKU display tokens defined in theme.css.
 */

export interface PickListEntry {
  id: string
  sku: string
  productName: string
  bin: string
  quantityRequested: number
  quantityPicked: number
}

interface PickListItemProps {
  entry: PickListEntry
  onToggle?: (entry: PickListEntry) => void
  disabled?: boolean
}

export function PickListItem({ entry, onToggle, disabled }: PickListItemProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const complete = entry.quantityPicked >= entry.quantityRequested
  const partial = entry.quantityPicked > 0 && !complete
  const accent = complete
    ? 'var(--color-stock-in)'
    : partial
      ? 'var(--color-order-picking)'
      : 'var(--color-priority-standard)'

  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'md' }),
        cm.sp('px', 4),
        cm.sp('py', 4),
        cm.transition('colors'),
        complete
          ? cm.bgColor('secondary', 5)
          : cm.when({ on: 'hover' }).bgColor('background-secondary'),
      )}
    >
      <button
        type="button"
        onClick={() => onToggle?.(entry)}
        disabled={disabled}
        aria-pressed={complete}
        aria-label={t(
          'pickListItem.toggleAria',
          { sku: entry.sku },
          { defaultValue: 'Toggle pick for {{sku}}' },
        )}
        className={cm.cn(
          cm.display('inline-flex'),
          cm.h(7),
          cm.w(7),
          cm.flexShrink(0),
          cm.cornerRadius('md'),
          cm.borderWidth(2),
          cm.transition('colors'),
          cm.flex({ align: 'center', justify: 'center' }),
          cm.when({ on: 'disabled' }).opacity(50),
        )}
        style={{
          borderColor: accent,
          backgroundColor: complete ? accent : 'transparent',
          color: complete ? 'white' : accent,
        }}
      >
        {complete && (
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} data-icon="check">
            check
          </span>
        )}
        {partial && !complete && (
          <span
            className={cm.cn(cm.h(2.5), cm.w(2.5), cm.cornerRadius('sm'))}
            style={{ backgroundColor: accent }}
          />
        )}
      </button>

      <div className={cm.cn(cm.minW(0), cm.flexFactor(1), cm.stack(1))}>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.minW(0),
            cm.flexWrap('wrap'),
          )}
        >
          <span
            className={cm.cn(
              cm.fontFamily('mono'),
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.letterSpacing('wider'),
            )}
            style={{ color: 'var(--color-sku)' }}
          >
            {entry.sku}
          </span>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('semibold'),
              cm.textTruncate,
              cm.textColor('on-surface'),
            )}
          >
            {entry.productName}
          </span>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}>
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.fontFamily('mono'),
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.letterSpacing({ em: 0.08 }),
              cm.cornerRadius('default'),
              cm.sp('px', 2),
              cm.sp('py', 0),
            )}
            style={{
              backgroundColor: 'var(--color-background-secondary)',
              color: 'var(--color-text)',
              border: '1px solid var(--color-border)',
            }}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 12 }))}
              style={{ color: 'var(--color-zone)' }}
              data-icon="location_on"
            >
              location_on
            </span>
            {entry.bin}
          </span>
          <span className={cm.cn(cm.textSize({ px: 11 }), cm.textColor('on-surface-variant'))}>
            {t(
              'pickListItem.progress',
              { picked: entry.quantityPicked, total: entry.quantityRequested },
              { defaultValue: 'Picked {{picked}} of {{total}}' },
            )}
          </span>
        </div>
      </div>

      <div className={cm.cn(cm.flexShrink(0), cm.textAlign('right'))}>
        <p
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('extrabold'),
            cm.lineHeight('none'),
            cm.tabularNumbers,
          )}
          style={{ color: complete ? 'var(--color-stock-in)' : 'var(--color-text)' }}
        >
          {entry.quantityRequested}
        </p>
        <p
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('pickListItem.qty', {}, { defaultValue: 'Qty' })}
        </p>
      </div>
    </div>
  )
}

export default PickListItem
