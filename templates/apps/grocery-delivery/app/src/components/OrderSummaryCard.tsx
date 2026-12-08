import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface CartLine {
  name: string
  qty: number
  price_cents: number
}

interface OrderSummaryCardProps {
  itemCount: number
  subtotalCents: number
  deliveryFeeCents: number
  /** Optional sales tax in cents (rendered as a separate row). */
  taxCents?: number
  /** Human-readable delivery slot, e.g. "Tomorrow, 9–11 AM". */
  slotLabel: string
  /** Up-to-3 line preview shown above the totals. */
  preview?: ReadonlyArray<CartLine>
  /** Where the primary CTA navigates ("/cart" or "/checkout"). */
  ctaTo: string
  ctaKey: string
  ctaDefault: string
  /** Subtotal needed for free delivery, in cents. Drives a progress bar. */
  freeDeliveryThresholdCents?: number
  /** Render the empty-cart variant (icon + browse link). */
  emptyState?: boolean
}

function fmt(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`
}

/**
 * Sticky right-hand cart summary used by Shop, Cart, and Checkout.
 * Green header band with item-count chip + slot pill, optional preview
 * lines, free-delivery progress meter, totals, and a full-width CTA.
 *
 * Translated from food-delivery/CartHero.tsx, recoloured for Bushel and
 * extended with the free-delivery progress meter (DESIGN.md
 * "Cart Drawer" section).
 */
export function OrderSummaryCard({
  itemCount,
  subtotalCents,
  deliveryFeeCents,
  taxCents,
  slotLabel,
  preview,
  ctaTo,
  ctaKey,
  ctaDefault,
  freeDeliveryThresholdCents,
  emptyState = false,
}: OrderSummaryCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const total = subtotalCents + deliveryFeeCents + (taxCents ?? 0)
  const remaining = freeDeliveryThresholdCents
    ? Math.max(0, freeDeliveryThresholdCents - subtotalCents)
    : 0
  const progressPct = freeDeliveryThresholdCents
    ? Math.min(100, Math.round((subtotalCents / freeDeliveryThresholdCents) * 100))
    : 0
  const freeReached =
    freeDeliveryThresholdCents != null && subtotalCents >= freeDeliveryThresholdCents

  return (
    <aside
      className={cm.cn(
        cm.cornerRadius('2xl'),
        cm.bgColor('surface-container-lowest'),
        cm.shadow('lg'),
        cm.overflow('hidden'),
        cm.when({ from: 'lg' }).position('sticky'),
        cm.when({ from: 'lg' }).offset('top', 24),
      )}
    >
      <div
        className={cm.cn(cm.sp('p', 5), cm.textColor('white'))}
        style={{
          background:
            'linear-gradient(135deg, var(--color-primary) 0%, var(--color-gradient-end) 100%)',
        }}
      >
        <div className={cm.flex({ align: 'center', justify: 'between' })}>
          <span
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.opacity(90),
            )}
          >
            {t('orderSummaryCard.title', {}, { defaultValue: 'Your bushel' })}
          </span>
          <span
            className={cm.cn(
              cm.sp('px', 2),
              cm.sp('py', 0.5),
              cm.cornerRadius('full'),
              cm.textSize({ px: 11 }),
              cm.fontWeight('extrabold'),
              cm.tabularNumbers,
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
            )}
          >
            {itemCount}
          </span>
        </div>
        <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.sp('mt', 2))}>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('base'),
              cm.verticalAlign('middle'),
              cm.sp('mr', 1),
            )}
            aria-hidden="true"
          >
            schedule
          </span>
          {slotLabel}
        </p>
      </div>

      {emptyState ? (
        <div className={cm.cn(cm.sp('p', 6), cm.textAlign('center'))}>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('5xl'),
              cm.textColor('on-surface-variant', 40),
            )}
            aria-hidden="true"
          >
            shopping_basket
          </span>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 3))}
          >
            {t('orderSummaryCard.empty', {}, { defaultValue: 'Your cart is empty.' })}
          </p>
          <Link
            to="/shop"
            className={cm.cn(
              cm.display('inline-block'),
              cm.sp('mt', 4),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('primary-dark'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('orderSummaryCard.browseCta', {}, { defaultValue: 'Browse the aisles →' })}
          </Link>
        </div>
      ) : (
        <>
          {preview && preview.length > 0 && (
            <ul className={cm.cn(cm.sp('px', 5), cm.sp('pt', 5), cm.spaceBetween(2, 'vertical'))}>
              {preview.slice(0, 3).map((item, idx) => (
                <li
                  key={idx}
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(2),
                    cm.textSize('sm'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.display('inline-flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.w(6),
                      cm.h(6),
                      cm.cornerRadius('full'),
                      cm.bgColor('primary', 10),
                      cm.textColor('primary-dark'),
                      cm.textSize({ px: 11 }),
                      cm.fontWeight('black'),
                      cm.tabularNumbers,
                    )}
                  >
                    {item.qty}
                  </span>
                  <span
                    className={cm.cn(cm.flexFactor(1), cm.textTruncate, cm.textColor('on-surface'))}
                  >
                    {item.name}
                  </span>
                  <span
                    className={cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.tabularNumbers,
                      cm.textSize({ px: 12 }),
                      cm.fontFamily('mono'),
                    )}
                  >
                    {fmt(item.price_cents * item.qty)}
                  </span>
                </li>
              ))}
              {preview.length > 3 && (
                <li
                  className={cm.cn(
                    cm.textSize({ px: 11 }),
                    cm.textColor('on-surface-variant'),
                    cm.sp('pl', 8),
                  )}
                >
                  {t(
                    'orderSummaryCard.morePreview',
                    { n: preview.length - 3 },
                    { defaultValue: '+ {{n}} more' },
                  )}
                </li>
              )}
            </ul>
          )}

          {freeDeliveryThresholdCents != null && itemCount > 0 && (
            <div className={cm.cn(cm.sp('px', 5), cm.sp('pt', 4))}>
              <div
                className={cm.cn(
                  cm.h(1.5),
                  cm.cornerRadius('full'),
                  cm.overflow('hidden'),
                  cm.bgColor('surface-container'),
                )}
              >
                <div
                  className={cm.cn(cm.h('full'), cm.cornerRadius('full'), cm.transition('all'))}
                  style={{
                    width: `${progressPct}%`,
                    background: freeReached
                      ? 'var(--color-primary)'
                      : 'linear-gradient(90deg, var(--color-primary), var(--color-gradient-end))',
                  }}
                  aria-hidden="true"
                />
              </div>
              <p
                className={cm.cn(
                  cm.textSize({ px: 11 }),
                  cm.textColor('on-surface-variant'),
                  cm.sp('mt', 1.5),
                )}
              >
                {freeReached
                  ? t(
                      'orderSummaryCard.freeDeliveryReached',
                      {},
                      { defaultValue: 'Free delivery unlocked.' },
                    )
                  : t(
                      'orderSummaryCard.freeDeliveryProgress',
                      { remaining: fmt(remaining) },
                      { defaultValue: '{{remaining}} away from free delivery.' },
                    )}
              </p>
            </div>
          )}

          <div className={cm.cn(cm.sp('p', 5), cm.spaceBetween(2, 'vertical'), cm.textSize('sm'))}>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('baseline'),
                cm.justifyContent('between'),
              )}
            >
              <span className={cm.textColor('on-surface-variant')}>
                {t('nav.subtotal', {}, { defaultValue: 'Subtotal' })}
              </span>
              <span className={cm.cn(cm.fontWeight('semibold'), cm.tabularNumbers)}>
                {fmt(subtotalCents)}
              </span>
            </div>
            <div
              className={cm.cn(
                cm.display('flex'),
                cm.alignItems('baseline'),
                cm.justifyContent('between'),
              )}
            >
              <span className={cm.textColor('on-surface-variant')}>
                {t('orderSummaryCard.delivery', {}, { defaultValue: 'Delivery' })}
              </span>
              <span
                className={cm.cn(
                  cm.fontWeight('semibold'),
                  cm.tabularNumbers,
                  deliveryFeeCents === 0 ? cm.textColor('success') : '',
                )}
              >
                {deliveryFeeCents === 0
                  ? t('nav.free', {}, { defaultValue: 'Free' })
                  : fmt(deliveryFeeCents)}
              </span>
            </div>
            {taxCents != null && (
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('baseline'),
                  cm.justifyContent('between'),
                )}
              >
                <span className={cm.textColor('on-surface-variant')}>
                  {t('form.tax', {}, { defaultValue: 'Tax' })}
                </span>
                <span className={cm.cn(cm.fontWeight('semibold'), cm.tabularNumbers)}>
                  {fmt(taxCents)}
                </span>
              </div>
            )}
            <div
              className={cm.cn(
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('outline-variant', undefined, 40),
                cm.sp('pt', 2),
                cm.sp('mt', 3),
                cm.display('flex'),
                cm.alignItems('baseline'),
                cm.justifyContent('between'),
              )}
            >
              <span className={cm.cn(cm.textSize('base'), cm.fontWeight('extrabold'))}>
                {t('nav.total', {}, { defaultValue: 'Total' })}
              </span>
              <span
                className={cm.cn(
                  cm.textSize('xl'),
                  cm.fontWeight('black'),
                  cm.textColor('primary-dark'),
                  cm.tabularNumbers,
                )}
                style={{ fontFamily: 'DM Sans, sans-serif' }}
              >
                {fmt(total)}
              </span>
            </div>
          </div>

          <div className={cm.cn(cm.sp('px', 5), cm.sp('pb', 5))}>
            <Link
              to={ctaTo}
              className={cm.cn(
                cm.display('block'),
                cm.w('full'),
                cm.textAlign('center'),
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.fontWeight('bold'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('full'),
                cm.when({ on: 'hover' }).bgColor('primary', 90),
                cm.transition('colors'),
                cm.shadow('md'),
                cm.shadowColor('primary', 20),
              )}
            >
              {t(ctaKey, { total: fmt(total) }, { defaultValue: ctaDefault })}
            </Link>
          </div>
        </>
      )}
    </aside>
  )
}
