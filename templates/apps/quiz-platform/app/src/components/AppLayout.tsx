import { NavLink, Outlet } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

import { BrandWordmark } from './BrandWordmark.js'
import { Footer } from './Footer.js'
import { NAV_ITEMS } from './MainNav.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

/**
 * Sidebar/drawer nav links — ONE element passed to both `Sidebar` (≥768px)
 * and `Drawer` (<768px); only the mounted breakpoint instantiates it, so the
 * links are never duplicated in the DOM. NavLink carries
 * `aria-current="page"` on the active route itself; the 44px min-height keeps
 * the fleet tap-target floor on mobile.
 */
function ShellNav() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <>
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.fontWeight('bold'),
              cm.minH({ px: 44 }),
              cm.cornerRadius('xl'),
              cm.transition('colors'),
              isActive
                ? cm.cn(cm.bgPrimaryContainer, cm.textOnPrimaryContainer)
                : cm.cn(
                    cm.textMuted,
                    cm.when({ on: 'hover' }).bgColor('surface-container'),
                    cm.when({ on: 'hover' }).textColor('on-surface'),
                  ),
            )
          }
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))} aria-hidden="true">
            {item.glyph}
          </span>
          {t(item.key, {}, { defaultValue: item.label })}
        </NavLink>
      ))}
    </>
  )
}

/**
 * Authenticated shell — the shared `ResponsiveAppShell`. The top bar mounts
 * only below md (the desktop keeps its brand row in the sidebar, so a
 * full-width bar here would render as a squeezed flex-row sibling) and the
 * shell renders the mobile menu trigger itself; the drawer carries the same
 * nav element under a full dialog contract (focus trap, Escape/backdrop
 * close, scroll lock, auto-close on navigation). Pages keep their own
 * padding; the footer rides under the routed page inside `.Content`.
 */
export function AppLayout() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navLabel = t('nav.primaryNavLabel', {}, { defaultValue: 'Primary navigation' })
  const brand = <BrandWordmark />

  return (
    <ResponsiveAppShell sidebarWidth="md">
      <ResponsiveAppShell.TopBar
        mobileOnly
        brand={brand}
        actions={
          <>
            <ThemeToggle />
            <UserMenu />
          </>
        }
      />
      <ResponsiveAppShell.Sidebar
        navLabel={navLabel}
        className={cm.sp('p', 4)}
        footer={
          /* Sidebar bottom bar — styled to match the sidebar. Without this,
             UserMenu + ThemeToggle render as bare browser controls bolted
             onto a styled sidebar. */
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
        {brand}
        <ShellNav />
      </ResponsiveAppShell.Sidebar>
      <ResponsiveAppShell.Drawer
        navLabel={navLabel}
        className={cm.cn(cm.h('full'), cm.sp('p', 4))}
        header={<BrandWordmark as="span" size="sm" />}
      >
        <ShellNav />
      </ResponsiveAppShell.Drawer>
      <ResponsiveAppShell.Content>
        <Outlet />
        <Footer />
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}
