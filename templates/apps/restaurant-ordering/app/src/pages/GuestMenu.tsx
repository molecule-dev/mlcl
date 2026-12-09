import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'

import { track } from '@molecule/app-analytics'
import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import {
  addLine,
  cartCount,
  type GuestCart,
  readGuestCart,
  writeGuestCart,
} from '../lib/guest-cart.js'
import { unwrapList } from '../lib/unwrap.js'

interface ApiMenuItem {
  id: string
  name: string
  description?: string
  price: number
  category?: string
  available?: boolean
  user_id?: string
}

export function GuestMenu() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const [params] = useSearchParams()
  const ownerParam = params.get('owner')
  const tableParam = params.get('table')
  const tableNumber = tableParam ? Number(tableParam) : null

  const [items, setItems] = useState<ReadonlyArray<ApiMenuItem>>([])
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [cart, setCart] = useState<GuestCart>(() => readGuestCart())

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    const url = ownerParam
      ? `/api/menu?owner=${encodeURIComponent(ownerParam)}&available=true`
      : '/api/menu?available=true'
    http
      .get(url)
      .then((res) => {
        if (cancelled) return
        const list = unwrapList<ApiMenuItem>(res).filter((i) => i.available !== false)
        setItems(list)
        // Top of the guest ordering funnel: the QR-code menu was viewed.
        void track({
          name: 'menu.viewed',
          properties: { itemCount: list.length, table: tableNumber ?? undefined },
        })
      })
      .catch(() => {
        if (!cancelled)
          setError(t('guestMenu.loadError', {}, { defaultValue: 'Could not load menu.' }))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [http, ownerParam, tableNumber, t])

  useEffect(() => {
    setCart((prev) => {
      const inferredOwner = ownerParam ?? prev.ownerId ?? items[0]?.user_id ?? null
      const next: GuestCart = {
        ownerId: inferredOwner ?? null,
        tableNumber: tableNumber ?? prev.tableNumber,
        lines: prev.lines,
      }
      writeGuestCart(next)
      return next
    })
  }, [items, ownerParam, tableNumber])

  const categories = useMemo(() => {
    const set = new Set<string>()
    items.forEach((i) => {
      if (i.category) set.add(i.category)
    })
    return ['all', ...Array.from(set)]
  }, [items])

  const filtered = filter === 'all' ? items : items.filter((i) => i.category === filter)
  const count = cartCount(cart)

  const handleAdd = useCallback((item: ApiMenuItem) => {
    void track({
      name: 'item.added_to_cart',
      properties: { itemId: item.id, name: item.name },
    })
    setCart((prev) => {
      const next = addLine(prev, {
        id: item.id,
        name: item.name,
        priceCents: Math.round(Number(item.price ?? 0) * 100),
      })
      writeGuestCart({
        ...next,
        ownerId: next.ownerId ?? item.user_id ?? null,
      })
      return { ...next, ownerId: next.ownerId ?? item.user_id ?? null }
    })
  }, [])

  return (
    <div className={cm.cn(cm.minH('screen'), cm.bgColor('background'), cm.sp('pb', 32))}>
      <header
        className={cm.cn(
          cm.sp('px', 5),
          cm.sp('py', 6),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientVia('tertiary'),
          cm.gradientTo('primary'),
          cm.textColor('on-primary'),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
      >
        <div className={cm.cn(cm.maxW('lg'), cm.mxAuto, cm.position('relative'), cm.zIndex(10))}>
          <div className={cm.flex({ align: 'center', gap: 'sm' })}>
            <span
              className={cm.cn(
                cm.w(8),
                cm.h(8),
                cm.roundedFull,
                cm.flex({ align: 'center', justify: 'center' }),
                cm.bgColor('surface', 20),
                cm.backdropBlur('md'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textColor('on-primary'), cm.textSize('base'))}
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                local_fire_department
              </span>
            </span>
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.opacity(80),
              )}
            >
              {tableNumber
                ? t(
                    'guestMenu.eyebrowTable',
                    { table: tableNumber },
                    { defaultValue: 'Table {{table}}' },
                  )
                : t('guestMenu.eyebrow', {}, { defaultValue: 'Guest menu' })}
            </p>
          </div>
          <h1
            className={cm.cn(
              cm.textSize('3xl'),
              cm.sp('mt', 3),
              cm.fontWeight('extrabold'),
              cm.letterSpacing('tight'),
              cm.fontFamily('display'),
            )}
          >
            {t('guestMenu.heading', {}, { defaultValue: 'Welcome — order from your table.' })}
          </h1>
          <p className={cm.cn(cm.textSize('sm'), cm.sp('mt', 2), cm.opacity(90))}>
            {t(
              'guestMenu.subheading',
              {},
              { defaultValue: 'Tap a dish to add. Pay together at the end.' },
            )}
          </p>
        </div>
        <div
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', -24),
            cm.offset('bottom', -24),
            cm.w(64),
            cm.h(64),
            cm.cornerRadius('full'),
            cm.bgColor('surface', 10),
            cm.blur('3xl'),
          )}
          aria-hidden="true"
        />
      </header>

      <main
        className={cm.cn(cm.maxW('lg'), cm.mxAuto, cm.sp('px', 5), cm.sp('py', 6), cm.stack(6))}
      >
        {error ? (
          <p
            data-testid="guestmenu-error"
            className={cm.cn(cm.sp('py', 4), cm.textCenter, cm.textColor('error'))}
          >
            {error}
          </p>
        ) : null}

        {categories.length > 1 ? (
          <nav
            className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.overflow('auto', 'x'))}
            aria-label={t('guestMenu.categoryNavLabel', {}, { defaultValue: 'Menu categories' })}
          >
            {categories.map((c) => {
              const active = filter === c
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setFilter(c)}
                  className={cm.cn(
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('semibold'),
                    cm.roundedFull,
                    cm.whiteSpace('nowrap'),
                    cm.transition('colors'),
                    active
                      ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                      : cm.cn(
                          cm.bgColor('surface-container-low'),
                          cm.textColor('on-surface-variant'),
                        ),
                  )}
                >
                  {c === 'all' ? t('status.all', {}, { defaultValue: 'All' }) : c}
                </button>
              )
            })}
          </nav>
        ) : null}

        {loading ? (
          <p className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}>
            {t('guestMenu.loading', {}, { defaultValue: 'Loading menu…' })}
          </p>
        ) : filtered.length === 0 ? (
          <p
            data-testid="guestmenu-empty"
            className={cm.cn(cm.sp('py', 16), cm.textCenter, cm.textColor('on-surface-variant'))}
          >
            {t(
              'guestMenu.empty',
              {},
              { defaultValue: 'This restaurant has not published a menu yet.' },
            )}
          </p>
        ) : (
          <div className={cm.stack(4)}>
            {filtered.map((item) => (
              <article
                key={item.id}
                data-testid={`guestmenu-item-${item.id}`}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'md' }),
                  cm.sp('p', 3),
                  cm.bgColor('surface-container-lowest'),
                  cm.cornerRadius('xl'),
                  cm.shadow('sm'),
                )}
              >
                <div
                  className={cm.cn(
                    cm.w(20),
                    cm.h(20),
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.cornerRadius('lg'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary', 20),
                    cm.gradientTo('tertiary', 20),
                    cm.flexShrink(0),
                  )}
                >
                  <span
                    className={cm.cn(
                      cm.iconGlyphFont,
                      cm.textSize('3xl'),
                      cm.textColor('primary', 40),
                    )}
                    aria-hidden="true"
                  >
                    restaurant
                  </span>
                </div>
                <div className={cm.flex1}>
                  <p
                    className={cm.cn(
                      cm.textSize('base'),
                      cm.fontWeight('semibold'),
                      cm.fontFamily('display'),
                    )}
                  >
                    {item.name}
                  </p>
                  {item.description && (
                    <p
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.sp('mt', 1),
                        cm.textColor('on-surface-variant'),
                        cm.lineClamp(2),
                      )}
                    >
                      {item.description}
                    </p>
                  )}
                  <p
                    className={cm.cn(
                      cm.textSize('sm'),
                      cm.sp('mt', 1),
                      cm.fontWeight('extrabold'),
                      cm.tabularNumbers,
                      cm.textColor('primary'),
                    )}
                  >
                    ${Number(item.price ?? 0).toFixed(2)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleAdd(item)}
                  data-testid={`guestmenu-add-${item.id}`}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(10),
                    cm.h(10),
                    cm.roundedFull,
                    cm.bgColor('primary'),
                    cm.textColor('on-primary'),
                    cm.when({ on: 'hover' }).bgColor('primary', 90),
                    cm.transition('colors'),
                  )}
                  aria-label={t(
                    'guestMenu.addToCart',
                    { name: item.name },
                    { defaultValue: 'Add {{name}} to cart' },
                  )}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'))} aria-hidden="true">
                    add
                  </span>
                </button>
              </article>
            ))}
          </div>
        )}
      </main>

      {count > 0 && (
        <Link
          to="/cart"
          data-testid="guestmenu-view-cart"
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('px', 5),
            cm.sp('py', 4),
            cm.position('fixed'),
            cm.offset('bottom', 4),
            cm.offset('left', '1/2'),
            cm.translateX('-1/2'),
            cm.w('[min(94vw,28rem)]'),
            cm.cornerRadius('full'),
            cm.bgColor('primary'),
            cm.textColor('on-primary'),
            cm.shadow('2xl'),
            cm.shadowColor('primary', 30),
            cm.when({ on: 'hover' }).bgColor('primary', 90),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.fontWeight('bold'))}>
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))} aria-hidden="true">
              shopping_basket
            </span>
            {t('guestMenu.viewCart', { count }, { defaultValue: 'View cart · {{count}} items' })}
          </span>
          <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
            arrow_forward
          </span>
        </Link>
      )}
    </div>
  )
}
