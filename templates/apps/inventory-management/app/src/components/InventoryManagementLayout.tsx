import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router'

import { useAuth, useTheme, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Icon, ResponsiveAppShell } from '@molecule/app-ui-react'

import { BrandWordmark } from './BrandWordmark.js'
import { UserMenu } from './UserMenu.js'

/**
 * Inventory shell layout — the shared `ResponsiveAppShell` composed to this
 * app's Locus design (deep navy `#0f1729` rail via `--color-sidebar`, teal
 * `#0e7490` active accent).
 *
 * The shell owns the breakpoint split: the Sidebar mounts only ≥768px, the
 * mobile Drawer (same nav element, full APG dialog contract — focus trap,
 * Escape/backdrop close, scroll lock, auto-close on navigation) only below
 * it, and the TopBar renders the 44px menu trigger itself. The former
 * template-local hamburger button, drawer open state and Escape/scrim
 * handlers are deleted with the hand-rolled shell.
 *
 * Chrome kept app-local: the navy brand pass (`bg-[var(--color-sidebar)]`
 * className overrides — the sanctioned tailwind-merge extension point), the
 * desktop sticky search header (the drawer carries search on mobile, so the
 * `hidden md:flex` pair is a non-duplicating surface swap), and page padding
 * around the `<Outlet />` inside `.Content`.
 */
