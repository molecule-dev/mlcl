import { Link, Outlet, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

const NAV_KEYS = [
  { to: '/dashboard', key: 'dashboard', defaultLabel: 'Dashboard', icon: 'dashboard' },
  { to: '/invoices', key: 'invoices', defaultLabel: 'Invoices', icon: 'description' },
  { to: '/expenses', key: 'expenses', defaultLabel: 'Expenses', icon: 'receipt_long' },
  { to: '/payments', key: 'payments', defaultLabel: 'Payments', icon: 'paid' },
  { to: '/customers', key: 'customers', defaultLabel: 'Customers', icon: 'group' },
  { to: '/accounts', key: 'accounts', defaultLabel: 'Accounts', icon: 'account_balance' },
  { to: '/taxes', key: 'taxes', defaultLabel: 'Taxes', icon: 'percent' },
  { to: '/reports', key: 'reports', defaultLabel: 'Reports', icon: 'bar_chart' },
  {
    to: '/notifications',
    key: 'notifications',
    defaultLabel: 'Notifications',
    icon: 'notifications',
  },
  { to: '/settings', key: 'settings', defaultLabel: 'Settings', icon: 'settings' },
] as const

/**
 * Append `#top` to a Link target when it matches the current pathname so
 * clicking a same-route link still produces an observable URL change.
 */
function safeTarget(to: string, pathname: string): string {
  const samePath = pathname === to || pathname + '/' === to
  return samePath ? `${to.replace(/\/$/, '')}#top` : to
}

/**
 * Ledger shell — the shared `ResponsiveAppShell` composed to this app's
 * shape: a mobile-only top bar (the desktop brand row lives in the sidebar),
 * a ≥md sidebar, a <md dialog drawer, and one `<Outlet />` so pages mount
 * exactly once at any width. The shell owns the breakpoint, the drawer open
 * state, the menu trigger, focus/Escape/backdrop handling, and the
 * auto-close-on-navigation; this component only supplies nav + brand.
 */
export function LedgerLayout() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()

  // Single-active-item resolution: highlight the nav item whose `to` is the
  // longest prefix-match of the current pathname.
  const activeKey = NAV_KEYS.reduce<string | null>((bestKey, item) => {
    const isMatch = pathname === item.to || pathname.startsWith(`${item.to}/`)
    if (!isMatch) return bestKey
    if (bestKey === null) return item.key
    const best = NAV_KEYS.find((i) => i.key === bestKey)
    return best && item.to.length > best.to.length ? item.key : bestKey
  }, null)

  const navLabel = t('nav.primaryNavigation', {}, { defaultValue: 'Primary navigation' })

  // ONE nav element for both breakpoints — the Sidebar and the Drawer receive
  // the same array, and only the mounted breakpoint instantiates it. The
  // drawer closes itself on navigation (shell-owned), so links carry no
  // onClick close.
  const navItems = NAV_KEYS.map((item) => {
    const isActive = item.key === activeKey
    const target = safeTarget(item.to, pathname)
    return (
      <Link
        key={item.key}
        to={target}
        aria-current={isActive ? 'page' : undefined}
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('px', 3),
          cm.sp('py', 2),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          cm.minH({ px: 44 }),
          cm.cornerRadius('md'),
          cm.transition('colors'),
          isActive
            ? cm.cn(cm.bgColor('primary-container'), cm.textColor('on-primary-container'))
            : cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              ),
        )}
      >
        <span className="material-symbols-outlined" aria-hidden="true">
          {item.icon}
        </span>
        <span>{t(`ledgerLayout.nav.${item.key}`, {}, { defaultValue: item.defaultLabel })}</span>
      </Link>
    )
  })

  return (
    <ResponsiveAppShell
      sidebarWidth="md"
      className={cm.cn(cm.bgColor('background'), cm.textColor('on-surface'), cm.antialiased)}
    >
      {/*
        Mobile top bar (< md). The desktop sidebar is unmounted below md, so
        the brand + theme toggle need a home that does not eat the viewport;
        the shell renders the menu trigger itself.
      */}
      <ResponsiveAppShell.TopBar
        mobileOnly
        brand={
          <Link
            to={safeTarget('/dashboard', pathname)}
            className={cm.cn(cm.flexShrink(0))}
            aria-label={APP_NAME}
          >
            <BrandWordmark as="span" size="sm" />
          </Link>
        }
        actions={<ThemeToggle />}
      />

      {/*
        Desktop sidebar (>= md). The brand row leads the nav column — the
        shared Sidebar has no header slot, so it rides inside `children`; the
        user menu sits in the bordered footer row.
      */}
      {/* Sidebar bottom bar — styled to match the sidebar. Without the
          wrapper, UserMenu renders as a bare browser control bolted onto a
          styled sidebar. */}
      <ResponsiveAppShell.Sidebar
        navLabel={navLabel}
        className={cm.sp('p', 4)}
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
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
            cm.sp('mb', 6),
          )}
        >
          <Link
            to={safeTarget('/dashboard', pathname)}
            className={cm.cn(cm.display('block'), cm.flexShrink(0))}
            aria-label={APP_NAME}
          >
            <BrandWordmark as="span" size="md" />
          </Link>
          <div
            className={cm.cn(
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
              cm.cornerRadius('lg'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
            )}
          >
            <ThemeToggle />
          </div>
        </div>
        <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>{navItems}</ul>
      </ResponsiveAppShell.Sidebar>

      {/*
        Mobile drawer (< md): a full dialog panel (focus trap, Escape,
        backdrop click, body-scroll lock) over the same nav, with the user
        menu in the footer.
      */}
      <ResponsiveAppShell.Drawer
        navLabel={navLabel}
        // The shared panel ships no height token (its content would size it);
        // `h-full` restores the documented full-height left-panel geometry.
        className={cm.h('full')}
        footer={
          <span
            className={cm.cn(
              cm.display('inline-flex'),
              cm.when({ descendants: 'button' }).minH({ px: 44 }),
              cm.when({ descendants: 'button' }).minW({ px: 44 }),
            )}
          >
            <UserMenu />
          </span>
        }
      >
        <ul className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>{navItems}</ul>
      </ResponsiveAppShell.Drawer>

      <ResponsiveAppShell.Content className={cm.cn(cm.w('full'), cm.overflow('auto', 'y'))}>
        <Outlet />
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}
