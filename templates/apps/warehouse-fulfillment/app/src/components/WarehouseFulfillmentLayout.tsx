import { NavLink, Outlet } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

/**
 * Sorthaus shell layout — the shared `ResponsiveAppShell` from
 * `@molecule/app-ui-react` composed to this app's fixed navy sidebar
 * (#0f172a per DESIGN.md): a mobile-only top bar (the shell renders the 44px
 * menu trigger itself), a ≥768px sidebar, a <768px dialog drawer carrying the
 * same nav (full APG contract — focus trap, Escape/backdrop close, scroll
 * lock, auto-close on navigation), and one `<Outlet />` so pages mount
 * exactly once at any width. The dock team works on phones, so the shell
 * must not assume a desktop viewport — the former hand-rolled hamburger
 * button, drawer open state and Escape/backdrop handlers are deleted with
 * the old shell.
 *
 * Chrome kept app-local: the navy brand pass (`bg-[var(--color-sidebar)]`
 * className override — the sanctioned tailwind-merge extension point) and
 * the desktop sticky search header (a non-duplicating CSS swap — this app
 * has no drawer search, so exactly one search form exists per width). Page
 * padding wraps the routed content inside `.Content`; larger 44px touch
 * targets per DESIGN.md's "Touch-friendly" principle.
 */