export function InventoryManagementLayout() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { mode, toggleTheme } = useTheme()
  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)

  // "/" focuses the global search (the <kbd>/</kbd> hint next to the input).
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      )
        return
      e.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const auth = useAuth() as {
    user?: { name?: string; avatar?: string; email?: string; role?: string }
    signOut?: () => void
    logout?: () => void
  }
  const user = auth.user
  const signOut = auth.signOut ?? auth.logout
  const userName =
    user?.name || t('inventoryManagementLayout.defaultUser', {}, { defaultValue: 'Operations' })

  type NavItem = { to: string; icon: string; labelKey: string; labelDefault: string }
  type NavSection = { titleKey: string; titleDefault: string; items: NavItem[] }

  const sections: NavSection[] = [
    {
      titleKey: 'inventoryManagementLayout.sectionOverview',
      titleDefault: 'Overview',
      items: [
        {
          to: '/dashboard',
          icon: 'space_dashboard',
          labelKey: 'inventoryManagementLayout.dashboard',
          labelDefault: 'Dashboard',
        },
        {
          to: '/notifications',
          icon: 'notifications',
          labelKey: 'inventoryManagementLayout.notifications',
          labelDefault: 'Notifications',
        },
      ],
    },
    {
      titleKey: 'inventoryManagementLayout.sectionInventory',
      titleDefault: 'Inventory',
      items: [
        {
          to: '/inventory',
          icon: 'inventory_2',
          labelKey: 'inventoryManagementLayout.inventory',
          labelDefault: 'Inventory',
        },
        {
          to: '/warehouses',
          icon: 'warehouse',
          labelKey: 'inventoryManagementLayout.warehouses',
          labelDefault: 'Warehouses',
        },
        {
          to: '/transfers',
          icon: 'sync_alt',
          labelKey: 'inventoryManagementLayout.transfers',
          labelDefault: 'Stock Transfers',
        },
      ],
    },
    {
      titleKey: 'inventoryManagementLayout.sectionOrders',
      titleDefault: 'Orders',
      items: [
        {
          to: '/orders',
          icon: 'receipt_long',
          labelKey: 'inventoryManagementLayout.orders',
          labelDefault: 'Orders',
        },
        {
          to: '/reports',
          icon: 'monitoring',
          labelKey: 'inventoryManagementLayout.reports',
          labelDefault: 'Reports',
        },
      ],
    },
    {
      titleKey: 'inventoryManagementLayout.sectionAccount',
      titleDefault: 'Account',
      items: [
        {
          to: '/profile',
          icon: 'person',
          labelKey: 'inventoryManagementLayout.profile',
          labelDefault: 'Profile',
        },
        {
          to: '/settings',
          icon: 'settings',
          labelKey: 'inventoryManagementLayout.settings',
          labelDefault: 'Settings',
        },
      ],
    },
  ]

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault()
    // The shell closes the drawer on SPA navigation, so no drawer reset here.
    const q = query.trim()
    navigate(q ? `/inventory?q=${encodeURIComponent(q)}` : '/inventory')
  }

  // Navy brand pass — the shared shell ships `cm.surface`; the last-wins
  // tailwind-merge in `cm.cn` lets these className overrides recolor the
  // TopBar, Sidebar and Drawer to the Locus navy rail with white text.
  const navy = cm.cn(cm.bgColor({ var: '--color-sidebar' }), cm.textColor('white'))

  const brandLink = (
    <NavLink to="/dashboard" className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
      <span
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.h(8),
          cm.w(8),
          cm.cornerRadius('lg'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('secondary'),
          cm.textColor('white'),
        )}
        aria-hidden="true"
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} data-icon="inventory_2">
          inventory_2
        </span>
      </span>
      <span className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
        <BrandWordmark as="span" size="sm" invert />
      </span>
    </NavLink>
  )

  const notificationsBell = (
    <NavLink
      to="/notifications"
      aria-label={t(
        'inventoryManagementLayout.notificationsAria',
        {},
        { defaultValue: 'Open notifications' },
      )}
      className={cm.cn(
        cm.position('relative'),
        cm.display('flex'),
        cm.h(11),
        cm.w(11),
        cm.flexShrink(0),
        cm.alignItems('center'),
        cm.justifyContent('center'),
        cm.cornerRadius('full'),
        cm.textColor('white'),
        cm.when({ on: 'hover' }).bgColor('surface', 10),
      )}
    >
      <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))} data-icon="notifications">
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
          'ring-sidebar',
        )}
        aria-hidden="true"
      />
    </NavLink>
  )

  // ONE nav element for both breakpoints — the Sidebar and the Drawer receive
  // the same element, and only the mounted breakpoint instantiates it, so the
  // links are never duplicated in the DOM. NavLink applies
  // `aria-current="page"` on the active link itself.
  const nav = (
    <>
      {sections.map((section) => (
        <div key={section.titleKey} className={cm.cn(cm.sp('mt', 4))}>
          <p
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('mb', 1),
              // white/60 = 7.0:1 on the #0f1729 rail (axe serious)
              cm.textSize({ px: 10 }),
              cm.fontWeight('bold'),
              cm.textTransform('uppercase'),
              cm.letterSpacing({ em: 0.2 }),
              cm.textColor('white', 60),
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
                      cm.minH({ px: 44 }),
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
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <span>{t(item.labelKey, {}, { defaultValue: item.labelDefault })}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </>
  )

  // Drawer-only search — the desktop header carries the search field at ≥768px
  // (a non-duplicating CSS swap: exactly one search form is visible per width).
  const drawerSearch = (
    <form
      role="search"
      onSubmit={submitSearch}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'sm' }),
        cm.sp('px', 3),
        cm.h(11),
        cm.cornerRadius('lg'),
        cm.borderWidth(),
        cm.borderColor('surface', undefined, 20),
        cm.bgColor('surface', 5),
      )}
    >
      <span
        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }), cm.textColor('white', 70))}
        data-icon="search"
        aria-hidden="true"
      >
        search
      </span>
      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label={t(
          'inventoryManagementLayout.searchAria',
          {},
          { defaultValue: 'Search SKUs, products, warehouses' },
        )}
        placeholder={t(
          'inventoryManagementLayout.searchPlaceholder',
          {},
          { defaultValue: 'Search SKUs, products, warehouses…' },
        )}
        className={cm.cn(
          cm.w('full'),
          cm.bgColor('transparent'),
          cm.borderStyle('none'),
          cm.outline('none'),
          cm.textSize('sm'),
          cm.textColor('white'),
          cm.when({ part: 'placeholder' }).textColor('white', 60),
        )}
      />
    </form>
  )

  const drawerFooter = (
    <>
      <div className={cm.cn(cm.flex({ align: 'center', justify: 'between', gap: 'sm' }))}>
        {/* Styled cell so the menu doesn't render as a bare browser control in
            the drawer footer — same navy pairing as the theme button beside it. */}
        <div
          className={cm.cn(
            cm.display('inline-flex'),
            cm.cornerRadius('lg'),
            cm.textColor('white', 70),
            cm.transition('colors'),
            cm.when({ on: 'hover' }).bgColor('surface', 5),
            cm.when({ on: 'hover' }).textColor('white'),
            cm.when({ descendants: 'button' }).minH({ px: 36 }),
            cm.when({ descendants: 'button' }).minW({ px: 36 }),
          )}
        >
          <UserMenu />
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={t('theme.toggle')}
          data-testid="theme-toggle-mobile"
          className={cm.cn(
            cm.display('flex'),
            cm.h(11),
            cm.w(11),
            cm.alignItems('center'),
            cm.justifyContent('center'),
            cm.cornerRadius('full'),
            cm.textColor('white', 70),
            cm.when({ on: 'hover' }).bgColor('surface', 5),
            cm.when({ on: 'hover' }).textColor('white'),
          )}
        >
          <Icon name={mode === 'dark' ? 'moon' : 'sun'} size={20} />
        </button>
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
          cm.minH({ px: 44 }),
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

  // Desktop sidebar footer — the identity card + sign-out, exactly where the
  // hand-rolled sidebar kept them.
  const sidebarFooter = (
    <>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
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
          {/* white/60 = 7.0:1 on the #0f1729 rail (axe serious) */}
          <p className={cm.cn(cm.textTruncate, cm.textSize({ px: 11 }), cm.textColor('white', 60))}>
            {user?.role ||
              t('inventoryManagementLayout.role', {}, { defaultValue: 'Operations Lead' })}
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

  return (
    <ResponsiveAppShell sidebarWidth="lg">
      {/*
        Mobile top bar (<768px). The shell renders the 44px menu trigger
        itself; the brand and the alerts bell keep their pre-migration slots.
        On desktop this bar does not mount — the sidebar carries the brand.
      */}
      <ResponsiveAppShell.TopBar
        mobileOnly
        className={navy}
        brand={brandLink}
        actions={notificationsBell}
      />

      {/*
        Desktop sidebar (≥768px): the brand row leads the nav column (the
        shared Sidebar has no header slot, so it rides inside `children`),
        with the user card + sign-out in the bordered footer row.
      */}
      <ResponsiveAppShell.Sidebar className={navy} footer={sidebarFooter}>
        <div
          className={cm.cn(cm.sp('px', 6), cm.sp('py', 6), cm.flex({ align: 'center', gap: 'sm' }))}
        >
          <BrandWordmark as="span" invert withSubtitle />
        </div>
        {nav}
      </ResponsiveAppShell.Sidebar>

      {/*
        Mobile drawer (<768px): the full dialog panel over the same nav, with
        the search form above it and the user affordances in the footer.
      */}
      <ResponsiveAppShell.Drawer
        className={navy}
        navLabel={t(
          'inventoryManagementLayout.mobileNavLabel',
          {},
          { defaultValue: 'Mobile navigation' },
        )}
        footer={drawerFooter}
      >
        {drawerSearch}
        {nav}
      </ResponsiveAppShell.Drawer>

      <ResponsiveAppShell.Content>
        {/*
          Desktop search header — content-column chrome the drawer replaces on
          mobile (non-duplicating CSS swap: exactly one search form is visible
          per width). Sticky, frosted, with theme toggle + bell + user menu.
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
            <form
              role="search"
              onSubmit={submitSearch}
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
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label={t(
                  'inventoryManagementLayout.searchAria',
                  {},
                  { defaultValue: 'Search SKUs, products, warehouses' },
                )}
                placeholder={t(
                  'inventoryManagementLayout.searchPlaceholder',
                  {},
                  { defaultValue: 'Search SKUs, products, warehouses…' },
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
            </form>
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t('theme.toggle')}
              data-testid="theme-toggle"
              className={cm.cn(
                cm.display('inline-flex'),
                cm.h(10),
                cm.w(10),
                cm.flex({ align: 'center', justify: 'center' }),
                cm.cornerRadius('full'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('background-secondary'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              <Icon name={mode === 'dark' ? 'moon' : 'sun'} size={20} />
            </button>
            <NavLink
              to="/notifications"
              aria-label={t(
                'inventoryManagementLayout.notificationsAria',
                {},
                { defaultValue: 'Open notifications' },
              )}
              className={cm.cn(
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
              )}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                data-icon="notifications"
              >
                notifications
              </span>
              <span
                className={cm.cn(
                  cm.position('absolute'),
                  cm.offset('right', 1.5),
                  cm.offset('top', 1.5),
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
            <UserMenu />
          </div>
        </header>

        {/* Page padding wraps the routed content — `.Content` stays a bare <main>. */}
        <div
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 5),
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

export default InventoryManagementLayout
