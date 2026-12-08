// Fleet QA mobile-shell pattern (ai-agent-playground MobileNavShell): the
// shared SidebarLayout renders a fixed-width rail at every viewport, which
// crushes a 390px phone's content column to ~130px. Below `md` (768px) the
// sidebar is not rendered at all and THIS component takes over — a sticky
// top bar (hamburger + wordmark + user menu) and a slide-in nav drawer.
// Conditionally RENDERED via matchMedia, never CSS-hidden, so nav
// data-mol-ids are never duplicated in the DOM.
import { useCallback, useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'
import { buildNavItems, type NavItem } from './nav-items.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

const FOCUS_RING = () =>
  [
    getClassMap().when({ on: 'focus-visible' }).outline(),
    getClassMap().when({ on: 'focus-visible' }).outline(2),
    getClassMap().when({ on: 'focus-visible' }).outlineOffset(2),
    getClassMap().when({ on: 'focus-visible' }).outlineColor('primary'),
  ].join(' ')

export function MobileNavShell() {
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

  const items = buildNavItems(t)
  const isActive = (item: NavItem): boolean =>
    item.matcher
      ? item.matcher(pathname)
      : pathname === item.to || pathname.startsWith(`${item.to}/`)

  return (
    <div className={cm.cn(cm.flex({ direction: 'col' }), cm.h('screen'), cm.overflow('hidden'))}>
      {/* Sticky top bar — in normal flow, so pages need no offset padding. */}
      <div
        data-mol-id="mobile-top-bar"
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
          cm.h({ px: 56 }),
          cm.flexShrink(0),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.sp('px', 2),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 20),
          cm.bgColor('surface-container-lowest', 95),
          cm.backdropBlur('xl'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.minW(0))}>
          <button
            type="button"
            data-mol-id="mobile-nav-toggle"
            aria-label={t('mobileNav.openMenu', {}, { defaultValue: 'Open navigation menu' })}
            aria-expanded={drawerOpen}
            aria-controls="voting-polling-nav-drawer"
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
            to="/dashboard"
            className={cm.cn(
              cm.display('inline-flex'),
              cm.minH({ px: 44 }),
              cm.alignItems('center'),
              cm.textTruncate,
              FOCUS_RING(),
            )}
          >
            <BrandWordmark as="span" size="md" />
          </Link>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexShrink(0))}>
          <ThemeToggle />
          <UserMenu />
        </div>
      </div>

      <main className={cm.cn(cm.flex1, cm.overflow('auto', 'y'), cm.bgColor('background'))}>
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
              cm.backdropBlur('sm'),
            )}
            onClick={closeDrawer}
          />
          <nav
            id="voting-polling-nav-drawer"
            aria-label={t(
              'votingPollingLayout.primaryNavLabel',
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
              cm.borderColor('outline-variant', undefined, 20),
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
                cm.textSize('sm'),
              )}
            >
              {items.map((item) => (
                <li key={item.key}>
                  <Link
                    className={
                      isActive(item)
                        ? cm.cn(
                            cm.flex({ align: 'center', gap: 'md' }),
                            cm.sp('px', 4),
                            cm.sp('py', 3),
                            cm.fontWeight('bold'),
                            cm.cornerRadius('xl'),
                            cm.borderWidth(4, 'left'),
                            cm.borderColor('primary'),
                            cm.bgColor('primary', 5),
                            cm.textColor('primary'),
                            cm.minH({ px: 44 }),
                          )
                        : cm.cn(
                            cm.flex({ align: 'center', gap: 'md' }),
                            cm.sp('px', 4),
                            cm.sp('py', 3),
                            cm.fontWeight('semibold'),
                            cm.cornerRadius('xl'),
                            cm.borderWidth(4, 'left'),
                            cm.borderColor('transparent'),
                            cm.textColor('on-surface-variant'),
                            cm.when({ on: 'hover' }).bgColor('surface-container'),
                            cm.when({ on: 'hover' }).textColor('on-surface'),
                            cm.minH({ px: 44 }),
                            FOCUS_RING(),
                          )
                    }
                    data-mol-id="mobile-nav-item"
                    onClick={closeDrawer}
                    to={item.to}
                  >
                    <span className="material-symbols-outlined" aria-hidden="true">
                      {item.icon}
                    </span>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      )}
    </div>
  )
}