export function WarehouseFulfillmentLayout() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const auth = useAuth() as {
    user?: { name?: string; avatar?: string; email?: string; role?: string }
    signOut?: () => void
    logout?: () => void
  }
  const user = auth.user
  const signOut = auth.signOut ?? auth.logout
  const userName =
    user?.name || t('warehouseFulfillmentLayout.defaultUser', {}, { defaultValue: 'Floor lead' })

  type NavItem = { to: string; icon: string; labelKey: string; labelDefault: string }
  type NavSection = { titleKey: string; titleDefault: string; items: NavItem[] }

  const sections: NavSection[] = [
    {
      titleKey: 'warehouseFulfillmentLayout.sectionFloor',
      titleDefault: 'Floor',
      items: [
        {
          to: '/dashboard',
          icon: 'space_dashboard',
          labelKey: 'warehouseFulfillmentLayout.dashboard',
          labelDefault: 'Dashboard',
        },
        {
          to: '/scan',
          icon: 'qr_code_scanner',
          labelKey: 'warehouseFulfillmentLayout.scanner',
          labelDefault: 'Scanner',
        },
        {
          to: '/notifications',
          icon: 'notifications',
          labelKey: 'warehouseFulfillmentLayout.notifications',
          labelDefault: 'Notifications',
        },
      ],
    },
    {
      titleKey: 'warehouseFulfillmentLayout.sectionFulfillment',
      titleDefault: 'Fulfillment',
      items: [
        {
          to: '/orders',
          icon: 'list_alt',
          labelKey: 'warehouseFulfillmentLayout.orders',
          labelDefault: 'Orders',
        },
        {
          to: '/shipments',
          icon: 'local_shipping',
          labelKey: 'warehouseFulfillmentLayout.shipments',
          labelDefault: 'Shipments',
        },
        {
          to: '/receiving',
          icon: 'move_to_inbox',
          labelKey: 'warehouseFulfillmentLayout.receiving',
          labelDefault: 'Receiving',
        },
        {
          to: '/returns',
          icon: 'undo',
          labelKey: 'warehouseFulfillmentLayout.returns',
          labelDefault: 'Returns',
        },
      ],
    },
    {
      titleKey: 'warehouseFulfillmentLayout.sectionWarehouse',
      titleDefault: 'Warehouse',
      items: [
        {
          to: '/inventory',
          icon: 'inventory_2',
          labelKey: 'warehouseFulfillmentLayout.inventory',
          labelDefault: 'Inventory',
        },
        {
          to: '/locations',
          icon: 'warehouse',
          labelKey: 'warehouseFulfillmentLayout.locations',
          labelDefault: 'Locations',
        },
        {
          to: '/reports',
          icon: 'monitoring',
          labelKey: 'warehouseFulfillmentLayout.reports',
          labelDefault: 'Reports',
        },
      ],
    },
    {
      titleKey: 'warehouseFulfillmentLayout.sectionAccount',
      titleDefault: 'Account',
      items: [
        {
          to: '/profile',
          icon: 'badge',
          labelKey: 'warehouseFulfillmentLayout.profile',
          labelDefault: 'Profile',
        },
        {
          to: '/settings',
          icon: 'settings',
          labelKey: 'warehouseFulfillmentLayout.settings',
          labelDefault: 'Settings',
        },
      ],
    },
  ]

  // Navy brand pass — the shared shell ships `cm.surface`; the last-wins
  // tailwind-merge in `cm.cn` lets these className overrides recolor the
  // Sidebar and Drawer to the navy rail with white text.
  const navy = cm.cn(cm.bgColor({ var: '--color-sidebar' }), cm.textColor('white'))

  const navLabel = t(
    'warehouseFulfillmentLayout.drawerAria',
    {},
    { defaultValue: 'Navigation menu' },
  )

  // ONE nav element for both breakpoints — the Sidebar and the Drawer receive
  // the same element, and only the mounted breakpoint instantiates it, so the
  // links are never duplicated in the DOM. NavLink applies
  // `aria-current="page"` on the active link itself; the shell closes the
  // drawer on navigation, so links carry no onClick close.
  const nav = sections.map((section) => (
    <div key={section.titleKey} className={cm.cn(cm.sp('mt', 5))}>
      <p
        className={cm.cn(
          cm.sp('px', 3),
          cm.sp('mb', 2),
          cm.textSize({ px: 10 }),
          cm.fontWeight('bold'),
          cm.textTransform('uppercase'),
          cm.letterSpacing({ em: 0.2 }),
          cm.textColor('white', 50),
        )}
      >
        {t(section.titleKey, {}, { defaultValue: section.titleDefault })}
      </p>
      <ul className={cm.stack(1)}>
        {section.items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.to === '/dashboard'}
              className={({ isActive }) =>
                cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.sp('px', 3),
                  cm.sp('py', 2),
                  cm.textSize('sm'),
                  cm.cornerRadius('md'),
                  cm.transition('colors'),
                  isActive
                    ? cm.cn(
                        cm.bgColor('primary', 15),
                        cm.textColor('white'),
                        cm.fontWeight('semibold'),
                        cm.borderWidth({ px: 3 }, 'left'),
                        cm.borderColor('primary'),
                      )
                    : cm.cn(
                        cm.textColor('white', 70),
                        cm.when({ on: 'hover' }).bgColor('surface', 5),
                        cm.when({ on: 'hover' }).textColor('white'),
                      ),
                )
              }
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                data-icon={item.icon}
              >
                {item.icon}
              </span>
              <span>{t(item.labelKey, {}, { defaultValue: item.labelDefault })}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  ))

  // Brand block — leads the desktop sidebar (inside `children`; the shared
  // Sidebar has no header slot) and heads the mobile drawer (in the shell
  // `header` slot, next to the close button). Breakpoint-exclusive mounts,
  // so never duplicated.
  const brandBlock = (
    <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
      <BrandWordmark
        as="span"
        size="md"
        invert
        subtitle={t(
          'warehouseFulfillmentLayout.brandSubtitle',
          {},
          { defaultValue: 'Fulfillment Console' },
        )}
      />
    </div>
  )

  // Operator block — the identity card + sign-out, the footer of both the
  // Sidebar and the Drawer (the shell's footer row owns the border + padding).
  const operatorBlock = (
    <>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('mb', 3))}>
        <div
          className={cm.cn(
            cm.h(9),
            cm.w(9),
            cm.cornerRadius('full'),
            cm.gradientDirection('br'),
            cm.gradientFrom('primary'),
            cm.gradientTo('secondary'),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
          )}
        >
          {userName.slice(0, 1).toUpperCase()}
        </div>
        <div className={cm.cn(cm.minW(0), cm.flexFactor(1))}>
          <p className={cm.cn(cm.textSize('sm'), cm.fontWeight('semibold'), cm.textTruncate)}>
            {userName}
          </p>
          <p className={cm.cn(cm.textTruncate, cm.textSize({ px: 11 }), cm.textColor('white', 55))}>
            {user?.role ||
              t('warehouseFulfillmentLayout.role', {}, { defaultValue: 'Dock supervisor' })}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => signOut?.()}
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
          cm.w('full'),
          cm.sp('py', 2),
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.cornerRadius('md'),
          cm.borderWidth(),
          cm.borderColor('surface', undefined, 10),
          cm.textColor('white', 70),
          cm.when({ on: 'hover' }).bgColor('surface', 5),
          cm.when({ on: 'hover' }).textColor('white'),
          cm.transition('colors'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wider'),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))} data-icon="logout">
          logout
        </span>
        {t('settings.logOut', {}, { defaultValue: 'Sign out' })}
      </button>
    </>
  )

  // Notifications bell — the TopBar action on mobile, the desktop search
  // header's trail on desktop (breakpoint-exclusive mounts).
  const notificationsBell = (className: string) => (
    <NavLink
      to="/notifications"
      aria-label={t(
        'warehouseFulfillmentLayout.notificationsAria',
        {},
        { defaultValue: 'Open notifications' },
      )}
      className={className}
    >
      <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }))} data-icon="notifications">
        notifications
      </span>
      <span
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 2),
          cm.offset('top', 2),
          cm.h(2),
          cm.w(2),
          cm.cornerRadius('full'),
          cm.bgColor('error'),
          cm.ring(2),
          cm.ringColor('surface'),
        )}
        aria-hidden="true"
      />
    </NavLink>
  )

  return (
    <ResponsiveAppShell sidebarWidth="lg">
      {/*
        Mobile top bar (<768px). The shell renders the 44px menu trigger
        itself; the brand and the floor shortcuts keep their pre-migration
        slots. On desktop this bar does not mount — the sidebar carries the
        brand and the search header carries the shortcuts.
      */}
      <ResponsiveAppShell.TopBar
        mobileOnly
        brand={
          <div className={cm.cn(cm.minW(0))}>
            <BrandWordmark
              as="span"
              size="sm"
              subtitle={t(
                'warehouseFulfillmentLayout.brandSubtitle',
                {},
                { defaultValue: 'Fulfillment Console' },
              )}
            />
          </div>
        }
        actions={
          <>
            <NavLink
              to="/scan"
              aria-label={t(
                'warehouseFulfillmentLayout.scanAria',
                {},
                { defaultValue: 'Open scanner' },
              )}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.display('inline-flex'),
                cm.h(11),
                cm.w(11),
                cm.cornerRadius('lg'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-dark'),
                cm.textColor('on-primary'),
                cm.shadow(),
                cm.shadowColor('primary', 30),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }))}
                data-icon="qr_code_scanner"
              >
                qr_code_scanner
              </span>
            </NavLink>
            {notificationsBell(
              cm.cn(
                'relative inline-flex h-11 w-11',
                cm.flex({ align: 'center', justify: 'center' }),
                'rounded-lg text-on-surface-variant hover:bg-background-secondary hover:text-on-surface transition-colors',
              ),
            )}
          </>
        }
      />

      {/*
        Desktop sidebar (≥768px): the navy rail with the brand row leading the
        nav column and the operator block in the bordered footer row.
      */}
      <ResponsiveAppShell.Sidebar
        className={navy}
        footer={
          /* Operator block + a styled theme/account row — white-on-navy
             tokens so the controls don't render bare (or invisible) on the
             navy rail. */
          <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.w('full'))}>
            {operatorBlock}
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
                cm.w('full'),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('white', undefined, 15),
                cm.sp('pt', 3),
              )}
            >
              <div
                className={cm.cn(
                  cm.textColor('white', 70),
                  cm.when({ on: 'hover' }).textColor('white'),
                  cm.transition('colors'),
                )}
              >
                <UserMenu />
              </div>
              <div
                className={cm.cn(
                  cm.textColor('white', 70),
                  cm.when({ on: 'hover' }).textColor('white'),
                  cm.transition('colors'),
                  cm.cornerRadius('lg'),
                  cm.when({ on: 'hover' }).bgColor('white', 10),
                )}
              >
                <ThemeToggle />
              </div>
            </div>
          </div>
        }
      >
        <div className={cm.cn(cm.sp('px', 6), cm.sp('pt', 6), cm.sp('pb', 2))}>{brandBlock}</div>
        {/* The shell's Sidebar already renders the <nav> landmark; this wrapper
            only carries the rail's padding + internal scroll. */}
        <div
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('pb', 4),
            cm.flexFactor(1),
            cm.overflow('auto', 'y'),
          )}
        >
          {nav}
        </div>
      </ResponsiveAppShell.Sidebar>

      {/*
        Mobile drawer (<768px): the full dialog panel over the same nav, with
        the brand in the header row (next to the shell's close button) and the
        operator block in the footer. `h-full` restores the full-height
        left-panel geometry (the shared panel ships no height token).
      */}
      <ResponsiveAppShell.Drawer
        className={cm.cn(navy, cm.h('full'))}
        navLabel={navLabel}
        header={brandBlock}
        footer={operatorBlock}
      >
        <div className={cm.cn(cm.sp('px', 3), cm.sp('pb', 4))}>{nav}</div>
      </ResponsiveAppShell.Drawer>

      <ResponsiveAppShell.Content>
        {/*
          Desktop top bar — global search + scan CTA + account shortcuts.
          Content-column chrome the mobile-only TopBar replaces below md
          (a non-duplicating CSS swap: exactly one bar is visible per width).
        */}
        <header
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
            cm.sp('px', 8),
            cm.position('sticky'),
            cm.offset('top', 0),
            cm.zIndex(30),
            cm.display('hidden'),
            cm.h(16),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 60),
            cm.bgColor('surface', 80),
            cm.backdropBlur('md'),
            cm.when({ from: 'md' }).display('flex'),
          )}
        >
          <div
            className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), cm.flexFactor(1), cm.minW(0))}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('px', 4),
                cm.h(10),
                cm.w('full'),
                cm.maxW({ px: 480 }),
                cm.cornerRadius('lg'),
                cm.borderWidth(),
                cm.borderColor('transparent'),
                cm.bgColor('background-secondary'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'focus-within' }).borderColor('primary'),
                cm.when({ on: 'focus-within' }).bgColor('surface'),
                cm.transition('colors'),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} data-icon="search">
                search
              </span>
              <input
                type="search"
                aria-label={t(
                  'warehouseFulfillmentLayout.searchAria',
                  {},
                  { defaultValue: 'Search orders, SKUs, bins' },
                )}
                placeholder={t(
                  'warehouseFulfillmentLayout.searchPlaceholder',
                  {},
                  { defaultValue: 'Search orders, SKUs, bins…' },
                )}
                className={cm.cn(
                  cm.w('full'),
                  cm.bgColor('transparent'),
                  cm.borderStyle('none'),
                  cm.outline('none'),
                  cm.textSize('sm'),
                  cm.textColor('on-surface'),
                  cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
                )}
              />
              <kbd
                className={cm.cn(
                  cm.display('hidden'),
                  cm.when({ from: 'md' }).display('inline-flex'),
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.h(5),
                  cm.minW({ px: 20 }),
                  cm.cornerRadius('default'),
                  cm.borderWidth(),
                  cm.borderColor('outline-variant'),
                  cm.bgColor('surface'),
                  cm.sp('px', 1.5),
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 10 }),
                  cm.textColor('on-surface-variant'),
                )}
              >
                /
              </kbd>
            </div>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            <NavLink
              to="/scan"
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.sp('px', 4),
                cm.h(10),
                cm.fontWeight('bold'),
                cm.textSize('xs'),
                cm.cornerRadius('lg'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('primary-dark'),
                cm.textColor('on-primary'),
                cm.shadow(),
                cm.shadowColor('primary', 30),
                cm.when({ on: 'hover' }).opacity(95),
                cm.transition('all'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wider'),
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                data-icon="qr_code_scanner"
              >
                qr_code_scanner
              </span>
              {t('warehouseFulfillmentLayout.scanCta', {}, { defaultValue: 'Scan' })}
            </NavLink>
            {notificationsBell(
              cm.cn(
                cm.position('relative'),
                cm.display('inline-flex'),
                cm.h(10),
                cm.w(10),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.cornerRadius('full'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('background-secondary'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              ),
            )}
            <NavLink
              to="/profile"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.h(9),
                cm.w(9),
                cm.cornerRadius('full'),
                cm.ring(2),
                cm.ringColor('outline-variant'),
                cm.overflow('hidden'),
                cm.textColor('white'),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.fontWeight('bold'),
                cm.textSize('sm'),
                cm.gradientDirection('br'),
                cm.gradientFrom('primary'),
                cm.gradientTo('secondary'),
              )}
            >
              {userName.slice(0, 1).toUpperCase()}
            </NavLink>
          </div>
        </header>

        {/* Page padding wraps the routed content — `.Content` stays a bare <main>. */}
        <div
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 6),
            cm.when({ from: 'md' }).sp('px', 8),
            cm.when({ from: 'md' }).sp('py', 8),
          )}
        >
          <Outlet />
        </div>
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}

export default WarehouseFulfillmentLayout
