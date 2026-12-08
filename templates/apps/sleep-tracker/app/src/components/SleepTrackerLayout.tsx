import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { SidebarLayout } from '@molecule/app-sidebar-layout-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { UserMenu } from './UserMenu.js'

/**
 * Somnia sidebar layout — same shell pattern as
 * mental-health-journal/MentalHealthJournalLayout and habit-tracker/
 * StreakLayout, with nav targets matched to sleep-tracker's
 * screen-map.json (Dashboard / Trends / History / Coaching / Devices /
 * Smart Alarm / Notifications / Settings + Profile in the user menu).
 */

const NAV_KEYS = [
  { to: '/dashboard', key: 'dashboard', defaultLabel: 'Tonight', icon: 'nights_stay' },
  { to: '/trends', key: 'trends', defaultLabel: 'Trends', icon: 'trending_up' },
  { to: '/history', key: 'history', defaultLabel: 'History', icon: 'menu_book' },
  { to: '/coaching', key: 'coaching', defaultLabel: 'Coaching', icon: 'self_improvement' },
  { to: '/alarm', key: 'alarm', defaultLabel: 'Smart alarm', icon: 'alarm' },
  { to: '/devices', key: 'devices', defaultLabel: 'Devices', icon: 'watch' },
  {
    to: '/notifications',
    key: 'notifications',
    defaultLabel: 'Notifications',
    icon: 'notifications',
  },
  { to: '/profile', key: 'profile', defaultLabel: 'Profile', icon: 'account_circle' },
  { to: '/settings', key: 'settings', defaultLabel: 'Settings', icon: 'settings' },
] as const

type NavItem = { to: string; key: string; icon: string; label: string }

function useNavItems(): NavItem[] {
  const { t } = useTranslation()
  return NAV_KEYS.map((item) => ({
    to: item.to,
    key: item.key,
    icon: item.icon,
    label: t(`sleepTrackerLayout.nav.${item.key}`, {}, { defaultValue: item.defaultLabel }),
  }))
}

/**
 * true at >= 768px (the shared SidebarLayout's comfortable width), false
 * below. Media-query driven so exactly ONE shell is mounted at a time —
 * the mobile shell must not duplicate the desktop <Outlet /> (double
 * fetches, duplicate DOM, double text matches for locators).
 */
