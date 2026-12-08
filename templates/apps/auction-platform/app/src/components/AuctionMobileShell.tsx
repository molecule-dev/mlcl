// Fleet QA mobile-shell pattern (ai-agent-playground MobileNavShell): the
// shared SidebarLayout renders a fixed 240px rail at every width, which
// crushes a 390px phone's content column to ~150px. Below `md` (768px) the
// sidebar is not rendered at all and THIS shell takes over — a sticky top bar
// (hamburger + wordmark + user menu) and a slide-in nav drawer. Conditionally
// RENDERED via matchMedia (see AuctionPlatformLayout), never CSS-hidden, so
// nav `data-mol-id`s are never duplicated in the DOM.
import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'

/** Same shape the shared SidebarLayout's navItems prop carries. */
export interface AuctionNavItem {
  to: string
  key: string
  icon: string
  label: string
}

const FOCUS_RING = () =>
  [
    getClassMap().when({ on: 'focus-visible' }).outline(),
    getClassMap().when({ on: 'focus-visible' }).outline(2),
    getClassMap().when({ on: 'focus-visible' }).outlineOffset(2),
    getClassMap().when({ on: 'focus-visible' }).outlineColor('primary'),
  ].join(' ')

interface AuctionMobileShellProps {
  navItems: AuctionNavItem[]
  userMenu?: ReactNode
}

export function AuctionMobileShell({ navItems, userMenu }: AuctionMobileShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const closeDrawer = useCallback((): void => setDrawerOpen(false), [])

  // Any navigation closes the drawer.
  useEffect(() => {
    setDrawerOpen(false)
  }, [pathname])

  // While open: Escape closes, background scroll locks.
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

  // Single-active-item resolution: longest prefix match, same rule the
  // desktop sidebar uses so both shells agree on the highlighted item.
  const activeKey = navItems.reduce<string | null>((best, item) => {
    const isMatch = pathname === item.to || pathname.startsWith(`${item.to}/`)
    if (!isMatch) return best
    if (best === null) return item.key
    const bestItem = navItems.find((i) => i.key === best)
    return bestItem && item.to.length > bestItem.to.length ? item.key : best
  }, null)

  return (
    <div className={cm.cn(cm.flex({ direction: 'col' }), cm.h('screen'), cm.overflow('hidden'))}>
      {/* Sticky top bar — in normal flow, so pages need no offset padding. */}
      <header
        data-mol-id="mobile-top-bar"
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 2 }),
          cm.h({ px: 56 }),
          cm.flexShrink(0),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.sp('px', 2),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 40),
          cm.bgColor('surface-container-lowest', 95),
          cm.backdropBlur('xl'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 1 }), cm.minW(0))}>
          <button
            type="button"
            data-mol-id="mobile-nav-toggle"
            aria-label={t('mobileNav.openMenu', {}, { defaultValue: 'Open navigation menu' })}
            aria-expanded={drawerOpen}
            aria-controls="auction-nav-drawer"
            onClick={() => setDrawerOpen(true)}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.roundedFull,
              cm.h(11),
              cm.w(11),
              cm.flexShrink(0),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              FOCUS_RING(),
            )}
          >
            <span className={cm.cn(cm.textSize('2xl'), 'material-symbols-outlined')} aria-hidden>
              menu
            </span>
          </button>
          <Link
            to="/auctions"
            className={cm.cn(
              // h-11 keeps the wordmark a 44px tap target next to the hamburger.
              cm.flex({ align: 'center' }),
              cm.h(11),
              cm.sp('px', 1),
              cm.textTruncate,
              FOCUS_RING(),
            )}
            aria-label={APP_NAME}
          >
            <BrandWordmark as="span" size="sm" />
          </Link>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 1 }),
            cm.flexShrink(0),
            cm.minW(0),
            cm.maxW({ percent: 55 }),
          )}
        >
          {userMenu}
        </div>
      </header>

      <main className={cm.cn(cm.flex1, cm.overflow('auto', 'y'), cm.bgColor('surface-container'))}>
        <Outlet />
      </main>

      {/* Slide-in drawer + scrim */}
      {drawerOpen && (
        <div
          className={cm.cn(cm.position('fixed'), cm.inset(0), cm.zIndex(50))}
          data-mol-id="mobile-nav-drawer-root"
        >
          <button
            type="button"
            aria-label={t('mobileNav.closeMenu', {}, { defaultValue: 'Close navigation menu' })}
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.h('full'),
              cm.w('full'),
              cm.cursor('default'),
              cm.bgColor('black', 60),
            )}
            onClick={closeDrawer}
          />
          <nav
            id="auction-nav-drawer"
            aria-label={t(
              'auctionPlatformLayout.primaryNavLabel',
              {},
              { defaultValue: 'Primary navigation' },
            )}
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.position('absolute'),
              cm.offset('left', 0),
              cm.offset('top', 0),
              cm.h('full'),
              cm.w({ px: 280 }),
              cm.maxW({ vw: 85 }),
              cm.bgColor('surface-container-lowest'),
              cm.borderWidth(undefined, 'right'),
              cm.borderColor('outline-variant', undefined, 40),
              cm.shadow('xl'),
            )}
            data-mol-id="mobile-nav-drawer"
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('px', 5),
                cm.sp('pt', 5),
                cm.sp('pb', 2),
              )}
            >
              <BrandWordmark as="span" size="md" />
              <button
                type="button"
                aria-label={t('mobileNav.closeMenu', {}, { defaultValue: 'Close navigation menu' })}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.roundedFull,
                  cm.h(11),
                  cm.w(11),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                  FOCUS_RING(),
                )}
                data-mol-id="mobile-nav-close"
                onClick={closeDrawer}
              >
                <span
                  className={cm.cn(cm.textSize('2xl'), 'material-symbols-outlined')}
                  aria-hidden
                >
                  close
                </span>
              </button>
            </div>
            <ul
              className={cm.cn(
                cm.flex1,
                cm.sp('p', 3),
                cm.spaceBetween(1, 'vertical'),
                cm.overflow('auto', 'y'),
                cm.listStyle('none'),
                cm.sp('p', 0),
                cm.sp('m', 0),
              )}
            >
              {navItems.map((item) => {
                const isActive = item.key === activeKey
                return (
                  <li key={item.key}>
                    <Link
                      to={item.to}
                      data-mol-id="mobile-nav-item"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={closeDrawer}
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'sm' }),
                        cm.sp('px', 4),
                        cm.sp('py', 3),
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        cm.roundedFull,
                        isActive
                          ? cm.cn(cm.bgPrimaryContainer, cm.textOnPrimaryContainer)
                          : cm.cn(cm.textMuted, cm.link),
                      )}
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>
        </div>
      )}
    </div>
  )
}

export default AuctionMobileShell
