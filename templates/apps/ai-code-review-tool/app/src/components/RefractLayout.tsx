import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { SidebarLayout } from '@molecule/app-sidebar-layout-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { useIsMobile } from '../lib/use-is-mobile.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

/**
 * Refract app shell.
 *
 * Desktop (≥768px): the shared `SidebarLayout` — left vertical nav +
 * bottom user-menu slot, recoloured per Refract's violet/cyan dev-tools
 * palette via the design tokens in theme.css.
 *
 * Mobile (<768px): the shared rail has no collapse (a known fleet gap),
 * and at 390px its fixed 240px width squeezes content to ~150px. This
 * template-local mobile shell replaces it with a sticky top bar (brand +
 * theme + user menu + hamburger) and a slide-in drawer carrying the same
 * nav items — the fleet mobile-shell pattern. The two shells are
 * conditionally RENDERED off `useIsMobile()` (never CSS-hidden), so no
 * duplicate nav `data-mol-id`s or double page mounts exist in the DOM.
 */
const NAV_KEYS = [
  { to: '/dashboard', key: 'dashboard', defaultLabel: 'Dashboard', icon: 'dashboard' },
  { to: '/repos', key: 'repositories', defaultLabel: 'Repositories', icon: 'storage' },
  { to: '/history', key: 'history', defaultLabel: 'Review History', icon: 'rate_review' },
  { to: '/rules', key: 'rules', defaultLabel: 'Rules', icon: 'gavel' },
  { to: '/reports', key: 'reports', defaultLabel: 'Reports', icon: 'analytics' },
  {
    to: '/notifications',
    key: 'notifications',
    defaultLabel: 'Notifications',
    icon: 'notifications',
  },
  { to: '/search', key: 'search', defaultLabel: 'Search', icon: 'search' },
  { to: '/settings', key: 'settings', defaultLabel: 'Settings', icon: 'settings' },
] as const

/** Slide-in drawer nav for phones — 44px+ tap targets, closes on navigate. */
function MobileDrawerNav({
  onNavigate,
  isOpen,
  onClose,
}: {
  onNavigate: () => void
  isOpen: boolean
  onClose: () => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const firstLinkRef = useRef<HTMLAnchorElement>(null)

  // Move focus into the drawer when it opens so keyboard/SR users land in it.
  useEffect(() => {
    if (isOpen) firstLinkRef.current?.focus()
  }, [isOpen])

  // Close on Escape while the drawer is open.
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isOpen, onClose])

  const activeKey =
    NAV_KEYS.reduce<string | null>((best, item) => {
      const isMatch = pathname === item.to || pathname.startsWith(`${item.to}/`)
      if (!isMatch) return best
      if (best === null) return item.key
      const bestItem = NAV_KEYS.find((i) => i.key === best)
      return bestItem && item.to.length > bestItem.to.length ? item.key : best
    }, null) ?? null

  return (
    <div
      className={cm.cn(cm.position('fixed'), cm.inset(0), cm.zIndex(50), cm.hiddenFrom('md'))}
      data-mol-id="mobile-drawer"
      role="dialog"
      aria-modal="true"
      aria-label={t('refractLayout.primaryNavLabel', {}, { defaultValue: 'Primary navigation' })}
    >
      {/* Scrim */}
      <button
        type="button"
        aria-label={t('refractLayout.closeMenu', {}, { defaultValue: 'Close menu' })}
        className={cm.cn(
          cm.position('absolute'),
          cm.inset(0),
          cm.w('full'),
          cm.h('full'),
          cm.bgColor('black', 50),
          cm.cursor('default'),
        )}
        onClick={onClose}
      />
      <div
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.position('absolute'),
          cm.offset('left', 0),
          cm.offset('top', 0),
          cm.offset('bottom', 0),
          cm.w(72),
          cm.maxW({ vw: 85 }),
          cm.bgColor('surface'),
          cm.borderWidth(undefined, 'right'),
          cm.borderColor('outline-variant'),
          cm.shadow('xl'),
          cm.overflow('auto', 'y'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('p', 4))}>
          <BrandWordmark as="span" size="sm" />
          <button
            type="button"
            onClick={onClose}
            aria-label={t('refractLayout.closeMenu', {}, { defaultValue: 'Close menu' })}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.w(11),
              cm.h(11),
              cm.cornerRadius('full'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.transition('colors'),
            )}
            data-mol-id="mobile-drawer-close"
          >
            <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
              close
            </span>
          </button>
        </div>
        <nav
          className={cm.cn(cm.flex1, cm.flex({ direction: 'col' }), cm.sp('px', 2), cm.sp('pb', 4))}
          aria-label={t(
            'refractLayout.primaryNavLabel',
            {},
            { defaultValue: 'Primary navigation' },
          )}
        >
          {NAV_KEYS.map((item, i) => {
            const isActive = item.key === activeKey
            return (
              <Link
                key={item.key}
                to={item.to}
                ref={i === 0 ? firstLinkRef : undefined}
                onClick={onNavigate}
                data-mol-id={`mobile-nav-${item.key}`}
                aria-current={isActive ? 'page' : undefined}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.sp('px', 3),
                  cm.minH({ px: 44 }),
                  cm.cornerRadius('xl'),
                  cm.textSize('sm'),
                  cm.transition('colors'),
                  isActive
                    ? cm.cn(
                        cm.bgColor('primary-container'),
                        cm.textColor('on-primary-container'),
                        cm.fontWeight('semibold'),
                      )
                    : cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container'),
                      ),
                )}
              >
                {item.icon ? (
                  <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
                    {item.icon}
                  </span>
                ) : null}
                <span>
                  {t(`refractLayout.nav.${item.key}`, {}, { defaultValue: item.defaultLabel })}
                </span>
              </Link>
            )
          })}
        </nav>
      </div>
    </div>
  )
}

