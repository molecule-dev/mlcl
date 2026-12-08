import { Link, useLocation } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface MobileNavItem {
  to: string
  labelKey: string
  labelDefault: string
  /** data-mol-id suffix — distinct from the desktop HeaderNav ids so the
   * `[data-mol-id^=…]` locator rule (no shared prefixes) stays true. */
  id: string
  authOnly?: boolean
}

const ITEMS: MobileNavItem[] = [
  { to: '/catalog', labelKey: 'landing.nav.shop', labelDefault: 'Shop', id: 'shop' },
  { to: '/cart', labelKey: 'nav.cart', labelDefault: 'Cart', id: 'cart', authOnly: true },
  { to: '/orders', labelKey: 'nav.orders', labelDefault: 'Orders', id: 'orders', authOnly: true },
  {
    to: '/vendor/dashboard',
    labelKey: 'nav.sell',
    labelDefault: 'Sell',
    id: 'sell',
    authOnly: true,
  },
  {
    to: '/notifications',
    labelKey: 'settings.notifications',
    labelDefault: 'Alerts',
    id: 'notifications',
    authOnly: true,
  },
]

/**
 * Mobile chip navigation (below the `md` breakpoint) — the shared AppHeader
 * hides its inline nav links under 768px, which left phones with no way to
 * reach Cart / Orders / Sell except the user menu. Fleet pattern: keep the
 * top bar minimal and expose the primary destinations as a horizontally
 * scrollable chip row that sticks below it. Hidden at `md:` and up, where the
 * inline header nav takes over.
 *
 * Text-only chips on purpose: the bonded icon set is a small curated subset
 * and `<Icon>` throws on names outside it, while the raw material-symbols
 * font may not carry a given glyph — labels carry the meaning either way.
 */
export function MobileNav() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isAuthenticated = useIsAuthenticated()
  const location = useLocation()

  const visible = ITEMS.filter((item) => !item.authOnly || isAuthenticated)
  if (visible.length === 0) return null

  return (
    <nav
      aria-label={t('nav.primaryNavigation', {}, { defaultValue: 'Primary navigation' })}
      className={cm.cn(
        cm.hiddenFrom('md'),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(30),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant'),
        cm.bgColor('surface', 95),
        cm.backdropBlur(),
      )}
    >
      <div
        className={cm.cn(
          cm.display('flex'),
          cm.alignItems('center'),
          cm.gap(1),
          cm.overflow('auto', 'x'),
          cm.sp('px', 2),
          cm.sp('py', 1.5),
          cm.hideScrollbar,
        )}
      >
        {visible.map((item) => {
          const active =
            item.to === '/catalog'
              ? location.pathname === '/' ||
                location.pathname.startsWith('/catalog') ||
                location.pathname.startsWith('/products')
              : location.pathname.startsWith(item.to)
          return (
            <Link
              key={item.id}
              to={item.to}
              data-mol-id={`mnav-${item.id}`}
              aria-current={active ? 'page' : undefined}
              className={cm.cn(
                cm.flexShrink(0),
                cm.whiteSpace('nowrap'),
                cm.cornerRadius('full'),
                cm.sp('px', 3.5),
                cm.sp('py', 2),
                cm.textSize('sm'),
                cm.fontWeight('semibold'),
                cm.transition('colors'),
                cm.minH({ px: 40 }),
                cm.display('flex'),
                cm.alignItems('center'),
                active
                  ? cm.cn(cm.bgColor('primary', 10), cm.textColor('primary'))
                  : cm.cn(
                      cm.textColor('on-surface-variant'),
                      cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                    ),
              )}
            >
              {t(item.labelKey, {}, { defaultValue: item.labelDefault })}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

export default MobileNav
