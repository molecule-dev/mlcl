import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'
import { type CartItem, getCart, onCartChange, removeFromCart } from '../lib/cart.js'

function formatPrice(cents: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100)
}

export function Cart() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [items, setItems] = useState<CartItem[]>(() => getCart())

  useEffect(() => onCartChange(() => setItems(getCart())), [])

  const subtotal = items.reduce((s, i) => s + i.priceCents * i.quantity, 0)
  const total = subtotal

  return (
    <div className={cm.cn(cm.page, cm.flex({ direction: 'col' }), cm.minH('screen'))}>
      <Header />
      <main
        className={cm.cn(
          cm.mxAuto,
          cm.sp('px', 6),
          cm.sp('py', 12),
          cm.w('full'),
          cm.maxW({ px: 1200 }),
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
            {t('cart.eyebrow', {}, { defaultValue: 'Cart' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.fontWeight('bold'),
              cm.sp('mt', 1),
              cm.textColor('on-surface'),
            )}
          >
            {items.length === 0
              ? t('cart.titleEmpty', {}, { defaultValue: 'Your cart is empty' })
              : t(
                  'cart.title',
                  { count: items.length },
                  { defaultValue: 'You have {{count}} item(s)' },
                )}
          </h1>
        </div>

        <div
          className={cm.cn(
            cm.grid({ gap: 'lg' }),
            cm.gridColumns(1),
            cm.when({ from: 'lg' }).gridColumns(3),
          )}
        >
          <section
            className={cm.cn(cm.stack(4), cm.when({ from: 'lg' }).columnSpan(2))}
            data-testid="cart-items"
          >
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
                  {t('cart.empty', {}, { defaultValue: 'Your cart is empty' })}
                </p>
                <Link
                  to="/shop"
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 3),
                    cm.sp('mt', 6),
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
                  {t('cart.browse', {}, { defaultValue: 'Browse the storefront' })}
                </Link>
              </div>
            ) : (
              items.map((item) => (
                <article
                  key={item.productId}
                  data-testid="cart-item"
                  data-product-slug={item.productSlug}
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'md' }),
                    cm.sp('p', 4),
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
                      style={{ width: 100, height: 64 }}
                    />
                  ) : (
                    <div
                      className={cm.cn(
                        cm.flex({ align: 'center', justify: 'center' }),
                        cm.cornerRadius('xl'),
                        cm.bgColor('bg-secondary'),
                        cm.textColor('on-surface-variant'),
                      )}
                      style={{ width: 100, height: 64 }}
                    >
                      <span className="material-symbols-outlined" style={{ fontSize: 28 }}>
                        inventory_2
                      </span>
                    </div>
                  )}
                  <div className={cm.cn(cm.flexFactor(1))}>
                    <Link
                      to={`/shop/${item.productSlug}`}
                      className={cm.cn(
                        cm.fontWeight('semibold'),
                        cm.textColor('on-surface'),
                        cm.when({ on: 'hover' }).textColor('primary'),
                      )}
                    >
                      {item.name}
                    </Link>
                    {item.fileType && (
                      <p
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.fontWeight('medium'),
                          cm.textColor('on-surface-variant'),
                        )}
                        style={{ fontFamily: 'var(--font-family-mono)' }}
                      >
                        {item.fileType}
                      </p>
                    )}
                  </div>
                  <div className={cm.cn(cm.flex({ direction: 'col', align: 'end', gap: 'xs' }))}>
                    <span
                      className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {item.priceCents === 0
                        ? t('nav.free', {}, { defaultValue: 'Free' })
                        : formatPrice(item.priceCents)}
                    </span>
                    {item.originalPriceCents && item.originalPriceCents > item.priceCents && (
                      <span
                        className={cm.cn(
                          cm.textSize('xs'),
                          cm.textDecoration('line-through'),
                          cm.textColor('on-surface-variant'),
                        )}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {formatPrice(item.originalPriceCents)}
                      </span>
                    )}
                    <button
                      type="button"
                      data-testid="cart-remove"
                      onClick={() => removeFromCart(item.productId)}
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.textColor('error'),
                        cm.when({ on: 'hover' }).textDecoration('underline'),
                      )}
                    >
                      {t('common.remove', {}, { defaultValue: 'Remove' })}
                    </button>
                  </div>
                </article>
              ))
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
                {t('nav.orderSummary', {}, { defaultValue: 'Order summary' })}
              </h2>
              <dl className={cm.stack(3)}>
                <div className={cm.cn(cm.flex({ justify: 'between' }), cm.textSize('sm'))}>
                  <dt className={cm.cn(cm.textColor('on-surface-variant'))}>
                    {t('nav.subtotal', {}, { defaultValue: 'Subtotal' })}
                  </dt>
                  <dd
                    className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface'))}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatPrice(subtotal)}
                  </dd>
                </div>
                <div
                  className={cm.cn(
                    cm.flex({ justify: 'between' }),
                    cm.sp('pt', 3),
                    cm.borderWidth(undefined, 'top'),
                    cm.borderColor('border'),
                  )}
                >
                  <dt className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                    {t('nav.total', {}, { defaultValue: 'Total' })}
                  </dt>
                  <dd
                    data-testid="cart-total"
                    className={cm.cn(
                      cm.textSize('xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('primary'),
                    )}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {formatPrice(total)}
                  </dd>
                </div>
              </dl>
              <button
                type="button"
                disabled={items.length === 0}
                onClick={() => navigate('/checkout')}
                data-testid="cart-checkout"
                className={cm.cn(
                  cm.sp('px', 6),
                  cm.sp('py', 4),
                  cm.fontWeight('bold'),
                  cm.sp('mt', 4),
                  cm.display('flex'),
                  cm.alignItems('center'),
                  cm.justifyContent('center'),
                  cm.gap(2),
                  cm.w('full'),
                  cm.bgColor('primary'),
                  cm.textColor('on-primary'),
                  cm.cornerRadius('xl'),
                  cm.shadow('md'),
                  cm.shadowColor('primary', 30),
                  cm.when({ on: 'hover' }).bgColor('primary-hover'),
                  cm.transition('colors'),
                  cm.when({ on: 'disabled' }).opacity(50),
                )}
              >
                {t('cart.checkout', {}, { defaultValue: 'Continue to checkout' })}
                <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                  arrow_forward
                </span>
              </button>
              <p
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.sp('mt', 3),
                  cm.textColor('on-surface-variant'),
                  cm.textAlign('center'),
                )}
              >
                {t(
                  'cart.note',
                  {},
                  { defaultValue: 'Each item is purchased separately on Stripe.' },
                )}
              </p>
            </div>
          </aside>
        </div>
      </main>
      <Footer />
    </div>
  )
}

export default Cart
