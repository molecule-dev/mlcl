import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface CartItem {
  name: string
  qty: number
  price_cents: number
}

interface CartHeroProps {
  itemCount: number
  subtotalCents: number
  deliveryFeeCents: number
  estimatedMinutes: string
  /** Optional preview of last 3 items in the cart for the sticky sidebar. */
  preview?: ReadonlyArray<CartItem>
  /** Restaurant name. */
  fromName?: string
}

function fmt(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`
}

/**
 * Sticky right-hand cart sidebar / hero pattern. Shows order subtotal,
 * delivery fee, estimated arrival, item preview list, and a sticky
 * Checkout CTA. Translated from online-store's CartOrderSummary +
 * CartItem pattern, recoloured to Chariot's amber primary.
 */
export function CartHero({
  itemCount,
  subtotalCents,
  deliveryFeeCents,
  estimatedMinutes,
  preview,
  fromName,
}: CartHeroProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const total = subtotalCents + deliveryFeeCents
  const empty = itemCount === 0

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
      <div className={cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'), cm.sp('p', 5))}>
        <div className={cm.flex({ align: 'center', justify: 'between' })}>
          <span
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.opacity(90),
            )}
          >
            {t('cartHero.title', {}, { defaultValue: 'Your order' })}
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
        {fromName && (
          <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.sp('mt', 2))}>
            {fromName}
          </p>
        )}
        {!empty && (
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontFamily('mono'),
              cm.opacity(90),
              cm.sp('mt', 1),
              cm.tabularNumbers,
            )}
          >
            {t(
              'cartHero.eta',
              { mins: estimatedMinutes },
              { defaultValue: 'Arriving in {{mins}} min' },
            )}
          </p>
        )}
      </div>

      {empty ? (
        <div className={cm.cn(cm.sp('p', 6), cm.textAlign('center'))}>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.textSize('5xl'),
              cm.textColor('on-surface-variant', 40),
            )}
            aria-hidden="true"
          >
            shopping_bag
          </span>
          <p
            className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'), cm.sp('mt', 3))}
          >
            {t('cartHero.empty', {}, { defaultValue: 'Your cart is empty.' })}
          </p>
          <Link
            to="/restaurants"
            className={cm.cn(
              cm.display('inline-block'),
              cm.sp('mt', 4),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ on: 'hover' }).textDecoration('underline'),
            )}
          >
            {t('cartHero.browseCta', {}, { defaultValue: 'Browse restaurants →' })}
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
                      cm.textColor('primary'),
                      cm.textSize({ px: 11 }),
                      cm.fontWeight('bold'),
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
            </ul>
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
                {t('cartHero.delivery', {}, { defaultValue: 'Delivery' })}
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
                  cm.fontWeight('extrabold'),
                  cm.textColor('primary'),
                  cm.tabularNumbers,
                )}
              >
                {fmt(total)}
              </span>
            </div>
          </div>

          <div className={cm.cn(cm.sp('px', 5), cm.sp('pb', 5))}>
            <Link
              to="/checkout"
              className={cm.cn(
                cm.display('block'),
                cm.w('full'),
                cm.textAlign('center'),
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.fontWeight('semibold'),
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.cornerRadius('full'),
                cm.when({ on: 'hover' }).bgColor('primary', 90),
                cm.transition('colors'),
                cm.shadow('md'),
                cm.shadowColor('primary', 20),
              )}
            >
              {t(
                'cartHero.checkoutCta',
                { total: fmt(total) },
                { defaultValue: 'Checkout · {{total}}' },
              )}
            </Link>
          </div>
        </>
      )}
    </aside>
  )
}
