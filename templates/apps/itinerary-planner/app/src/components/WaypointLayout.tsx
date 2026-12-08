/**
 * Waypoint sidebar shell — the shared `ResponsiveAppShell` family from
 * `@molecule/app-ui-react` wraps every authed route (Dashboard, Trips,
 * Bookings, Calendar, Notifications, Settings).
 *
 * Fleet-canonical composition for a desktop-sidebar app: the brand wordmark
 * lives in the `.Sidebar` (and the `.Drawer` header), and the `.TopBar` is
 * `mobileOnly` — it renders only below 768px, carrying the menu trigger
 * (the shell draws it), the wordmark and the user menu. `.Sidebar` (≥768px)
 * and `.Drawer` (<768px, full APG dialog contract) receive the SAME nav
 * element, so only the mounted breakpoint instantiates it and nav
 * `data-mol-ids` never duplicate in the DOM. The shell owns the drawer open
 * state, the hamburger trigger, Escape/backdrop handling, focus trapping and
 * auto-close-on-navigation — the former template-local `MobileTopBar` /
 * `useIsMobile` chrome was deleted in favor of it.
 *
 * The nav inventory below is the single source shared by both surfaces
 * (curated to Waypoint's travel-journal information architecture: Dashboard →
 * Trips → Calendar → Destinations → Bookings → Expenses → Notifications →
 * Settings).
 */

import { Link, Outlet, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { UserMenu } from './UserMenu.js'

const NAV_KEYS = [
  { to: '/dashboard', key: 'dashboard', defaultLabel: 'Dashboard', icon: 'dashboard' },
  { to: '/trips', key: 'trips', defaultLabel: 'Trips', icon: 'luggage' },
  { to: '/calendar', key: 'calendar', defaultLabel: 'Calendar', icon: 'calendar_month' },
  { to: '/destinations', key: 'destinations', defaultLabel: 'Destinations', icon: 'explore' },
  { to: '/bookings', key: 'bookings', defaultLabel: 'Bookings', icon: 'confirmation_number' },
  { to: '/expenses', key: 'expenses', defaultLabel: 'Expenses', icon: 'payments' },
  {
    to: '/notifications',
    key: 'notifications',
    defaultLabel: 'Notifications',
    icon: 'notifications',
  },
  { to: '/settings', key: 'settings', defaultLabel: 'Settings', icon: 'settings' },
] as const

const FOCUS_RING = () =>
  [
    getClassMap().when({ on: 'focus-visible' }).outline(),
    getClassMap().when({ on: 'focus-visible' }).outline(2),
    getClassMap().when({ on: 'focus-visible' }).outlineOffset(2),
    getClassMap().when({ on: 'focus-visible' }).outlineColor('primary'),
  ].join(' ')

export function WaypointLayout() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const navItems = NAV_KEYS.map((item) => ({
    to: item.to,
    key: item.key,
    icon: item.icon,
    label: t(`waypointLayout.nav.${item.key}`, {}, { defaultValue: item.defaultLabel }),
  }))
  const navAriaLabel = t(
    'waypointLayout.primaryNavLabel',
    {},
    { defaultValue: 'Primary navigation' },
  )

  // The SAME nav element for both surfaces — only the mounted breakpoint
  // instantiates it. Longest-prefix active match: /trips/new marks Trips.
  const nav = (
    <>
      {navItems.map((item) => {
        const isActive = pathname === item.to || pathname.startsWith(`${item.to}/`)
        return (
          <Link
            key={item.key}
            to={item.to}
            data-mol-id={`nav-${item.key}`}
            aria-current={isActive ? 'page' : undefined}
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.minH({ px: 44 }),
              cm.sp('px', 3),
              cm.sp('py', 2.5),
              cm.cornerRadius('lg'),
              cm.gap(3),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              isActive
                ? cm.cn(
                    cm.borderWidth(4, 'left'),
                    cm.borderColor('primary'),
                    cm.bgColor('surface-container-lowest'),
                    cm.fontWeight('bold'),
                    cm.textColor('primary'),
                    cm.shadow('sm'),
                  )
                : cm.cn(
                    cm.borderWidth(4, 'left'),
                    cm.borderColor('transparent'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                  ),
              FOCUS_RING(),
            )}
          >
            <span
              className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}
              aria-hidden="true"
            >
              {item.icon}
            </span>
            {item.label}
          </Link>
        )
      })}
    </>
  )

  // Brand → /dashboard via the shared wordmark.
  const brand = (
    <Link
      to="/dashboard"
      className={cm.cn(cm.cornerRadius('default'), cm.textTruncate, FOCUS_RING())}
      aria-label={APP_NAME}
    >
      <BrandWordmark as="span" size="sm" />
    </Link>
  )
  // Drawer header wordmark — same shared lockup.
  const drawerBrand = <BrandWordmark as="span" />

  return (
    <ResponsiveAppShell sidebarWidth="lg">
      <ResponsiveAppShell.TopBar mobileOnly brand={brand} actions={<UserMenu />} />
      <ResponsiveAppShell.Sidebar
        navLabel={navAriaLabel}
        // Sidebar bottom bar — styled so the UserMenu doesn't render as a bare
        // browser control bolted onto a styled sidebar (fleet chrome pattern).
        footer={
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
              cm.w('full'),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.sp('pt', 3),
            )}
          >
            <div
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              <UserMenu side="left" />
            </div>
          </div>
        }
      >
        <div className={cm.cn(cm.sp('px', 3), cm.sp('py', 2))}>{brand}</div>
        {nav}
      </ResponsiveAppShell.Sidebar>
      <ResponsiveAppShell.Drawer navLabel={navAriaLabel} header={drawerBrand}>
        {nav}
      </ResponsiveAppShell.Drawer>
      <ResponsiveAppShell.Content>
        <Outlet />
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}
