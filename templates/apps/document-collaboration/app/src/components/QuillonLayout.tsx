import { Link, Outlet, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

const NAV_KEYS = [
  { to: '/dashboard', key: 'dashboard', defaultLabel: 'Manuscripts', icon: 'description' },
  { to: '/shared', key: 'shared', defaultLabel: 'Shared with me', icon: 'group' },
  { to: '/templates', key: 'templates', defaultLabel: 'Templates', icon: 'article' },
  {
    to: '/notifications',
    key: 'notifications',
    defaultLabel: 'Notifications',
    icon: 'notifications',
  },
  { to: '/trash', key: 'trash', defaultLabel: 'Trash', icon: 'delete' },
  { to: '/profile', key: 'profile', defaultLabel: 'Profile', icon: 'person' },
  { to: '/settings', key: 'settings', defaultLabel: 'Settings', icon: 'settings' },
] as const

/**
 * App shell — the shared `ResponsiveAppShell` composed to this app's shape:
 * a mobile-only top bar (the desktop brand row lives in the sidebar), a ≥md
 * sidebar, a <md dialog drawer, and one `<Outlet />` so pages mount exactly
 * once at any width. The shell owns the breakpoint, the drawer open state,
 * the menu trigger, focus/Escape/backdrop handling, and the auto-close on
 * navigation; this component only supplies nav + brand.
 */
export function QuillonLayout() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()

  // Single-active-item resolution: the nav item whose `to` is the longest
  // prefix of the current pathname (mirrors the shared SidebarLayout).
  const activeKey = NAV_KEYS.reduce<string | null>((bestKey, item) => {
    const isMatch = pathname === item.to || pathname.startsWith(`${item.to}/`)
    if (!isMatch) return bestKey
    if (bestKey === null) return item.key
    const best = NAV_KEYS.find((i) => i.key === bestKey)
    return best && item.to.length > best.to.length ? item.key : bestKey
  }, null)

  const navLabel = t('quillonLayout.primaryNavLabel', {}, { defaultValue: 'Primary navigation' })

  const navLinkClass = (isActive: boolean): string =>
    cm.cn(
      cm.flex({ align: 'center', gap: 'sm' }),
      cm.sp('px', 3),
      cm.sp('py', 2),
      cm.textSize('sm'),
      cm.fontWeight('medium'),
      cm.roundedFull,
      isActive
        ? cm.cn(cm.bgPrimaryContainer, cm.textOnPrimaryContainer)
        : cm.cn(cm.textMuted, cm.link),
    )

  // ONE nav element for both breakpoints — the Sidebar and the Drawer receive
  // the same array, and only the mounted breakpoint instantiates it. The
  // drawer closes itself on navigation (shell-owned), so links carry no
  // onClick close.
  const navItems = NAV_KEYS.map((item) => {
    const isActive = item.key === activeKey
    return (
      <Link
        key={item.key}
        to={item.to}
        data-mol-id={`nav-${item.key}`}
        aria-current={isActive ? 'page' : undefined}
        className={navLinkClass(isActive)}
      >
        {item.icon ? (
          <span className="material-symbols-outlined" aria-hidden="true">
            {item.icon}
          </span>
        ) : null}
        <span>{t(`quillonLayout.nav.${item.key}`, {}, { defaultValue: item.defaultLabel })}</span>
      </Link>
    )
  })

  return (
    <ResponsiveAppShell sidebarWidth="md">
      {/*
        Mobile top bar (< md): the brand + the shell's own menu trigger. The
        desktop sidebar is unmounted below md, so the brand needs this home.
      */}
      <ResponsiveAppShell.TopBar mobileOnly brand={<BrandWordmark to="/dashboard" size="sm" />} />

      {/*
        Desktop sidebar (>= md). The brand row leads the nav column — the
        shared Sidebar has no header slot, so it rides inside `children`.
        Sidebar bottom bar — styled to match the sidebar's design. Without
        this, UserMenu + ThemeToggle render as bare browser controls bolted
        onto a styled sidebar.
      */}
      <ResponsiveAppShell.Sidebar
        navLabel={navLabel}
        className={cm.sp('p', 4)}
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
              <UserMenu />
            </div>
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
        }
      >
        <div className={cm.cn(cm.sp('mb', 6), cm.displayBlock)}>
          <BrandWordmark to="/dashboard" />
        </div>
        {navItems}
      </ResponsiveAppShell.Sidebar>

      {/*
        Mobile drawer (< md): the same nav in a full APG dialog panel
        (focus trap, Escape, backdrop click, body-scroll lock), with the
        user menu + theme toggle in the footer — the same styled bottom bar
        the desktop sidebar carries.
      */}
      <ResponsiveAppShell.Drawer
        navLabel={navLabel}
        // The shared panel ships no height token (its content would size it);
        // `h-full` restores the documented full-height left-panel geometry.
        className={cm.h('full')}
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
              <UserMenu />
            </div>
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
        }
      >
        {navItems}
      </ResponsiveAppShell.Drawer>

      <ResponsiveAppShell.Content>
        <Outlet />
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}
