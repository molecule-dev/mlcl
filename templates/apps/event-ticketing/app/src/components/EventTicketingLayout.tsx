import { Link, Outlet, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

import { BrandWordmark } from './BrandWordmark.js'
import { UserMenu } from './UserMenu.js'

const NAV_KEYS = [
  { to: '/dashboard', key: 'dashboard', defaultLabel: 'Dashboard', icon: 'space_dashboard' },
  { to: '/events', key: 'events', defaultLabel: 'Discover', icon: 'confirmation_number' },
  { to: '/events/new', key: 'create', defaultLabel: 'Host event', icon: 'add_circle' },
  { to: '/my-tickets', key: 'myTickets', defaultLabel: 'My tickets', icon: 'qr_code_2' },
  {
    to: '/notifications',
    key: 'notifications',
    defaultLabel: 'Notifications',
    icon: 'notifications',
  },
  { to: '/settings', key: 'settings', defaultLabel: 'Settings', icon: 'settings' },
] as const

/**
 * Authed app shell — the shared `ResponsiveAppShell`.
 *
 * The TopBar is `mobileOnly` (brand + user menu + the shell's menu trigger,
 * below 768px only); the sidebar mounts ≥768px carrying the brand above the
 * nav and the UserMenu in its bordered footer, and the dialog drawer <768px.
 * The same nav element is passed to `Sidebar` and `Drawer`, so only the
 * mounted breakpoint ever instantiates it. The shell owns the drawer open
 * state, Escape/backdrop handling, the SPA-navigation close, and the root
 * flex direction — no app-side shims.
 */

function BrandMark() {
  const cm = getClassMap()
  return (
    <Link to="/dashboard" data-mol-id="layout-brand" className={cm.minW(0)}>
      <BrandWordmark to="/dashboard" as="span" size="sm" />
    </Link>
  )
}

export function EventTicketingLayout() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const location = useLocation()

  const navAriaLabel = t(
    'eventTicketingLayout.primaryNavLabel',
    {},
    { defaultValue: 'Primary navigation' },
  )

  // One nav element for `Sidebar` (≥768px) and `Drawer` (<768px) — only the
  // mounted breakpoint instantiates it, so no duplicate nav landmarks.
  const nav = (
    <ul className={cm.cn(cm.flex({ direction: 'col' }), cm.stack(1))}>
      {NAV_KEYS.map((item) => {
        const isActive =
          location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)
        const label = t(
          `eventTicketingLayout.nav.${item.key}`,
          {},
          { defaultValue: item.defaultLabel },
        )
        return (
          <li key={item.key}>
            <Link
              to={item.to}
              data-mol-id={`nav-${item.key}`}
              aria-current={isActive ? 'page' : undefined}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('px', 3),
                cm.sp('py', 3),
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.cornerRadius('xl'),
                isActive
                  ? cm.cn(cm.bgPrimaryContainer, cm.textOnPrimaryContainer)
                  : cm.cn(cm.textMuted, cm.link),
              )}
            >
              {item.icon ? (
                <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                  {item.icon}
                </span>
              ) : null}
              <span>{label}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )

  return (
    <ResponsiveAppShell sidebarWidth="md" className={cm.antialiased}>
      <ResponsiveAppShell.TopBar
        mobileOnly
        brand={<BrandMark />}
        actions={
          <div
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            <UserMenu />
          </div>
        }
      />
      {/* Desktop keeps brand + user affordances in the Sidebar: the brand mark
          above the nav (same `layout-brand` id the TopBar mount uses — never
          in the DOM together), UserMenu in the shell's bordered footer row. */}
      <ResponsiveAppShell.Sidebar
        navLabel={navAriaLabel}
        footer={
          <div
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
            )}
          >
            <UserMenu />
          </div>
        }
      >
        <div className={cm.cn(cm.sp('px', 3), cm.sp('py', 2))}>
          <BrandMark />
        </div>
        {nav}
      </ResponsiveAppShell.Sidebar>
      <ResponsiveAppShell.Drawer navLabel={navAriaLabel} header={<BrandMark />}>
        {nav}
      </ResponsiveAppShell.Drawer>
      <ResponsiveAppShell.Content>
        <Outlet />
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}
