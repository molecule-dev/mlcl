/**
 * App shell for the auth'd Bearing surface.
 *
 * Desktop (>=768px) delegates to the shared
 * `@molecule/app-sidebar-layout-react` package with the Bearing nav targets
 * (Dashboard / Vehicles / Drivers / Routes / Trips / Maintenance / Alerts /
 * Geofences / Reports / Notifications / Settings). Below that breakpoint the
 * fixed sidebar would crush a phone's content column to ~150px, so the shell
 * renders a sticky top bar + hamburger drawer instead (backdrop click /
 * Escape / navigation all close it). The two chrome modes are conditionally
 * RENDERED, not CSS-hidden, so nav `data-mol-id`s are never duplicated in
 * the DOM.
 *
 * Mobile drawer follows the fleet QA pattern proven in oncall-management's
 * OncallLayout / shift-scheduling's ShiftlyLayout / ci-cd-dashboard's
 * ConduitLayout.
 */
import type { ReactElement } from 'react'
import { useCallback, useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { SidebarLayout } from '@molecule/app-sidebar-layout-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { UserMenu } from './UserMenu.js'

const NAV_KEYS = [
  { to: '/dashboard', key: 'dashboard', defaultLabel: 'Dashboard', icon: 'dashboard' },
  { to: '/vehicles', key: 'vehicles', defaultLabel: 'Vehicles', icon: 'local_shipping' },
  { to: '/drivers', key: 'drivers', defaultLabel: 'Drivers', icon: 'badge' },
  { to: '/routes', key: 'routes', defaultLabel: 'Routes', icon: 'route' },
  { to: '/trips', key: 'trips', defaultLabel: 'Trips', icon: 'history' },
  { to: '/maintenance', key: 'maintenance', defaultLabel: 'Maintenance', icon: 'build' },
  { to: '/alerts', key: 'alerts', defaultLabel: 'Alerts', icon: 'warning' },
  { to: '/geofences', key: 'geofences', defaultLabel: 'Geofences', icon: 'fence' },
  { to: '/reports', key: 'reports', defaultLabel: 'Reports', icon: 'monitoring' },
  {
    to: '/notifications',
    key: 'notifications',
    defaultLabel: 'Notifications',
    icon: 'notifications',
  },
  { to: '/settings', key: 'settings', defaultLabel: 'Settings', icon: 'settings' },
] as const

/** Below this breakpoint the sidebar becomes a top bar + overlay drawer. */
const DESKTOP_QUERY = '(min-width: 768px)'

export function BearingLayout(): ReactElement {
  const { t } = useTranslation()
  const cm = getClassMap()
  const { pathname } = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window === 'undefined' || window.matchMedia(DESKTOP_QUERY).matches,
  )

  // Follow the breakpoint live: leaving desktop force-closes the drawer so a
  // resize never strands the overlay over the sidebar.
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY)
    const onChange = (e: MediaQueryListEvent) => {
      setIsDesktop(e.matches)
      if (e.matches) setDrawerOpen(false)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Any navigation closes the drawer; while it is open, Escape closes it and
  // background scroll is locked.
  useEffect(() => {
    setDrawerOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false)
    }
    document.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [drawerOpen])

  const closeDrawer = useCallback(() => setDrawerOpen(false), [])

  // Single-active-item resolution: highlight the nav item whose `to` is the
  // longest prefix-match of the current pathname (same rule the shared
  // sidebar uses — never highlight every ancestor).
  const activeKey = NAV_KEYS.reduce<string | null>((bestKey, item) => {
    const isMatch = pathname === item.to || pathname.startsWith(`${item.to}/`)
    if (!isMatch) return bestKey
    if (bestKey === null) return item.key
    const best = NAV_KEYS.find((i) => i.key === bestKey)
    return best && item.to.length > best.to.length ? item.key : bestKey
  }, null)

  // Same-route clicks append `#top` so the URL still changes (no dead links) —
  // mirrors the shared sidebar's safeTarget behaviour.
  const safeTarget = (to: string): string => {
    const samePath = pathname === to || pathname + '/' === to
    return samePath ? `${to.replace(/\/$/, '')}#top` : to
  }

  const label = (item: (typeof NAV_KEYS)[number]): string =>
    t(`bearingLayout.nav.${item.key}`, {}, { defaultValue: item.defaultLabel })

  const renderNavLinks = (onNavigate?: () => void): ReactElement[] =>
    NAV_KEYS.map((item) => {
      const isActive = item.key === activeKey
      return (
        <Link
          key={item.key}
          to={safeTarget(item.to)}
          onClick={onNavigate}
          data-mol-id={`nav-${item.key}`}
          aria-current={isActive ? 'page' : undefined}
          className={cm.cn(
            cm.display('flex'),
            cm.alignItems('center'),
            cm.gap(2),
            cm.cornerRadius('full'),
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.minH({ px: 44 }),
            isActive
              ? // The container pair, NOT bgPrimarySubtle + textPrimary — brand
                // on a 10% tint of itself fails the 4.5:1 AA floor.
                cm.cn(cm.bgPrimaryContainer, cm.textOnPrimaryContainer)
              : cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-variant'),
                  cm.link,
                ),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))} aria-hidden="true">
            {item.icon}
          </span>
          <span>{label(item)}</span>
        </Link>
      )
    })

  const brand = (onClick?: () => void): ReactElement => (
    <Link
      to={safeTarget('/dashboard')}
      onClick={onClick}
      data-mol-id="nav-brand"
      className={cm.cn(cm.display('block'), cm.textColor('on-surface'))}
    >
      <BrandWordmark as="span" invert />
    </Link>
  )

  const navItems = NAV_KEYS.map((item) => ({
    to: item.to,
    key: item.key,
    icon: item.icon,
    label: label(item),
  }))

  const navAriaLabel = t(
    'bearingLayout.primaryNavLabel',
    {},
    { defaultValue: 'Primary navigation' },
  )
  const openNavLabel = t('bearingLayout.openNav', {}, { defaultValue: 'Open navigation menu' })
  const closeNavLabel = t('bearingLayout.closeNav', {}, { defaultValue: 'Close navigation menu' })

  if (!isDesktop) {
    return (
      <div className={cm.cn(cm.minH('screen'), cm.bgColor('background'))}>
        {/* Mobile top bar: hamburger + brand + user menu. */}
        <header
          className={cm.cn(
            cm.position('sticky'),
            cm.offset('top', 0),
            cm.zIndex(30),
            cm.display('flex'),
            cm.alignItems('center'),
            cm.justifyContent('between'),
            cm.gap(2),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 60),
            cm.bgColor('surface'),
            cm.sp('px', 4),
            cm.sp('py', 2),
          )}
        >
          <div
            className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.minW(0), cm.flexFactor(1))}
          >
            <button
              type="button"
              data-mol-id="nav-toggle"
              aria-label={openNavLabel}
              aria-expanded={drawerOpen}
              aria-controls="bearing-nav-drawer"
              onClick={() => setDrawerOpen(true)}
              className={[
                cm.display('inline-flex'),
                cm.h(11),
                cm.w(11),
                cm.alignItems('center'),
                cm.justifyContent('center'),
                cm.cornerRadius('full'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-variant'),
                cm.when({ on: 'focus-visible' }).outline(),
                cm.when({ on: 'focus-visible' }).outline(2),
                cm.when({ on: 'focus-visible' }).outlineOffset(2),
                cm.when({ on: 'focus-visible' }).outlineColor('primary'),
              ].join(' ')}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))} aria-hidden="true">
                menu
              </span>
            </button>
            {brand()}
          </div>
          {/* Cap the user card so the email truncates instead of squeezing
              the brand off a phone-width top bar. */}
          <div className={cm.cn(cm.maxW({ vw: 46 }), cm.flexShrink(0))}>
            <UserMenu />
          </div>
        </header>

        {drawerOpen ? (
          <div className={cm.cn(cm.position('fixed'), cm.inset(0), cm.zIndex(40))}>
            {/* Backdrop: click to dismiss (not tab-reachable — Escape and the
                × button are the keyboard paths). */}
            <button
              type="button"
              tabIndex={-1}
              aria-label={closeNavLabel}
              onClick={closeDrawer}
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0),
                cm.w('full'),
                cm.cursor('default'),
                cm.bgColor('black', 40),
              )}
            />
            <div
              id="bearing-nav-drawer"
              role="dialog"
              aria-modal="true"
              aria-label={navAriaLabel}
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0, 'y'),
                cm.offset('left', 0),
                cm.display('flex'),
                cm.w(72),
                cm.maxW({ vw: 85 }),
                cm.flexDirection('col'),
                cm.overflow('auto', 'y'),
                cm.borderWidth(undefined, 'right'),
                cm.borderColor('outline-variant'),
                cm.bgColor('surface'),
                cm.sp('p', 4),
                cm.shadow('xl'),
              )}
            >
              <div
                className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 6))}
              >
                {brand(closeDrawer)}
                <button
                  type="button"
                  aria-label={closeNavLabel}
                  onClick={closeDrawer}
                  className={[
                    cm.display('inline-flex'),
                    cm.h(11),
                    cm.w(11),
                    cm.alignItems('center'),
                    cm.justifyContent('center'),
                    cm.cornerRadius('full'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-variant'),
                    cm.when({ on: 'focus-visible' }).outline(),
                    cm.when({ on: 'focus-visible' }).outline(2),
                    cm.when({ on: 'focus-visible' }).outlineOffset(2),
                    cm.when({ on: 'focus-visible' }).outlineColor('primary'),
                  ].join(' ')}
                >
                  <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))} aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
              <nav
                className={cm.cn(cm.flex1, cm.flex({ direction: 'col', gap: 'sm' }))}
                aria-label={navAriaLabel}
              >
                {renderNavLinks(closeDrawer)}
              </nav>
              <div
                className={cm.cn(
                  cm.sp('mt', 4),
                  cm.flex({ align: 'center' }),
                  cm.borderT,
                  cm.sp('pt', 4),
                )}
              >
                <UserMenu />
              </div>
            </div>
          </div>
        ) : null}

        <main className={cm.minW(0)}>
          <Outlet />
        </main>
      </div>
    )
  }

  return (
    <SidebarLayout
      appName={APP_NAME}
      logoTo="/dashboard"
      navItems={navItems}
      userMenu={<UserMenu />}
      navAriaLabel={navAriaLabel}
    />
  )
}
