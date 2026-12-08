/**
 * Retailer comparison table — divide-y rows of retailer logos + price +
 * stock pill + a "Visit store" outline button. The lowest-price row gets
 * a primary left border + best_price_light background + "BEST" pill so
 * the eye lands there immediately.
 *
 * Translated from personal-finance/AccountRecentTransactions.tsx (the
 * editorial-table treatment — divide-y rows, uppercase 10px headers, hover
 * row tint) plus the DESIGN.md spec for "Price Comparison Table" (best-price
 * row left-border / best-price-light background / right-aligned bold price /
 * shipping subtext).
 */
import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { fmtUsd } from '../lib/unwrap.js'

export interface RetailerPriceRow {
  id: string
  retailer: string
  /** Material symbol glyph for this retailer (use building/storefront fallback). */
  glyph?: string
  price_cents: number
  shipping_cents: number
  in_stock: boolean
  url: string
  /** True for the row that has the lowest total. */
  is_best?: boolean
  /** Optional rating 1-5. */
  rating?: number
}

export interface RetailerPriceTableProps {
  rows: RetailerPriceRow[]
  /** Heading shown above the table; pass null to suppress. */
  heading?: string | null
  /** Eyebrow above the heading. */
  eyebrow?: string
}

export function RetailerPriceTable({ rows, heading, eyebrow }: RetailerPriceTableProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <section
      data-mol-id="retailer-price-table"
      className={cm.cn(
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 30),
        cm.shadow('sm'),
        cm.overflow('hidden'),
      )}
    >
      {(eyebrow || heading) && (
        <header
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 5),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 40),
          )}
        >
          {eyebrow && (
            <p
              className={cm.cn(
                cm.textSize({ px: 10 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary'),
              )}
            >
              {eyebrow}
            </p>
          )}
          {heading && (
            <h2
              className={cm.cn(
                cm.sp('mt', 1),
                cm.textSize('xl'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {heading}
            </h2>
          )}
        </header>
      )}
      <div className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant', 30))}>
        <div
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 3),
            cm.flex({ align: 'center' }),
            cm.textSize('xs'),
            cm.textSize({ px: 10 }),
            cm.fontWeight('black'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
            cm.bgColor('surface-container-low'),
          )}
        >
          <span className={cm.cn(cm.flexFactor(1))}>
            {t('retailerPriceTable.retailer', {}, { defaultValue: 'Retailer' })}
          </span>
          <span
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('block'),
              cm.w(28),
              cm.textAlign('right'),
            )}
          >
            {t('retailerPriceTable.shipping', {}, { defaultValue: 'Shipping' })}
          </span>
          <span className={cm.cn(cm.w(28), cm.textAlign('right'))}>
            {t('nav.total', {}, { defaultValue: 'Total' })}
          </span>
          <span className={cm.cn(cm.w(28))} />
        </div>
        {rows.map((row) => {
          const total = row.price_cents + row.shipping_cents
          const isBest = !!row.is_best
          return (
            <div
              key={row.id}
              className={cm.cn(
                cm.sp('px', 6),
                cm.sp('py', 4),
                cm.flex({ align: 'center' }),
                cm.transition('colors'),
                isBest
                  ? cm.cn(
                      cm.bgColor('primary', 5),
                      cm.borderWidth(4, 'left'),
                      cm.borderColor('primary'),
                    )
                  : cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              )}
            >
              <div
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.flexFactor(1),
                  cm.minW(0),
                )}
              >
                <span
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(9),
                    cm.w(9),
                    cm.flexShrink(0),
                    cm.cornerRadius('lg'),
                    isBest
                      ? cm.cn(cm.bgColor('primary', 15), cm.textColor('primary'))
                      : cm.cn(cm.bgColor('surface-container'), cm.textColor('on-surface-variant')),
                  )}
                  aria-hidden="true"
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>
                    {row.glyph ?? 'storefront'}
                  </span>
                </span>
                <div className={cm.cn(cm.minW(0))}>
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.fontWeight('semibold'),
                      cm.textTruncate,
                      cm.textColor('on-surface'),
                    )}
                  >
                    {row.retailer}
                  </p>
                  <p className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.textSize('xs'))}>
                    {row.in_stock ? (
                      <span
                        className={cm.cn(
                          cm.textColor('secondary'),
                          cm.fontWeight('bold'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                        )}
                      >
                        {t('retailerPriceTable.inStock', {}, { defaultValue: 'In stock' })}
                      </span>
                    ) : (
                      <span
                        className={cm.cn(
                          cm.textColor('on-surface-variant'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                        )}
                      >
                        {t('retailerPriceTable.outOfStock', {}, { defaultValue: 'Out of stock' })}
                      </span>
                    )}
                    {isBest && (
                      <span
                        className={cm.cn(
                          cm.sp('px', 2),
                          cm.sp('py', 0),
                          cm.cornerRadius('full'),
                          cm.bgColor('primary'),
                          cm.textColor('on-primary'),
                          cm.fontWeight('black'),
                          cm.textTransform('uppercase'),
                          cm.letterSpacing('wider'),
                        )}
                      >
                        {t('retailerPriceTable.best', {}, { defaultValue: 'Best' })}
                      </span>
                    )}
                    {row.rating !== undefined && (
                      <span
                        className={cm.cn(
                          cm.flex({ align: 'center', gap: 'xs' }),
                          cm.textColor('on-surface-variant'),
                        )}
                      >
                        <span
                          className={cm.cn(
                            cm.iconGlyphFont,
                            cm.textSize('sm'),
                            cm.textColor('tertiary'),
                          )}
                          aria-hidden="true"
                          style={{ fontVariationSettings: "'FILL' 1" }}
                        >
                          star
                        </span>
                        {row.rating.toFixed(1)}
                      </span>
                    )}
                  </p>
                </div>
              </div>
              <span
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.display('hidden'),
                  cm.when({ from: 'sm' }).display('block'),
                  cm.w(28),
                  cm.textAlign('right'),
                  cm.tabularNumbers,
                  cm.textColor('on-surface-variant'),
                )}
              >
                {row.shipping_cents === 0
                  ? t('nav.free', {}, { defaultValue: 'Free' })
                  : fmtUsd(row.shipping_cents)}
              </span>
              <span
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.fontWeight('extrabold'),
                  cm.w(28),
                  cm.textAlign('right'),
                  cm.tabularNumbers,
                  isBest ? cm.textColor('primary') : cm.textColor('on-surface'),
                )}
              >
                {fmtUsd(total)}
              </span>
              <a
                href={row.url}
                target="_blank"
                rel="noopener noreferrer"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 2),
                  cm.textSize('xs'),
                  cm.fontWeight('bold'),
                  cm.display('hidden'),
                  cm.when({ from: 'sm' }).display('flex'),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.sp('ml', 3),
                  cm.cornerRadius('full'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('wider'),
                  cm.transition('colors'),
                  isBest
                    ? cm.cn(
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.when({ on: 'hover' }).opacity(90),
                      )
                    : cm.cn(
                        cm.borderWidth(),
                        cm.borderColor('outline-variant'),
                        cm.textColor('on-surface'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      ),
                )}
              >
                {t('retailerPriceTable.visit', {}, { defaultValue: 'Visit' })}
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
                  open_in_new
                </span>
              </a>
            </div>
          )
        })}
      </div>
    </section>
  )
}
