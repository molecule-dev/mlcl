import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'
import { UserMenu } from './UserMenu.js'
import { NAV_KEYS } from './VellumLayout.js'

/**
 * Mobile shell for Vellum's signed-in surfaces (<768px).
 *
 * The shared SidebarLayout renders a fixed 240px rail at every width, which
 * crushes a 390px phone's content column to ~150px. Below `md` this shell
 * takes over instead: a sticky top bar (hamburger + wordmark + user menu)
 * and a slide-in nav drawer carrying the SAME nav items as the desktop
 * sidebar. Conditionally RENDERED via matchMedia (see VellumLayout), never
 * CSS-hidden, so nav `data-mol-id`s are never duplicated in the DOM.
 */
export function VellumMobileShell({ children }: { children?: ReactNode }) {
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

  // Same longest-prefix active resolution as the desktop sidebar.
  const activeKey =
    NAV_KEYS.reduce<string | null>((best, item) => {
      const isMatch = pathname === item.to || pathname.startsWith(`${item.to}/`)
      if (!isMatch) return best
      if (best === null) return item.key
      const bestItem = NAV_KEYS.find((i) => i.key === best)
      return bestItem && item.to.length > bestItem.to.length ? item.key : best
    }, null) ?? null

  const navLabel = (key: string, defaultLabel: string): string =>
    t(`vellumLayout.nav.${key}`, {}, { defaultValue: defaultLabel })

  return (
    <div className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.bgColor('surface'))}>
      {/* Sticky top bar — in normal flow, so pages need no offset padding. */}
      <header
        data-mol-id="mobile-top-bar"
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.h(14),
          cm.flexShrink(0),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant'),
          cm.bgColor('surface', 95),
          cm.backdropBlur(),
          cm.sp('px', 2),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.minW(0))}>
          <button
            type="button"
            data-mol-id="mobile-nav-toggle"
            aria-label={t('vellumLayout.openMenu', {}, { defaultValue: 'Open navigation menu' })}
            aria-expanded={drawerOpen}
            aria-controls="vellum-nav-drawer"
            onClick={() => setDrawerOpen(true)}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.roundedFull,
              cm.h(11),
              cm.w(11),
              cm.flexShrink(0),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container'),
              cm.when({ on: 'focus-visible' }).outline(),
              cm.when({ on: 'focus-visible' }).outline(2),
              cm.when({ on: 'focus-visible' }).outlineOffset(2),
              cm.when({ on: 'focus-visible' }).outlineColor('primary'),
            )}
          >
            <span className={cm.cn(cm.textSize('2xl'), 'material-symbols-outlined')} aria-hidden>
              menu
            </span>
          </button>
          <div className={cm.sp('px', 1)}>
            <BrandWordmark to="/dashboard" size="sm" />
          </div>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center' }),
            cm.minW(0),
            cm.maxW({ vw: 45 }),
            cm.flexShrink(1),
          )}
        >
          <UserMenu />
        </div>
      </header>

      <main className={cm.flex1}>{children ?? <Outlet />}</main>

      {/* Slide-in drawer + scrim */}
      {drawerOpen ? (
        <div
          className={cm.cn(cm.position('fixed'), cm.inset(0), cm.zIndex(50))}
          data-mol-id="mobile-nav-drawer-root"
        >
          <button
            type="button"
            aria-label={t('vellumLayout.closeMenu', {}, { defaultValue: 'Close navigation menu' })}
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.h('full'),
              cm.w('full'),
              cm.cursor('default'),
              cm.bgColor('black', 50),
              cm.backdropBlur('sm'),
            )}
            onClick={closeDrawer}
          />
          <nav
            id="vellum-nav-drawer"
            aria-label={t(
              'vellumLayout.primaryNavLabel',
              {},
              { defaultValue: 'Primary navigation' },
            )}
            data-mol-id="mobile-nav-drawer"
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.position('absolute'),
              cm.offset('left', 0),
              cm.offset('top', 0),
              cm.h('full'),
              cm.w({ px: 280 }),
              cm.maxW({ vw: 85 }),
              cm.borderWidth(undefined, 'right'),
              cm.borderColor('outline-variant'),
              cm.bgColor('surface'),
              cm.shadow('xl'),
            )}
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
                aria-label={t(
                  'vellumLayout.closeMenu',
                  {},
                  { defaultValue: 'Close navigation menu' },
                )}
                data-mol-id="mobile-nav-close"
                onClick={closeDrawer}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.roundedFull,
                  cm.h(11),
                  cm.w(11),
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).bgColor('surface-container'),
                  cm.when({ on: 'focus-visible' }).outline(),
                  cm.when({ on: 'focus-visible' }).outline(2),
                  cm.when({ on: 'focus-visible' }).outlineOffset(2),
                  cm.when({ on: 'focus-visible' }).outlineColor('primary'),
                )}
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
              )}
            >
              {NAV_KEYS.map((item) => {
                const isActive = item.key === activeKey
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
                        cm.roundedFull,
                        isActive
                          ? cm.cn(cm.bgPrimaryContainer, cm.textOnPrimaryContainer)
                          : cm.cn(cm.textMuted, cm.link),
                      )}
                    >
                      <span className="material-symbols-outlined" aria-hidden="true">
                        {item.icon}
                      </span>
                      <span>{navLabel(item.key, item.defaultLabel)}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>
        </div>
      ) : null}
    </div>
  )
}
