// Fleet QA mobile-shell pattern (ai-agent-playground / clipboard-manager
// MobileNavShell): the shared SidebarLayout renders its fixed-width rail at
// every width, which crushes a 390px phone's content column. Below `md`
// (768px) ParcelaLayout does not render the sidebar at all and THIS component
// takes over — a sticky top bar (hamburger + wordmark + user menu) and a
// slide-in nav drawer. Conditionally RENDERED via matchMedia, never
// CSS-hidden, so nav `data-mol-id`s are never duplicated in the DOM.
import { useCallback, useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

const FOCUS_RING = () =>
  [
    getClassMap().when({ on: 'focus-visible' }).outline(),
    getClassMap().when({ on: 'focus-visible' }).outline(2),
    getClassMap().when({ on: 'focus-visible' }).outlineOffset(2),
    getClassMap().when({ on: 'focus-visible' }).outlineColor('primary'),
  ].join(' ')

const NAV_ITEMS = [
  { to: '/dashboard', key: 'dashboard', defaultLabel: 'Dashboard', icon: 'dashboard' },
  { to: '/documents', key: 'documents', defaultLabel: 'Documents', icon: 'description' },
  { to: '/upload', key: 'upload', defaultLabel: 'Upload', icon: 'upload_file' },
  { to: '/rules', key: 'rules', defaultLabel: 'Filing rules', icon: 'rule' },
  { to: '/settings', key: 'settings', defaultLabel: 'Settings', icon: 'settings' },
] as const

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

  // Longest prefix-match, mirroring SidebarLayout's active resolution so a
  // document-detail route keeps "Documents" lit.
  const activeKey = NAV_ITEMS.reduce<string | null>((best, item) => {
    const isMatch = pathname === item.to || pathname.startsWith(`${item.to}/`)
    if (!isMatch) return best
    if (best === null) return item.key
    const bestItem = NAV_ITEMS.find((i) => i.key === best)
    return bestItem && item.to.length > bestItem.to.length ? item.key : best
  }, null)

  return (
    <div className={cm.cn(cm.flex({ direction: 'col' }), cm.h('screen'), cm.overflow('hidden'))}>
      {/* Sticky top bar — in normal flow, so pages need no offset padding. */}
      <header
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
          cm.borderColor('outline-variant', undefined, 40),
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
            aria-controls="parcela-nav-drawer"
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
            <span
              className={cm.cn('material-symbols-outlined')}
              style={{ fontSize: 24 }}
              aria-hidden="true"
            >
              menu
            </span>
          </button>
          {/* No wordmark here: the shared SidebarUserCard already needs ~230px
              at 390px, and a brand link beside it truncates to one letter. The
              drawer header carries the brand instead. */}
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexShrink(0))}>
          <UserMenu />
        </div>
      </header>

      <main
        className={cm.cn(
          cm.flex1,
          cm.overflow('auto', 'y'),
          cm.bgColor('surface-container-lowest'),
        )}
      >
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
            id="parcela-nav-drawer"
            aria-label={t(
              'parcelaLayout.primaryNavLabel',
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
              <BrandWordmark as="span" />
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
                  className={cm.cn('material-symbols-outlined')}
                  style={{ fontSize: 24 }}
                  aria-hidden="true"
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
              {NAV_ITEMS.map((item) => {
                const isActive = item.key === activeKey
                return (
                  <li key={item.key}>
                    <Link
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
                      data-mol-id={`mobile-nav-${item.key}`}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={closeDrawer}
                      to={item.to}
                    >
                      <span
                        className={cm.cn('material-symbols-outlined')}
                        style={{ fontSize: 20 }}
                        aria-hidden="true"
                      >
                        {item.icon}
                      </span>
                      {t(`parcelaLayout.nav.${item.key}`, {}, { defaultValue: item.defaultLabel })}
                    </Link>
                  </li>
                )
              })}
            </ul>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.sp('px', 5),
                cm.sp('py', 4),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('outline-variant', undefined, 40),
              )}
            >
              <ThemeToggle />
            </div>
          </nav>
        </div>
      )}
    </div>
  )
}

export default MobileNavShell
