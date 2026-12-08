import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { Footer } from '../components/Footer.js'
import { Header } from '../components/Header.js'
import { addToCart } from '../lib/cart.js'

interface ApiProduct {
  id: string
  slug: string
  name: string
  description?: string
  price_cents: number
  original_price_cents?: number
  pricing_model?: 'free' | 'paid' | 'pwyw'
  file_type?: string
  cover_image?: string
  total_sales?: number
  category?: string
  rating?: number
  creator?: string
  updated_at?: string
}

function unwrapProduct(res: unknown): ApiProduct | null {
  if (!res || typeof res !== 'object') return null
  if ('data' in res) {
    const inner = (res as { data: unknown }).data
    if (inner && typeof inner === 'object') return inner as ApiProduct
  }
  return res as ApiProduct
}

function formatPrice(cents: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100)
}

export function ProductDetail() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { slug } = useParams<{ slug: string }>()
  const [product, setProduct] = useState<ApiProduct | null>(null)
  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    if (!slug) return
    setLoading(true)
    setErrorMsg(null)
    http
      .get(`/api/products/${encodeURIComponent(slug)}`)
      .then((res) => setProduct(unwrapProduct(res)))
      .catch(() => setProduct(null))
      .finally(() => setLoading(false))
  }, [http, slug])

  const handleAddToCart = (goToCheckout: boolean) => {
    if (!product || acting) return
    setActing(true)
    setErrorMsg(null)
    try {
      addToCart({
        productId: product.id,
        productSlug: product.slug,
        name: product.name,
        coverImage: product.cover_image ?? null,
        fileType: product.file_type ?? null,
        priceCents: product.price_cents,
        originalPriceCents: product.original_price_cents,
        quantity: 1,
      })
      navigate(goToCheckout ? '/checkout' : '/cart')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err))
    } finally {
      setActing(false)
    }
  }

  return (
    <div className={cm.cn(cm.page, cm.flex({ direction: 'col' }), cm.minH('screen'))}>
      <Header />
      <main
        className={cm.cn(
          cm.mxAuto,
          cm.sp('px', 6),
          cm.sp('py', 10),
          cm.w('full'),
          cm.maxW({ px: 1200 }),
        )}
      >
        <nav
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('sm'),
            cm.sp('mb', 6),
            cm.textColor('on-surface-variant'),
          )}
        >
          <Link to="/shop" className={cm.cn(cm.when({ on: 'hover' }).textColor('primary'))}>
            {t('productDetail.crumb.shop', {}, { defaultValue: 'Storefront' })}
          </Link>
          <span>/</span>
          <span className={cm.cn(cm.textColor('on-surface'))}>{product?.name ?? '…'}</span>
        </nav>

        {loading ? (
          <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
            {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
          </p>
        ) : !product ? (
          <div className={cm.cn(cm.sp('py', 16), cm.textAlign('center'))}>
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
              style={{ fontSize: 56 }}
            >
              search_off
            </span>
            <p
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('semibold'),
                cm.sp('mt', 4),
                cm.textColor('on-surface'),
              )}
            >
              {t('product.notFound', {}, { defaultValue: 'Product not found' })}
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
          <div
            className={cm.cn(
              cm.grid({ gap: 'xl' }),
              cm.gridColumns(1),
              cm.when({ from: 'lg' }).gridColumns(5),
            )}
          >
            <div className={cm.cn(cm.when({ from: 'lg' }).columnSpan(3))}>
              <div
                className={cm.cn(
                  cm.cornerRadius('3xl'),
                  cm.overflow('hidden'),
                  cm.bgColor('bg-secondary'),
                  cm.shadow('sm'),
                )}
                style={{ aspectRatio: '16 / 10' }}
              >
                {product.cover_image ? (
                  <img
                    src={product.cover_image}
                    alt={product.name}
                    className={cm.cn(cm.w('full'), cm.h('full'), cm.objectFit('cover'))}
                  />
                ) : (
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w('full'),
                      cm.h('full'),
                      cm.gradientDirection('br'),
                      cm.gradientFrom('primary-light'),
                      cm.gradientTo('accent-light'),
                    )}
                  >
                    <span
                      className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                      style={{ fontSize: 96 }}
                    >
                      inventory_2
                    </span>
                  </div>
                )}
              </div>

              <article className={cm.cn(cm.sp('mt', 8))}>
                <h2
                  className={cm.cn(
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.sp('mb', 4),
                    cm.textColor('on-surface'),
                  )}
                >
                  {t('productDetail.aboutTitle', {}, { defaultValue: 'About this product' })}
                </h2>
                <p
                  className={cm.cn(
                    cm.textSize('base'),
                    cm.textColor('on-surface-variant'),
                    cm.lineHeight('relaxed'),
                  )}
                >
                  {product.description ??
                    t(
                      'productDetail.aboutFallback',
                      { appName: APP_NAME },
                      {
                        defaultValue:
                          'A digital product crafted by an indie creator on {{appName}}.',
                      },
                    )}
                </p>
                <div
                  className={cm.cn(
                    cm.grid({ gap: 'md' }),
                    cm.sp('mt', 6),
                    cm.gridColumns(1),
                    cm.when({ from: 'sm' }).gridColumns(2),
                  )}
                >
                  {[
                    {
                      icon: 'description',
                      label: t('form.format', {}, { defaultValue: 'Format' }),
                      value: product.file_type ?? '—',
                    },
                    {
                      icon: 'category',
                      label: t('form.category', {}, { defaultValue: 'Category' }),
                      value: product.category ?? '—',
                    },
                    {
                      icon: 'star',
                      label: t('form.rating', {}, { defaultValue: 'Rating' }),
                      value: product.rating ? product.rating.toFixed(1) + ' / 5' : '—',
                    },
                    {
                      icon: 'shopping_cart',
                      label: t('productDetail.spec.sales', {}, { defaultValue: 'Total sales' }),
                      value: product.total_sales?.toLocaleString() ?? '0',
                    },
                  ].map((spec) => (
                    <div
                      key={spec.icon}
                      className={cm.cn(
                        cm.sp('p', 4),
                        cm.flex({ align: 'center', gap: 'sm' }),
                        cm.cornerRadius('xl'),
                        cm.bgColor('surface-container-lowest'),
                        cm.borderWidth(),
                        cm.borderColor('border'),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textColor('primary'))}
                        style={{ fontSize: 22 }}
                      >
                        {spec.icon}
                      </span>
                      <div>
                        <p
                          className={cm.cn(
                            cm.textSize('xs'),
                            cm.fontWeight('bold'),
                            cm.textTransform('uppercase'),
                            cm.letterSpacing('widest'),
                            cm.textColor('on-surface-variant'),
                          )}
                        >
                          {spec.label}
                        </p>
                        <p
                          className={cm.cn(
                            cm.textSize('sm'),
                            cm.fontWeight('semibold'),
                            cm.textColor('on-surface'),
                          )}
                        >
                          {spec.value}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            </div>

            <aside
              className={cm.cn(
                cm.when({ from: 'lg' }).columnSpan(2),
                cm.when({ from: 'lg' }).position('sticky'),
                cm.when({ from: 'lg' }).offset('top', 6),
                cm.alignSelf('start'),
              )}
            >
              <div
                className={cm.cn(
                  cm.sp('p', 8),
                  cm.cornerRadius('3xl'),
                  cm.bgColor('surface'),
                  cm.borderWidth(),
                  cm.borderColor('border'),
                  cm.shadow('sm'),
                )}
              >
                <p
                  className={cm.cn(
                    cm.textSize('xs'),
                    cm.fontWeight('bold'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textColor('primary-dark'),
                  )}
                >
                  {product.creator
                    ? t(
                        'productDetail.creator',
                        { name: product.creator },
                        { defaultValue: 'by {{name}}' },
                      )
                    : t('productDetail.creatorFallback', {}, { defaultValue: 'Indie creator' })}
                </p>
                <h1
                  className={cm.cn(
                    cm.textSize('3xl'),
                    cm.fontWeight('bold'),
                    cm.sp('mt', 2),
                    cm.textColor('on-surface'),
                  )}
                >
                  {product.name}
                </h1>
                <div
                  className={cm.cn(
                    cm.flex({ align: 'baseline', gap: 'sm' }),
                    cm.sp('mt', 6),
                    cm.flexWrap('wrap'),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.textSize('4xl'),
                      cm.fontWeight('bold'),
                      cm.textColor('on-surface'),
                    )}
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {product.price_cents === 0
                      ? t('nav.free', {}, { defaultValue: 'Free' })
                      : formatPrice(product.price_cents)}
                  </span>
                  {product.original_price_cents &&
                    product.original_price_cents > product.price_cents && (
                      <span
                        className={cm.cn(
                          cm.textSize('lg'),
                          cm.textDecoration('line-through'),
                          cm.textColor('on-surface-variant'),
                        )}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {formatPrice(product.original_price_cents)}
                      </span>
                    )}
                </div>
                <button
                  type="button"
                  onClick={() => handleAddToCart(false)}
                  disabled={acting}
                  data-testid="product-add-to-cart"
                  aria-label={t('productDetail.cta.addToCart', {}, { defaultValue: 'Add to cart' })}
                  className={cm.cn(
                    cm.sp('px', 6),
                    cm.sp('py', 4),
                    cm.fontWeight('bold'),
                    cm.sp('mt', 6),
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.gap(2),
                    cm.w('full'),
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.cornerRadius('xl'),
                    cm.shadow('md'),
                    cm.shadowColor('primary', 20),
                    cm.when({ on: 'hover' }).bgColor('primary-hover'),
                    cm.when({ on: 'hover' }).translateY(-0.5),
                    cm.transition('all'),
                    cm.when({ on: 'disabled' }).opacity(60),
                  )}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: 20 }}>
                    shopping_cart
                  </span>
                  {product.price_cents === 0
                    ? t('productDetail.cta.download', {}, { defaultValue: 'Get for free' })
                    : t('productDetail.cta.addToCart', {}, { defaultValue: 'Add to cart' })}
                </button>
                {product.price_cents > 0 && (
                  <button
                    type="button"
                    onClick={() => handleAddToCart(true)}
                    disabled={acting}
                    data-testid="product-buy-now"
                    aria-label={t('productDetail.cta.buyNow', {}, { defaultValue: 'Buy now' })}
                    className={cm.cn(
                      cm.sp('px', 6),
                      cm.sp('py', 3),
                      cm.fontWeight('bold'),
                      cm.sp('mt', 3),
                      cm.display('flex'),
                      cm.alignItems('center'),
                      cm.justifyContent('center'),
                      cm.gap(2),
                      cm.w('full'),
                      cm.bgColor('surface'),
                      cm.textColor('primary-dark'),
                      cm.borderWidth(),
                      cm.borderColor('primary'),
                      cm.cornerRadius('xl'),
                      cm.when({ on: 'hover' }).bgColor('primary-light'),
                      cm.transition('colors'),
                      cm.when({ on: 'disabled' }).opacity(60),
                    )}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: 18 }}>
                      bolt
                    </span>
                    {t('productDetail.cta.buyNow', {}, { defaultValue: 'Buy now' })}
                  </button>
                )}
                {errorMsg && (
                  <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 3), cm.textColor('error'))}>
                    {errorMsg}
                  </p>
                )}
                <ul
                  className={cm.cn(
                    cm.sp('mt', 6),
                    cm.stack(3),
                    cm.textSize('sm'),
                    cm.textColor('on-surface-variant'),
                  )}
                >
                  {[
                    {
                      icon: 'verified',
                      label: t(
                        'productDetail.guarantee.license',
                        {},
                        { defaultValue: 'Lifetime license key delivered instantly' },
                      ),
                    },
                    {
                      icon: 'cloud_download',
                      label: t(
                        'productDetail.guarantee.updates',
                        {},
                        { defaultValue: 'Free updates while the creator maintains the product' },
                      ),
                    },
                    {
                      icon: 'lock',
                      label: t(
                        'productDetail.guarantee.refund',
                        {},
                        { defaultValue: '14-day no-questions refund' },
                      ),
                    },
                  ].map((row) => (
                    <li key={row.icon} className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}
                        style={{ fontSize: 18 }}
                      >
                        {row.icon}
                      </span>
                      {row.label}
                    </li>
                  ))}
                </ul>
              </div>
            </aside>
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}

export default ProductDetail
