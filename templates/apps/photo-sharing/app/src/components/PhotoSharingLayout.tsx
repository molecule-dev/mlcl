import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { SidebarLayout } from '@molecule/app-sidebar-layout-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

/**
 * Authenticated shell.
 *
 * Desktop (>768px): the shared `SidebarLayout` — left sidebar nav +
 * UserMenu + ThemeToggle in the bordered chrome footer. Seven primary nav
 * entries map to the
 * visually-prominent screens in screen-map.json; the remaining auth'd
 * routes (PhotoDetail, AlbumDetail, Profile) are deep-linked from
 * inside their parent index pages.
 *
 * Mobile (≤768px): a template-local shell per the fleet mobile pattern —
 * a sticky top bar (hamburger + brand + user menu) with the nav in a
 * slide-in drawer (overlay + Escape + route-change close). The shared
 * sidebar has a fixed inline width and no collapse, which crushed every
 * page into a ~150px column at 390px.
 */

const NAV_KEYS = [
  { to: '/explore', key: 'explore', defaultLabel: 'Explore', icon: 'photo_library' },
  { to: '/galleries', key: 'galleries', defaultLabel: 'Galleries', icon: 'collections_bookmark' },
  { to: '/albums', key: 'albums', defaultLabel: 'Albums', icon: 'photo_album' },
  { to: '/my-photos', key: 'myPhotos', defaultLabel: 'My photos', icon: 'image' },
  { to: '/favorites', key: 'favorites', defaultLabel: 'Favorites', icon: 'favorite' },
  { to: '/upload', key: 'upload', defaultLabel: 'Upload', icon: 'cloud_upload' },
  { to: '/settings', key: 'settings', defaultLabel: 'Settings', icon: 'settings' },
] as const

const MOBILE_MQ = '(max-width: 768px)'

function useIsMobile(): boolean {
  // Client-only SPA (no SSR) — initialize from the live media query so the
  // correct shell paints on the very first frame (no sidebar flash on phones).
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(MOBILE_MQ).matches,
  )
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MQ)
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [])
  return isMobile
}

function BrandMark({ cm, logoTo }: { cm: ReturnType<typeof getClassMap>; logoTo: string }) {
  const { pathname } = useLocation()
  const samePath = pathname === logoTo
  return (
    <Link
      to={samePath ? `${logoTo}#top` : logoTo}
      data-mol-id="layout-brand"
      className={cm.cn(cm.flex({ align: 'center' }), cm.minW(0))}
    >
      <BrandWordmark as="span" size="lg" />
    </Link>
  )
}

export function PhotoSharingLayout() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const location = useLocation()
  const isMobile = useIsMobile()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const navItems = NAV_KEYS.map((item) => ({
    to: item.to,
    key: item.key,
    icon: item.icon,
    label: t(`photoSharingLayout.nav.${item.key}`, {}, { defaultValue: item.defaultLabel }),
  }))
  const navAriaLabel = t(
    'photoSharingLayout.primaryNavLabel',
    {},
    { defaultValue: 'Primary navigation' },
  )
  const closeDrawer = (): void => setDrawerOpen(false)

  // Any route change closes the mobile drawer.
  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname])

  // Escape closes the drawer.
  useEffect(() => {
    if (!drawerOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [drawerOpen])

  if (!isMobile) {
    return (
      <SidebarLayout
        appName={APP_NAME}
        logoTo="/explore"
        navItems={navItems}
        userMenu={<UserMenu />}
        themeToggle={<ThemeToggle />}
        navAriaLabel={navAriaLabel}
      />
    )
  }

  return (
    <div
      className={cm.cn(
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      {/* Sticky top bar */}
      <header
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.h(14),
          cm.sp('px', 3),
          cm.bgColor('surface', 95),
          cm.backdropBlur('md'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
        data-mol-id="layout-mobile-topbar"
      >
        <button
          type="button"
          data-mol-id="layout-menu-toggle"
          aria-label={t(
            'photoSharingLayout.openMenu',
            {},
            { defaultValue: 'Open navigation menu' },
          )}
          aria-expanded={drawerOpen}
          aria-controls="mobile-nav-drawer"
          onClick={() => setDrawerOpen(true)}
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(10),
            cm.h(10),
            cm.flexShrink(0),
            cm.cornerRadius('lg'),
            cm.textColor('on-surface'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))} aria-hidden="true">
            menu
          </span>
        </button>
        <BrandMark cm={cm} logoTo="/explore" />
        <UserMenu />
      </header>

      {/* Slide-in drawer — mounted only while open so the closed, off-screen
          geometry never leaks into overflow audits or the tab order. */}
      {drawerOpen ? (
        <>
          <div
            role="presentation"
            onClick={closeDrawer}
            data-mol-id="layout-drawer-overlay"
            className={cm.cn(
              cm.position('fixed'),
              cm.inset(0),
              cm.zIndex(40),
              cm.bgColor('black', 40),
              cm.backdropBlur({ px: 2 }),
            )}
          />
          <aside
            id="mobile-nav-drawer"
            data-mol-id="layout-sidebar"
            aria-label={navAriaLabel}
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.position('fixed'),
              cm.offset('top', 0),
              cm.offset('bottom', 0),
              cm.offset('left', 0),
              cm.zIndex(50),
              cm.w(72),
              cm.maxW({ vw: 85 }),
              cm.bgColor('surface'),
              cm.borderWidth(undefined, 'right'),
              cm.borderColor('outline-variant'),
              cm.overflow('auto', 'y'),
              cm.shadow('2xl'),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('px', 4),
                cm.h(14),
              )}
            >
              <BrandMark cm={cm} logoTo="/explore" />
              <button
                type="button"
                data-mol-id="layout-menu-close"
                aria-label={t(
                  'photoSharingLayout.closeMenu',
                  {},
                  { defaultValue: 'Close navigation menu' },
                )}
                onClick={closeDrawer}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.w(10),
                  cm.h(10),
                  cm.cornerRadius('lg'),
                  cm.textColor('on-surface'),
                  cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                )}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize('2xl'))} aria-hidden="true">
                  close
                </span>
              </button>
            </div>
            <nav className={cm.cn(cm.flex1, cm.sp('p', 3))}>
              <ul className={cm.cn(cm.flex({ direction: 'col' }), cm.stack(1))}>
                {navItems.map((item) => {
                  const isActive =
                    location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)
                  return (
                    <li key={item.key}>
                      <Link
                        to={item.to}
                        data-mol-id={`nav-${item.key}`}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={closeDrawer}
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
                          <span className="material-symbols-outlined" aria-hidden="true">
                            {item.icon}
                          </span>
                        ) : null}
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </nav>
          </aside>
        </>
      ) : null}

      <main className={cm.cn(cm.pageShellContent)}>
        <Outlet />
      </main>
    </div>
  )
}
