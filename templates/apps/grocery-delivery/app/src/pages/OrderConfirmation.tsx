import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { StatusTimeline } from '@molecule/app-status-timeline-react'
import { getClassMap } from '@molecule/app-ui'

import { unwrapSingle } from '../lib/unwrap.js'

const STEPS = [
  { key: 'placed', defaultLabel: 'Order placed' },
  { key: 'shopping', defaultLabel: 'Picking your items' },
  { key: 'packed', defaultLabel: 'Packed and ready' },
  { key: 'on_the_way', defaultLabel: 'On the way' },
  { key: 'delivered', defaultLabel: 'Delivered' },
] as const

interface OrderItem {
  id: string
  name?: string
  qty: number
  price_cents: number
}

interface Order {
  id: string
  status?: string
  items?: OrderItem[]
  subtotal_cents?: number
  delivery_fee_cents?: number
  tip_cents?: number
  tax_cents?: number
  total_cents?: number
  delivery_slot?: string
  address?: string
}

function fmt(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`
}

export function OrderConfirmation() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const { id } = useParams<{ id: string }>()

  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    http
      .get(`/api/orders/${id}`)
      .then((res) => unwrapSingle<Order>(res))
      .then((o) => {
        if (!cancelled) setOrder(o)
      })
      .catch(() => {
        if (!cancelled) setOrder(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, id])

  const items = order?.items ?? []
  const subtotal = order?.subtotal_cents ?? items.reduce((s, i) => s + i.qty * i.price_cents, 0)
  const deliveryFee = order?.delivery_fee_cents ?? 0
  const tip = order?.tip_cents ?? 0
  const tax = order?.tax_cents ?? Math.round(subtotal * 0.0875)
  const total = order?.total_cents ?? subtotal + deliveryFee + tip + tax
  const slot =
    order?.delivery_slot ??
    t('orderConfirmation.slotSample', {}, { defaultValue: 'your scheduled window' })
  const address =
    order?.address ??
    t('orderConfirmation.address', {}, { defaultValue: '742 Evergreen Terrace, Springfield 54321' })
  const currentStep =
    (order?.status as 'placed' | 'shopping' | 'packed' | 'on_the_way' | 'delivered' | undefined) ??
    'placed'

  return (
    <div
      className={cm.cn(
        cm.maxW('5xl'),
        cm.sp('px', 6),
        cm.sp('py', 10),
        cm.mxAuto,
        cm.spaceBetween(8, 'vertical'),
      )}
    >
      <section
        className={cm.cn(
          cm.position('relative'),
          cm.overflow('hidden'),
          cm.cornerRadius({ rem: 2 }),
          cm.textAlign('center'),
          cm.sp('p', 10),
          cm.when({ from: 'lg' }).sp('p', 14),
          cm.textColor('white'),
          cm.shadow('2xl'),
        )}
        style={{
          background:
            'linear-gradient(135deg, var(--color-gradient-start) 0%, var(--color-gradient-mid) 50%, var(--color-gradient-end) 100%)',
        }}
      >
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -20),
            cm.offset('bottom', -20),
            cm.w(72),
            cm.h(72),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 15),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
          aria-hidden="true"
        />
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('left', -20),
            cm.offset('top', -20),
            cm.w(56),
            cm.h(56),
            cm.cornerRadius('full'),
            cm.bgColor('lime-300', 30),
            cm.blur('3xl'),
            cm.pointerEvents('none'),
          )}
          aria-hidden="true"
        />

        <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
          <div
            className={cm.cn(
              cm.sp('mx', 'auto'),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.w(20),
              cm.h(20),
              cm.cornerRadius('full'),
              cm.bgColor('surface'),
              cm.shadow('xl'),
              cm.sp('mb', 6),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize('5xl'), cm.textColor('primary-dark'))}
              aria-hidden="true"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              check_circle
            </span>
          </div>
          <p
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('white', 80),
              cm.sp('mb', 2),
            )}
          >
            {t('orderConfirmation.eyebrow', {}, { defaultValue: 'Order confirmed' })}
          </p>
          <h1
            className={cm.cn(
              cm.textSize('4xl'),
              cm.when({ from: 'md' }).textSize('5xl'),
              cm.fontWeight('black'),
              cm.letterSpacing('tight'),
            )}
            style={{ fontFamily: 'DM Sans, sans-serif' }}
          >
            {t('orderConfirmation.heading', {}, { defaultValue: 'Order placed!' })}
          </h1>
          <p
            className={cm.cn(
              cm.textSize('base'),
              cm.when({ from: 'md' }).textSize('lg'),
              cm.textColor('white', 90),
              cm.sp('mt', 3),
              cm.maxW('xl'),
              cm.sp('mx', 'auto'),
            )}
          >
            {t(
              'orderConfirmation.subheading',
              { slot },
              { defaultValue: 'Your bushel arrives during {{slot}}.' },
            )}
          </p>
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(2),
              cm.sp('mt', 4),
              cm.sp('px', 4),
              cm.sp('py', 1.5),
              cm.cornerRadius('full'),
              cm.textSize('xs'),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('surface', 20),
              cm.backdropBlur('md'),
            )}
            data-test="order-ref"
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))} aria-hidden="true">
              tag
            </span>
            {t(
              'orderConfirmation.orderRef',
              { id: order?.id ?? id ?? '' },
              { defaultValue: '#{{id}}' },
            )}
          </span>
        </div>
      </section>

      <div
        className={cm.cn(
          cm.grid({ gap: 'lg' }),
          cm.gridColumns(1),
          cm.when({ from: 'lg' }).gridColumns(12),
        )}
      >
        <section
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(7),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.sp('p', 6),
          )}
        >
          <header className={cm.sp('mb', 4)}>
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('primary-dark'),
                cm.sp('mb', 1),
              )}
            >
              {t('orderConfirmation.progressEyebrow', {}, { defaultValue: 'What happens next' })}
            </p>
            <h2
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('extrabold'),
                cm.letterSpacing('tight'),
              )}
              style={{ fontFamily: 'DM Sans, sans-serif' }}
            >
              {t('orderConfirmation.progressHeading', {}, { defaultValue: 'Order progress' })}
            </h2>
          </header>
          <StatusTimeline
            currentKey={currentStep}
            steps={STEPS.map((s) => ({
              key: s.key,
              label: t(`orderConfirmation.step.${s.key}`, {}, { defaultValue: s.defaultLabel }),
            }))}
          />
        </section>

        <aside
          className={cm.cn(
            cm.when({ from: 'lg' }).columnSpan(5),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('2xl'),
            cm.shadow('sm'),
            cm.sp('p', 6),
            cm.spaceBetween(4, 'vertical'),
          )}
        >
          <div>
            <p
              className={cm.cn(
                cm.textSize({ px: 11 }),
                cm.fontWeight('black'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
                cm.sp('mb', 2),
              )}
            >
              {t('orderConfirmation.summaryHeading', {}, { defaultValue: 'Order summary' })}
            </p>
            <ul
              className={cm.cn(cm.textSize('sm'), cm.spaceBetween(1.5, 'vertical'))}
              data-test="order-items"
            >
              {loading ? (
                <li className={cm.textColor('on-surface-variant')}>
                  {t('common.loadingEllipsis', {}, { defaultValue: 'Loading…' })}
                </li>
              ) : items.length === 0 ? (
                <li className={cm.textColor('on-surface-variant')}>
                  {t('orderConfirmation.noItems', {}, { defaultValue: 'No items.' })}
                </li>
              ) : (
                items.map((item, idx) => (
                  <li
                    key={item.id ?? idx}
                    className={cm.cn(cm.display('flex'), cm.alignItems('baseline'), cm.gap(2))}
                  >
                    <span
                      className={cm.cn(
                        cm.display('inline-flex'),
                        cm.alignItems('center'),
                        cm.justifyContent('center'),
                        cm.w(5),
                        cm.h(5),
                        cm.cornerRadius('full'),
                        cm.bgColor('primary', 10),
                        cm.textColor('primary-dark'),
                        cm.textSize({ px: 10 }),
                        cm.fontWeight('black'),
                        cm.tabularNumbers,
                      )}
                    >
                      {item.qty}
                    </span>
                    <span className={cm.cn(cm.flexFactor(1), cm.textColor('on-surface'))}>
                      {item.name ??
                        t('orderConfirmation.itemFallback', {}, { defaultValue: 'Item' })}
                    </span>
                    <span
                      className={cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.tabularNumbers,
                        cm.textSize({ px: 12 }),
                      )}
                    >
                      {fmt(item.qty * item.price_cents)}
                    </span>
                  </li>
                ))
              )}
            </ul>
          </div>

          <div
            className={cm.cn(
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.sp('pt', 3),
              cm.spaceBetween(1.5, 'vertical'),
              cm.textSize('sm'),
            )}
          >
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
                {fmt(subtotal)}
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
                {t('orderConfirmation.delivery', {}, { defaultValue: 'Delivery' })}
              </span>
              <span className={cm.cn(cm.fontWeight('semibold'), cm.tabularNumbers)}>
                {deliveryFee === 0 ? t('nav.free', {}, { defaultValue: 'Free' }) : fmt(deliveryFee)}
              </span>
            </div>
            {tip > 0 ? (
              <div
                className={cm.cn(
                  cm.display('flex'),
                  cm.alignItems('baseline'),
                  cm.justifyContent('between'),
                )}
              >
                <span className={cm.textColor('on-surface-variant')}>
                  {t('orderConfirmation.tip', {}, { defaultValue: 'Tip' })}
                </span>
                <span className={cm.cn(cm.fontWeight('semibold'), cm.tabularNumbers)}>
                  {fmt(tip)}
                </span>
              </div>
            ) : null}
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
                {fmt(tax)}
              </span>
            </div>
            <div
              className={cm.cn(
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('outline-variant', undefined, 40),
                cm.sp('pt', 2),
                cm.sp('mt', 2),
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
                data-test="order-total"
                style={{ fontFamily: 'DM Sans, sans-serif' }}
              >
                {fmt(total)}
              </span>
            </div>
          </div>

          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.sp('pt', 2),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 40),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize('base'),
                cm.verticalAlign('middle'),
                cm.sp('mr', 1),
                cm.textColor('primary-dark'),
              )}
              aria-hidden="true"
            >
              place
            </span>
            {address}
          </p>
        </aside>
      </div>

      <div
        className={cm.cn(cm.flex({ align: 'center', justify: 'center', gap: 'md', wrap: 'wrap' }))}
      >
        <Link
          to={`/order/${id ?? ''}`}
          className={cm.cn(
            cm.sp('px', 8),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.cornerRadius('full'),
            cm.when({ on: 'hover' }).shadow('lg'),
            cm.transition('shadow'),
          )}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            local_shipping
          </span>
          {t('orderConfirmation.trackCta', {}, { defaultValue: 'Track order' })}
        </Link>
        <Link
          to="/shop"
          className={cm.cn(
            cm.sp('px', 8),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.display('inline-flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.borderWidth(2),
            cm.borderColor('primary'),
            cm.textColor('primary-dark'),
            cm.cornerRadius('full'),
            cm.when({ on: 'hover' }).bgColor('primary', 5),
            cm.transition('colors'),
          )}
        >
          <span className="material-symbols-outlined" aria-hidden="true">
            storefront
          </span>
          {t('orderConfirmation.continueCta', {}, { defaultValue: 'Continue shopping' })}
        </Link>
      </div>
    </div>
  )
}
