import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useForm, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

// Category slugs match the Catalog page's filter values (and the seeded
// product rows) so published listings show up under their category filter.
const CATEGORIES = [
  { slug: 'home', label: 'Home & Living' },
  { slug: 'apparel', label: 'Apparel' },
  { slug: 'jewelry', label: 'Jewelry' },
  { slug: 'art', label: 'Art & Prints' },
  { slug: 'paper', label: 'Paper Goods' },
  { slug: 'wellness', label: 'Wellness' },
  { slug: 'kitchen', label: 'Kitchen' },
  { slug: 'kids', label: 'Kids' },
]

interface ApiProduct {
  id: string
  name?: string | null
  description?: string | null
  price?: string | number | null
  category?: string | null
}

function parsePrice(s: string): number {
  const n = Number(s.replace(/[^0-9.]/g, ''))
  return Number.isFinite(n) ? n : 0
}

export function VendorProductForm() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { productId } = useParams<{ productId: string }>()
  const isEdit = Boolean(productId)
  const [name, setName, fillName] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([productId]),
  }).asState('value')
  const [description, setDescription, fillDescription] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([productId]),
  }).asState('value')
  const [price, setPrice, fillPrice] = useForm({
    defaultValues: { value: '' },
    resetKey: JSON.stringify([productId]),
  }).asState('value')
  const [category, setCategory, fillCategory] = useForm({
    defaultValues: { value: CATEGORIES[0].slug },
    resetKey: JSON.stringify([productId]),
  }).asState('value')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Edit mode — prefill the form from the existing product.
  useEffect(() => {
    if (!productId) return
    let cancelled = false
    http
      .get<ApiProduct | { data?: ApiProduct }>(`/api/products/${encodeURIComponent(productId)}`)
      .then((res) => {
        if (cancelled) return
        const raw = (res as { data?: unknown })?.data ?? res
        const body = (
          raw &&
          typeof raw === 'object' &&
          'data' in (raw as Record<string, unknown>) &&
          (raw as { id?: unknown }).id === undefined
            ? (raw as { data?: ApiProduct }).data
            : (raw as ApiProduct)
        ) as ApiProduct | undefined
        if (!body?.id) return
        fillName(body.name ?? '')
        fillDescription(body.description ?? '')
        if (body.price != null) fillPrice(Number(body.price).toFixed(2))
        if (body.category) {
          const known = CATEGORIES.find(
            (c) => c.slug === body.category || c.label === body.category,
          )
          fillCategory(known?.slug ?? body.category)
        }
      })
      .catch(() => {
        // keep the blank form — publish will surface any real error
      })
    return () => {
      cancelled = true
    }
  }, [fillCategory, fillDescription, fillName, fillPrice, http, productId])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) {
      setError(t('vendorProductForm.error.name', {}, { defaultValue: 'Product name is required' }))
      return
    }
    const priceNum = parsePrice(price)
    if (priceNum <= 0) {
      setError(t('vendorProductForm.error.price', {}, { defaultValue: 'Enter a positive price' }))
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        price: priceNum,
        category,
      }
      if (isEdit && productId) {
        await http.put(`/api/products/${encodeURIComponent(productId)}`, payload)
        track({
          name: 'product.updated',
          properties: { product_id: productId, name: payload.name, price: payload.price },
        })
      } else {
        const created = await http.post<{ id?: string; data?: { id?: string } }>(
          '/api/products',
          payload,
        )
        const createdBody = created as { id?: string; data?: { id?: string } }
        track({
          name: 'product.created',
          properties: {
            product_id: createdBody?.id ?? createdBody?.data?.id ?? null,
            name: payload.name,
            price: payload.price,
          },
        })
      }
      navigate('/vendor/products')
    } catch (err) {
      setError(
        (err as Error)?.message ||
          t('vendorProductForm.error.publish', {}, { defaultValue: 'Failed to publish' }),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className={cm.cn(
        cm.maxW('full'),
        cm.mxAuto,
        cm.sp('p', 8),
        cm.maxW({ px: 1200 }),
        cm.spaceBetween(8, 'vertical'),
      )}
    >
      <div className={cm.cn(cm.stack(2))}>
        <Link
          to="/vendor/products"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.textSize('sm'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).textColor('primary'),
          )}
        >
          <span className="material-symbols-outlined" style={{ fontSize: '18px' }} aria-hidden>
            arrow_back
          </span>
          {t('vendorProductForm.back', {}, { defaultValue: 'Back to products' })}
        </Link>
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('sky-700'),
            cm.when({ dark: true }).textColor('info'),
          )}
        >
          {isEdit
            ? t('vendorProductForm.eyebrowEdit', {}, { defaultValue: 'Edit listing' })
            : t('vendorProductForm.eyebrow', {}, { defaultValue: 'New listing' })}
        </p>
        <h1
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('4xl'),
            cm.letterSpacing('tight'),
            cm.fontWeight('extrabold'),
            cm.textColor('on-surface'),
          )}
        >
          {t('vendorProductForm.title', {}, { defaultValue: 'Tell shoppers about your piece' })}
        </h1>
      </div>

      <form
        className={cm.cn(
          cm.grid({ cols: 1, gap: 'lg' }),
          cm.when({ from: 'lg' }).gridTemplate([{ fr: 1.5 }, { fr: 1 }]),
        )}
        onSubmit={submit}
        data-testid="vendor-product-form"
      >
        <div className={cm.cn(cm.stack(6))}>
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.cornerRadius('3xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface'),
            )}
          >
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xl'),
                cm.textColor('on-surface'),
              )}
            >
              {t('vendorProductForm.basics.title', {}, { defaultValue: 'Basics' })}
            </h2>
            <label className={cm.cn(cm.stack(1), cm.textSize('sm'))}>
              <span
                className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface-variant'))}
              >
                {t('vendorProductForm.nameLabel', {}, { defaultValue: 'Product name' })}
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Sienna Stoneware Mug — set of 2"
                data-testid="vendor-product-name"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-low'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.transition('colors'),
                )}
              />
            </label>
            <label className={cm.cn(cm.stack(1), cm.textSize('sm'))}>
              <span
                className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface-variant'))}
              >
                {t('form.description', {}, { defaultValue: 'Description' })}
              </span>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t(
                  'vendorProductForm.descriptionPlaceholder',
                  {},
                  { defaultValue: 'Where is it made? What story does it carry?' },
                )}
                data-testid="vendor-product-description"
                className={cm.cn(
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.cornerRadius('xl'),
                  cm.bgColor('surface-container-low'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.when({ on: 'focus' }).borderColor('primary'),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.transition('colors'),
                  cm.resize('none'),
                )}
              />
            </label>
            <div
              className={cm.cn(
                cm.grid({ cols: 1, gap: 'md' }),
                cm.when({ from: 'md' }).gridColumns(2),
              )}
            >
              <label className={cm.cn(cm.stack(1), cm.textSize('sm'))}>
                <span
                  className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface-variant'))}
                >
                  {t('form.price', {}, { defaultValue: 'Price' })}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="$48.00"
                  data-testid="vendor-product-price"
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.transition('colors'),
                    cm.tabularNumbers,
                  )}
                />
              </label>
              <label className={cm.cn(cm.stack(1), cm.textSize('sm'))}>
                <span
                  className={cm.cn(cm.fontWeight('semibold'), cm.textColor('on-surface-variant'))}
                >
                  {t('form.category', {}, { defaultValue: 'Category' })}
                </span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 3),
                    cm.cornerRadius('xl'),
                    cm.bgColor('surface-container-low'),
                    cm.borderWidth(),
                    cm.borderColor('outline-variant'),
                    cm.when({ on: 'focus' }).borderColor('primary'),
                    cm.when({ on: 'focus' }).outline('none'),
                    cm.transition('colors'),
                  )}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {t(`catalog.category.${c.slug}`, {}, { defaultValue: c.label })}
                    </option>
                  ))}
                  {!CATEGORIES.some((c) => c.slug === category) && (
                    <option value={category}>{category}</option>
                  )}
                </select>
              </label>
            </div>
          </section>

          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.cornerRadius('3xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface'),
            )}
          >
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xl'),
                cm.textColor('on-surface'),
              )}
            >
              {t('vendorProductForm.images.title', {}, { defaultValue: 'Photos' })}
            </h2>
            <p className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}>
              {t(
                'vendorProductForm.images.body',
                {},
                {
                  defaultValue:
                    'Drag-and-drop up to 8 images. The first photo becomes the storefront cover.',
                },
              )}
            </p>
            <div
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
                cm.sp('p', 12),
                cm.cornerRadius('2xl'),
                cm.borderWidth(2),
                cm.borderStyle('dashed'),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface-container-low'),
                cm.textAlign('center'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('on-surface-variant'))}
                style={{ fontSize: '40px' }}
                aria-hidden
              >
                add_photo_alternate
              </span>
              <p
                className={cm.cn(cm.fontWeight('bold'), cm.sp('mt', 3), cm.textColor('on-surface'))}
              >
                {t(
                  'vendorProductForm.images.cta',
                  {},
                  { defaultValue: 'Drag photos here or browse' },
                )}
              </p>
              <p className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}>
                {t(
                  'vendorProductForm.images.hint',
                  {},
                  { defaultValue: 'PNG / JPG · max 8MB each' },
                )}
              </p>
            </div>
          </section>

          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(4),
              cm.cornerRadius('3xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface'),
            )}
          >
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xl'),
                cm.textColor('on-surface'),
              )}
            >
              {t('vendorProductForm.variants.title', {}, { defaultValue: 'Variants & inventory' })}
            </h2>
            <table className={cm.cn(cm.w('full'), cm.textSize('sm'))}>
              <thead>
                <tr
                  className={cm.cn(
                    cm.textAlign('left'),
                    cm.textColor('on-surface-variant'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.textSize({ px: 10 }),
                  )}
                >
                  <th className={cm.cn(cm.sp('py', 2))}>
                    {t('vendorProductForm.variants.colVariant', {}, { defaultValue: 'Variant' })}
                  </th>
                  <th>{t('form.price', {}, { defaultValue: 'Price' })}</th>
                  <th>
                    {t(
                      'vendorProductForm.variants.colInventory',
                      {},
                      { defaultValue: 'Inventory' },
                    )}
                  </th>
                </tr>
              </thead>
              <tbody className={cm.cn(cm.divider('y'), cm.dividerColor('outline-variant'))}>
                {[
                  { name: 'Sienna · regular', price: '$48.00', stock: 24 },
                  { name: 'Bone · regular', price: '$48.00', stock: 12 },
                  { name: 'Olive · regular', price: '$50.00', stock: 6 },
                ].map((row) => (
                  <tr key={row.name}>
                    <td className={cm.cn(cm.sp('py', 3), cm.fontWeight('semibold'))}>{row.name}</td>
                    <td className={cm.tabularNumbers}>{row.price}</td>
                    <td className={cm.tabularNumbers}>{row.stock}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>

        <aside className={cm.cn(cm.stack(6))}>
          <section
            className={cm.cn(
              cm.sp('p', 6),
              cm.stack(3),
              cm.cornerRadius('3xl'),
              cm.borderWidth(),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface'),
            )}
          >
            <h2
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.textSize('xl'),
                cm.textColor('on-surface'),
              )}
            >
              {t('vendorProductForm.preview.title', {}, { defaultValue: 'Storefront preview' })}
            </h2>
            <div
              className={cm.cn(
                cm.sp('p', 4),
                cm.cornerRadius('2xl'),
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface-container-low'),
              )}
            >
              <p className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>
                {name ||
                  t(
                    'vendorProductForm.preview.namePlaceholder',
                    {},
                    { defaultValue: 'Product name' },
                  )}
              </p>
              <p className={cm.cn(cm.textColor('on-surface-variant'), cm.textSize('sm'))}>
                {t(
                  `catalog.category.${category}`,
                  {},
                  { defaultValue: CATEGORIES.find((c) => c.slug === category)?.label ?? category },
                )}
              </p>
              <p
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.sp('mt', 2),
                  cm.textColor('on-surface'),
                  cm.tabularNumbers,
                )}
              >
                {price || '$0.00'}
              </p>
            </div>
          </section>

          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
            {error && (
              <p
                className={cm.cn(
                  cm.cornerRadius('2xl'),
                  cm.bgColor('error', 10),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.textSize('sm'),
                  cm.textColor('error'),
                )}
                data-testid="vendor-product-error"
              >
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              data-testid="vendor-product-publish"
              className={cm.cn(
                cm.fontWeight('bold'),
                cm.sp('px', 6),
                cm.sp('py', 4),
                cm.roundedFull,
                cm.bgColor('primary'),
                cm.textColor('on-primary'),
                cm.when({ on: 'hover' }).bgColor('primary-dark'),
                cm.transition('colors'),
                cm.shadow('md'),
                cm.shadowColor('primary', 20),
                cm.when({ on: 'disabled' }).opacity(60),
              )}
            >
              {submitting
                ? t('common.publishingEllipsis', {}, { defaultValue: 'Publishing…' })
                : isEdit
                  ? t('vendorProductForm.saveCta', {}, { defaultValue: 'Save changes' })
                  : t(
                      'vendorProductForm.publishCta',
                      {},
                      { defaultValue: 'Publish to storefront' },
                    )}
            </button>
            <button
              type="button"
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.sp('px', 6),
                cm.sp('py', 3),
                cm.roundedFull,
                cm.borderWidth(),
                cm.borderColor('outline-variant'),
                cm.textColor('on-surface'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.transition('colors'),
              )}
            >
              {t('common.saveDraft', {}, { defaultValue: 'Save draft' })}
            </button>
          </div>
        </aside>
      </form>
    </div>
  )
}

export default VendorProductForm
