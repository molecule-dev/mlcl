import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'
import { type CartItem, getCart, onCartChange, removeFromCart } from '../lib/cart.js'

function formatPrice(cents: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100)
}

interface CheckoutSessionResponse {
  url?: string
  sessionId?: string
  freeOrder?: boolean
  orderId?: string
  licenseKey?: string
  data?: CheckoutSessionResponse
}

function unwrap(res: unknown): CheckoutSessionResponse {
  if (!res || typeof res !== 'object') return {}
  if ('data' in res && (res as CheckoutSessionResponse).data) {
    const d = (res as CheckoutSessionResponse).data!
    return { ...d, ...((res as Record<string, unknown>) ?? {}) }
  }
  return res as CheckoutSessionResponse
}

export function Checkout() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const [items, setItems] = useState<CartItem[]>(() => getCart())
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => onCartChange(() => setItems(getCart())), [])

  const subtotal = useMemo(() => items.reduce((s, i) => s + i.priceCents * i.quantity, 0), [items])

  const handlePay = async (item: CartItem) => {
    setBusyId(item.productId)
    setError(null)
    try {
      const res = await http.post('/api/checkout/create-session', {
        productId: item.productId,
      })
      const data = unwrap(res)
      if (data.freeOrder && data.orderId) {
        void track({
          name: 'purchase.completed',
          properties: { product_id: item.productId, order_id: data.orderId, amount_cents: 0 },
        })
        removeFromCart(item.productId)
        navigate(`/order/${data.orderId}/confirm`)
        return
      }
      if (data.url) {
        // Conversion funnel: the Stripe-hosted session opened. The purchase
        // itself is confirmed on /order/:id/confirm (purchase.completed).
        void track({
          name: 'checkout.started',
          properties: { product_id: item.productId, session_id: data.sessionId },
        })
        removeFromCart(item.productId)
        window.location.assign(data.url)
        return
      }
      setError(t('nav.couldNotStartCheckout', {}, { defaultValue: 'Could not start checkout.' }))
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      setError(msg)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className={cm.cn(cm.page, cm.flex({ direction: 'col' }), cm.minH('screen'))}>
      <Header />
      <main
        className={cm.cn(
          cm.mxAuto,
          cm.sp('px', 6),
          cm.sp('py', 12),
          cm.w('full'),
          cm.maxW({ px: 1100 }),
        )}
      >
        <div className={cm.cn(cm.sp('mb', 8))}>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('primary-dark'),
            )}
          >
            {t('checkout.eyebrow', {}, { defaultValue: 'Secure checkout' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.sp('mt', 1),
              cm.textColor('on-surface'),
            )}
          >
            {t('checkout.title', {}, { defaultValue: 'One step from your downloads' })}
          </h1>
          <p
            className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.textColor('on-surface-variant'))}
          >
            {t(
              'checkout.subtitle',
              {},
              {
                defaultValue:
                  'Each item opens its own Stripe-hosted checkout. License keys are issued on confirmation.',
              },
            )}
          </p>
        </div>

        {items.length === 0 ? (
          <div
            className={cm.cn(
              cm.sp('p', 12),
              cm.cornerRadius('2xl'),
              cm.bgColor('surface-container-lowest'),
              cm.textAlign('center'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
              style={{ fontSize: 56 }}
            >
              shopping_cart_off
            </span>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                cm.sp('mt', 4),
                cm.textColor('on-surface'),
              )}
            >
              {t('checkout.empty', {}, { defaultValue: 'Nothing to check out' })}
            </p>
            <div
              className={cm.cn(
                cm.flex({ justify: 'center', gap: 'sm' }),
                cm.sp('mt', 6),
                cm.flexWrap('wrap'),
              )}
            >
              <Link
                to="/cart"
                data-testid="checkout-back-to-cart"
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.bgColor('surface'),
                  cm.textColor('primary-dark'),
                  cm.borderWidth(),
                  cm.borderColor('primary'),
                  cm.cornerRadius('xl'),
                  cm.when({ on: 'hover' }).bgColor('primary-light'),
                  cm.transition('colors'),
                )}
              >
                {t('checkout.backToCart', {}, { defaultValue: 'Back to cart' })}
              </Link>
              <Link
                to="/shop"
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.display('inline-flex'),
                  cm.alignItems('center'),
                  cm.gap(2),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('xl'),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.transition('colors'),
                )}
              >
                {t('checkout.browse', {}, { defaultValue: 'Browse the storefront' })}
              </Link>
            </div>
          </div>
        ) : (
          <div
            className={cm.cn(
              cm.grid({ gap: 'lg' }),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(3),
            )}
          >
            <section
              className={cm.cn(cm.stack(4), cm.when({ from: 'lg' }).columnSpan(2))}
              data-testid="checkout-items"
            >
              {items.map((item) => (
                <article
                  key={item.productId}
                  data-testid="checkout-item"
                  data-product-slug={item.productSlug}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'md' }),
                    cm.sp('p', 5),
                    cm.cornerRadius('2xl'),
                    cm.bgColor('surface-container-lowest'),
                    cm.shadow('sm'),
                  )}
                >
                  {item.coverImage ? (
                    <img
                      src={item.coverImage}
                      alt=""
                      className={cm.cn(cm.cornerRadius('xl'), cm.objectFit('cover'))}
                      style={{ width: 92, height: 64 }}
                    />
                  ) : (
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.cornerRadius('xl'),
                        cm.bgColor('bg-secondary'),
                        cm.textColor('on-surface-variant'),
                      )}
                      style={{ width: 92, height: 64 }}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: 28 }}>
                        inventory_2
                      </span>
                    </div>
                  )}
                  <div className={cm.cn(cm.flexFactor(1))}>
                    <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                      {item.name}
                    </p>
                    {item.fileType && (
                      <p
                        className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant'))}
                        style={{ fontFamily: 'var(--font-family-mono)' }}
                      >
                        {item.fileType}
                      </p>
                    )}
                  </div>
                  <div className={cm.cn(cm.flex({ direction: 'col', align: 'end', gap: 'sm' }))}>
                    <span
                      className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {item.priceCents === 0
                        ? t('nav.free', {}, { defaultValue: 'Free' })
                        : formatPrice(item.priceCents)}
                    </span>
                    <button
                      type="button"
                      data-testid="checkout-pay"
                      data-product-slug={item.productSlug}
                      disabled={busyId === item.productId}
                      onClick={() => handlePay(item)}
                      className={cm.cn(
                        cm.sp('px', 4),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.fontWeight('bold'),
                        cm.cornerRadius('lg'),
                        cm.bgColor('primary'),
                        cm.textColor('on-primary'),
                        cm.when({ on: 'hover' }).bgColor('primary-hover'),
                        cm.transition('colors'),
                        cm.when({ on: 'disabled' }).opacity(60),
                      )}
                    >
                      {busyId === item.productId
                        ? t('checkout.cta.processing', {}, { defaultValue: 'Processing…' })
                        : item.priceCents === 0
                          ? t('checkout.cta.get', {}, { defaultValue: 'Get for free' })
                          : t(
                              'checkout.cta.payOne',
                              { amount: formatPrice(item.priceCents) },
                              { defaultValue: 'Pay {{amount}}' },
                            )}
                    </button>
                  </div>
                </article>
              ))}
              {error && (
                <p
                  className={cm.cn(
                    cm.sp('p', 4),
                    cm.cornerRadius('xl'),
                    cm.bgColor('error-container'),
                    cm.textColor('on-error-container'),
                    cm.textSize('sm'),
                  )}
                  role="alert"
                >
                  {error}
                </p>
              )}
            </section>

            <aside
              className={cm.cn(
                cm.when({ from: 'lg' }).position('sticky'),
                cm.when({ from: 'lg' }).offset('top', 6),
                cm.alignSelf('start'),
              )}
            >
              <div
                className={cm.cn(
                  cm.sp('p', 6),
                  cm.cornerRadius('2xl'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.shadow('sm'),
                )}
              >
                <h2
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    cm.sp('mb', 4),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('checkout.review', {}, { defaultValue: 'Order review' })}
                </h2>
                <ul className={cm.stack(3)}>
                  {items.map((item) => (
                    <li
                      key={item.productId}
                      className={cm.cn(cm.flex({ justify: 'between' }), cm.textSize('sm'))}
                    >
                      <span className={cm.cn(cm.textColor('on-surface'))}>{item.name}</span>
                      <span
                        className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {item.priceCents === 0
                          ? t('nav.free', {}, { defaultValue: 'Free' })
                          : formatPrice(item.priceCents)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div
                  className={cm.cn(
                    cm.flex({ justify: 'between' }),
                    cm.sp('pt', 4),
                    cm.sp('mt', 4),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('border'),
                  )}
                >
                  <span className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                    {t('nav.total', {}, { defaultValue: 'Total' })}
                  </span>
                  <span
                    data-testid="checkout-total"
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                    )}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatPrice(subtotal)}
                  </span>
                </div>
                <p
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.textSize('xs'),
                    cm.sp('mt', 4),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}
                    style={{ fontSize: 16 }}
                  >
                    shield
                  </span>
                  {t(
                    'checkout.payment.note',
                    { appName: APP_NAME },
                    { defaultValue: 'Stripe-encrypted. {{appName}} never sees raw card data.' },
                  )}
                </p>
                <Link
                  to="/cart"
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.sp('mt', 4),
                    cm.display('block'),
                    cm.textAlign('center'),
                    cm.textColor('primary-dark'),
                    cm.when({ on: 'hover' }).textDecoration('underline'),
                  )}
                >
                  {t('checkout.editCart', {}, { defaultValue: '← Edit cart' })}
                </Link>
              </div>
            </aside>
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}

export default Checkout