/** Sticky top bar + hamburger — the only chrome on phones. */
function MobileTopBar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <header
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('px', 3),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(40),
        cm.h(14),
        cm.bgColor('surface', 95),
        cm.backdropBlur(),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant'),
      )}
      data-mol-id="mobile-topbar"
    >
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label={t('refractLayout.openMenu', {}, { defaultValue: 'Open menu' })}
        aria-expanded={false}
        aria-haspopup="dialog"
        data-mol-id="mobile-menu-btn"
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('ml', -2),
          cm.w(11),
          cm.h(11),
          cm.flexShrink(0),
          cm.cornerRadius('full'),
          cm.when({ on: 'hover' }).bgColor('surface-container'),
          cm.transition('colors'),
        )}
      >
        <span className={cm.cn('material-symbols-outlined')} aria-hidden="true">
          menu
        </span>
      </button>
      <Link
        to="/dashboard"
        className={cm.cn(cm.flexShrink(0), cm.minW(0), cm.textTruncate)}
        aria-label={APP_NAME}
      >
        <BrandWordmark as="span" size="sm" />
      </Link>
      <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(1), cm.flexShrink(0))}>
        <ThemeToggle className={cm.cn(cm.w(11), cm.h(11), cm.flexShrink(0))} />
        <UserMenu compact />
      </div>
    </header>
  )
}

export function RefractLayout() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const isMobile = useIsMobile()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { pathname } = useLocation()

  // Close the drawer whenever the route changes (drawer links do this via
  // onNavigate; this also covers in-page navigations).
  useEffect(() => {
    setDrawerOpen(false)
  }, [pathname])

  // Lock body scroll while the drawer is open.
  useEffect(() => {
    if (!drawerOpen) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [drawerOpen])

  const navItems = NAV_KEYS.map((item) => ({
    to: item.to,
    key: item.key,
    icon: item.icon,
    label: t(`refractLayout.nav.${item.key}`, {}, { defaultValue: item.defaultLabel }),
  }))

  if (isMobile) {
    return (
      <div
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.minH('screen'),
          cm.bgColor('background'),
        )}
      >
        <MobileTopBar onOpenMenu={() => setDrawerOpen(true)} />
        {drawerOpen ? (
          <MobileDrawerNav
            isOpen={drawerOpen}
            onClose={() => setDrawerOpen(false)}
            onNavigate={() => setDrawerOpen(false)}
          />
        ) : null}
        <main className={cm.flex1}>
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
      userMenu={
        <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }))}>
          <UserMenu />
          <div className={cm.cn(cm.flex({ justify: 'end' }))}>
            <ThemeToggle />
          </div>
        </div>
      }
      navAriaLabel={t('refractLayout.primaryNavLabel', {}, { defaultValue: 'Primary navigation' })}
    />
  )
}
