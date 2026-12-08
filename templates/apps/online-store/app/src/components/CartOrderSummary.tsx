import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface CartOrderSummaryProps {
  subtotal: number
}

function CartOrderSummary({ subtotal }: CartOrderSummaryProps) {
  const { t } = useTranslation()
  const cm = getClassMap()

  const formatPrice = (cents: number) =>
    new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(cents / 100)

  const discount = 0
  const tax = Math.round((subtotal - discount) * 0.076)
  const total = subtotal - discount + tax
  return (
    <div className={cm.w('full')}>
      <div
        className={cm.cn(
          cm.sp('p', 8),
          cm.stack(6),
          cm.position('sticky'),
          cm.offset('top', 28),
          cm.bgColor('surface'),
          cm.cornerRadius('lg'),
          cm.shadow('md'),
          cm.borderWidth(),
          cm.borderColor('border'),
        )}
      >
        <h2 className={cm.cn(cm.textSize('xl'), cm.fontWeight('bold'), cm.textColor('foreground'))}>
          {t('cartOrderSummary.title', {}, { defaultValue: 'Order Summary' })}
        </h2>
        <div className={cm.cn(cm.stack(4), cm.textSize('sm'))}>
          <div className={cm.flex({ justify: 'between' })}>
            <span className={cm.cn(cm.textColor('text-secondary'))}>
              {t('nav.subtotal', {}, { defaultValue: 'Subtotal' })}
            </span>
            <span
              className={cm.cn(cm.fontWeight('bold'), 'price-tabular', cm.textColor('foreground'))}
            >
              {formatPrice(subtotal)}
            </span>
          </div>
          {discount > 0 && (
            <div className={cm.flex({ justify: 'between' })}>
              <span className={cm.cn(cm.textColor('text-secondary'))}>
                {t('cartOrderSummary.discount', {}, { defaultValue: 'Discount' })}
              </span>
              <span className={cm.cn(cm.fontWeight('bold'), 'price-tabular text-sale')}>
                -{formatPrice(discount)}
              </span>
            </div>
          )}
          <div className={cm.flex({ justify: 'between' })}>
            <span className={cm.cn(cm.textColor('text-secondary'))}>
              {t('cartOrderSummary.shipping', {}, { defaultValue: 'Shipping' })}
            </span>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.textPrimary,
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
              )}
            >
              {t('nav.free', {}, { defaultValue: 'Free' })}
            </span>
          </div>
          <div className={cm.flex({ justify: 'between' })}>
            <span className={cm.cn(cm.textColor('text-secondary'))}>
              {t('cartOrderSummary.estimatedTax', {}, { defaultValue: 'Estimated Tax' })}
            </span>
            <span
              className={cm.cn(cm.fontWeight('bold'), 'price-tabular', cm.textColor('foreground'))}
            >
              {formatPrice(tax)}
            </span>
          </div>
          <div
            className={cm.cn(
              cm.sp('pt', 4),
              cm.flex({ justify: 'between', align: 'end' }),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('border'),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.textColor('foreground'),
              )}
            >
              {t('nav.total', {}, { defaultValue: 'Total' })}
            </span>
            <span
              className={cm.cn(
                cm.textSize('2xl'),
                cm.fontWeight('black'),
                'price-tabular',
                cm.textColor('foreground'),
              )}
            >
              {formatPrice(total)}
            </span>
          </div>
        </div>
        {/* Checkout Buttons */}
        <div className={cm.stack(3)}>
          <Link
            className={cm.cn(
              cm.w('full'),
              cm.fontWeight('semibold'),
              cm.flex({ align: 'center', justify: 'center', gap: 2 }),
              cm.bgColor('primary'),
              cm.when({ on: 'hover' }).bgColor('primary-hover'),
              cm.textColor('white'),
              cm.h({ px: 48 }),
              cm.cornerRadius('md'),
              cm.transition('all'),
              cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
            )}
            data-mol-id="checkout-main"
            to="/checkout"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textColor('white'))}>lock</span>

            {t('cartOrderSummary.proceedToCheckout', {}, { defaultValue: 'Proceed to Checkout' })}
          </Link>
          <Link
            className={cm.cn(
              cm.w('full'),
              cm.fontWeight('bold'),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.bgColor('#ffc439'),
              cm.when({ on: 'hover' }).bgColor('#ffb700'),
              cm.textColor('#003087'),
              cm.h({ px: 48 }),
              cm.cornerRadius('md'),
              cm.transition('all'),
              cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
            )}
            data-mol-id="checkout-paypal"
            to="/checkout?method=paypal"
          >
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('lg'),
                cm.textColor('#003087'),
                cm.italic,
                cm.letterSpacing('tight'),
              )}
            >
              {t('cartOrderSummary.payPal', {}, { defaultValue: 'PayPal' })}
            </span>
          </Link>
        </div>
        <div
          className={cm.cn(
            cm.textSize('xs'),
            cm.flex({ align: 'center', justify: 'center', gap: 4 }),
            cm.textColor('foreground-tertiary'),
          )}
        >
          <div className={cm.flex({ align: 'center', gap: 1 })}>
            <span className={cm.cn(cm.iconGlyphFont, cm.when({ important: true }).textSize('sm'))}>
              verified_user
            </span>
            {t('cartOrderSummary.secureSSL', {}, { defaultValue: 'Secure SSL' })}
          </div>
          <div className={cm.flex({ align: 'center', gap: 1 })}>
            <span className={cm.cn(cm.iconGlyphFont, cm.when({ important: true }).textSize('sm'))}>
              local_shipping
            </span>
            {t(
              'cartOrderSummary.returnsPolicy',
              { days: 30 },
              { defaultValue: '{{days}}-Day Returns' },
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
export default CartOrderSummary
export { CartOrderSummary }