function useIsDesktop(): boolean {
  const query = '(min-width: 768px)'
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches,
  )
  useEffect(() => {
    const mq = window.matchMedia(query)
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return isDesktop
}

export function SleepTrackerLayout() {
  const cm = getClassMap()
  const navItems = useNavItems()
  const isDesktop = useIsDesktop()
  const { t } = useTranslation()
  const navAriaLabel = t(
    'sleepTrackerLayout.primaryNavLabel',
    {},
    { defaultValue: 'Primary navigation' },
  )
  if (isDesktop) {
    return (
      <SidebarLayout
        appName={APP_NAME}
        logoTo="/dashboard"
        navItems={navItems}
        userMenu={
          /* Hover-styled chrome wrapper — the menu trigger must not sit
             bare on the sidebar's bordered footer row. */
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
        navAriaLabel={navAriaLabel}
        sidebarWidthClass={cm.w(60)}
      />
    )
  }
  return <MobileShell navItems={navItems} navAriaLabel={navAriaLabel} />
}

/**
 * Template-local mobile shell (below 768px): sticky top bar with a
 * hamburger that opens a left drawer carrying the same nav items as the
 * desktop sidebar. The shared SidebarLayout has no mobile collapse, so
 * this is the app's own compact shell — same brand, labels and active
 * highlighting, sized for a 390px viewport.
 */
function MobileShell({ navItems, navAriaLabel }: { navItems: NavItem[]; navAriaLabel: string }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)

  // Close the drawer whenever the route changes.
  useEffect(() => {
    setOpen(false)
  }, [pathname])

  // Escape closes the drawer while it is open.
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // Same longest-prefix active resolution the shared sidebar applies.
  const activeKey =
    navItems.reduce<string | null>((best, item) => {
      const isMatch = pathname === item.to || pathname.startsWith(`${item.to}/`)
      if (!isMatch) return best
      if (best === null) return item.key
      const bestItem = navItems.find((i) => i.key === best)
      return bestItem && item.to.length > bestItem.to.length ? item.key : best
    }, null) ?? ''

  return (
    <div
      className={cm.cn(
        cm.display('flex'),
        cm.minH('screen'),
        cm.minW(0),
        cm.flexDirection('col'),
        cm.bgColor('background'),
      )}
    >
      <header
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.display('flex'),
          cm.h(14),
          cm.flexShrink(0),
          cm.alignItems('center'),
          cm.gap(1),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
          cm.bgColor('surface'),
          cm.sp('px', 2),
        )}
      >
        <button
          type="button"
          data-mol-id="nav-mobile-toggle"
          aria-label={t(
            'sleepTrackerLayout.openMenu',
            {},
            { defaultValue: 'Open navigation menu' },
          )}
          aria-expanded={open}
          aria-controls="mobile-nav-drawer"
          onClick={() => setOpen(true)}
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.h(10),
            cm.w(10),
            cm.flexShrink(0),
            cm.cornerRadius('full'),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
          )}
        >
          <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
            menu
          </span>
        </button>
        <Link
          to="/dashboard"
          className={cm.cn(cm.sp('px', 2), cm.flexShrink(0), cm.alignSelf('center'))}
        >
          <BrandWordmark as="span" size="sm" />
        </Link>
        <div
          className={cm.cn(
            cm.sp('ml', 2),
            cm.sp('ml', 'auto'),
            cm.display('flex'),
            cm.minW(0),
            cm.maxW({ rem: 12 }),
            cm.alignItems('center'),
          )}
        >
          <UserMenu />
        </div>
      </header>

      {open ? (
        <div
          className={cm.cn(cm.position('fixed'), cm.inset(0), cm.zIndex(50), cm.hiddenFrom('md'))}
        >
          <button
            type="button"
            aria-label={t(
              'sleepTrackerLayout.closeMenu',
              {},
              { defaultValue: 'Close navigation menu' },
            )}
            onClick={() => setOpen(false)}
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.h('full'),
              cm.w('full'),
              cm.cursor('default'),
              cm.bgColor('black', 40),
            )}
          />
          <nav
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={navAriaLabel}
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.surface,
              cm.position('absolute'),
              cm.offset('left', 0),
              cm.offset('top', 0),
              cm.h('full'),
              cm.w(72),
              cm.maxW({ vw: 85 }),
              cm.overflow('auto', 'y'),
              cm.sp('p', 4),
              cm.shadow('xl'),
            )}
          >
            <div
              className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}
            >
              <Link to="/dashboard" onClick={() => setOpen(false)}>
                <BrandWordmark as="span" size="md" />
              </Link>
              <button
                type="button"
                aria-label={t(
                  'sleepTrackerLayout.closeMenu',
                  {},
                  { defaultValue: 'Close navigation menu' },
                )}
                onClick={() => setOpen(false)}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.h(10),
                  cm.w(10),
                  cm.cornerRadius('full'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                )}
              >
                <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <div className={cm.cn(cm.stack(1))}>
              {navItems.map((item) => {
                const isActive = item.key === activeKey
                return (
                  <Link
                    key={item.key}
                    to={item.to}
                    data-mol-id={`nav-${item.key}`}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => setOpen(false)}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.sp('px', 3),
                      cm.sp('py', 2),
                      cm.textSize('sm'),
                      cm.fontWeight('medium'),
                      cm.roundedFull,
                      cm.minH(10),
                      isActive
                        ? cm.cn(cm.bgPrimaryContainer, cm.textOnPrimaryContainer)
                        : cm.cn(cm.textMuted, cm.link),
                    )}
                  >
                    <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </Link>
                )
              })}
            </div>
          </nav>
        </div>
      ) : null}

      <main className={cm.cn(cm.pageShellContent, cm.minH(0), cm.minW(0), cm.flexFactor(1))}>
        <Outlet />
      </main>
    </div>
  )
}
