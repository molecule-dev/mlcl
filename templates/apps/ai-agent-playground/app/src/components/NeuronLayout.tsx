// Neuron's app shell — the SHARED `ResponsiveAppShell` compound from
// `@molecule/app-ui-react`. The shell owns the breakpoint split (768px, one
// chrome mounted per breakpoint): the desktop Sidebar and the mobile Drawer
// (full APG dialog — focus trap, Escape/backdrop close, scroll lock,
// auto-close on navigation) render the SAME nav element, and the mobile-only
// menu trigger is rendered by the shell's TopBar itself. The former
// hand-rolled hamburger/drawer state machine (MobileNavShell) and the
// matchMedia-conditioned desktop rail (SideNavBar + useIsMobile) are deleted
// with it.
import type { ReactElement } from 'react'
import { Link, Outlet, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell, useIsDesktop } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { buildNavItems, type NavItem } from './nav-items.js'
import { TopBarActions } from './TopAppBar.js'

interface NeuronLayoutProps {
  title: string
  ctaLabel?: string
  ctaTo?: string
}

export function NeuronLayout({ title, ctaLabel, ctaTo }: NeuronLayoutProps): ReactElement {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()

  const items: NavItem[] = buildNavItems(t)

  // Single-active-item resolution: highlight the nav item whose path is the
  // longest prefix-match of the current pathname (never every ancestor).
  const activePath = items.reduce<string | null>((best, item) => {
    const isMatch = pathname === item.path || pathname.startsWith(`${item.path}/`)
    if (!isMatch) return best
    if (best === null) return item.path
    return item.path.length > best.length ? item.path : best
  }, null)

  // Same-route clicks append `#top` so the URL still changes (no dead links).
  const safeTarget = (to: string): string => {
    const samePath = pathname === to || pathname + '/' === to
    return samePath ? `${to.replace(/\/$/, '')}#top` : to
  }

  // One nav element for BOTH mounts — the shell instantiates only the
  // breakpoint's copy, so the links are never in the DOM twice.
  const nav = (
    <ul
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 'xs' }),
        cm.fontWeight('medium'),
        cm.textSize('sm'),
        cm.fontFamily('body'),
        cm.letterSpacing('tight'),
      )}
    >
      {items.map((item) => {
        const isActive = item.path === activePath
        return (
          <li key={item.path}>
            <Link
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.sp('px', 3),
                cm.minH({ px: 44 }),
                cm.cornerRadius('default'),
                cm.borderWidth(2, 'left'),
                cm.sp('py', 2),
                cm.transition('colors'),
                cm.duration(200),
                isActive
                  ? cm.cn(
                      cm.sp('pl', 4),
                      cm.borderColor('primary'),
                      cm.bgColor('surface', 5),
                      cm.fontWeight('bold'),
                      cm.textColor('tertiary-fixed'),
                    )
                  : cm.cn(
                      cm.borderColor('transparent'),
                      cm.textColor('foreground-secondary'),
                      cm.when({ on: 'hover' }).bgColor('surface', 5),
                      cm.when({ on: 'hover' }).textColor('foreground-tertiary'),
                    ),
              )}
              data-mol-id={`nav-${item.path.replace(/^\//, '').replace(/\//g, '-')}`}
              aria-current={isActive ? 'page' : undefined}
              to={safeTarget(item.path)}
            >
              <span
                className={cm.cn(cm.iconGlyphFont, cm.flexShrink(0))}
                style={{ fontSize: 20 }}
                aria-hidden="true"
              >
                {item.icon}
              </span>
              <span>{item.label}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )

  const brand = (
    <Link
      to={safeTarget('/dashboard')}
      data-mol-id="nav-brand"
      className={cm.cn(cm.display('block'))}
    >
      <h1
        className={cm.cn(
          cm.textSize('xl'),
          cm.fontWeight('black'),
          cm.textColor('tertiary-fixed'),
          cm.letterSpacing('widest'),
        )}
      >
        {t(
          'sideNav.brandName',
          { appName: APP_NAME.toUpperCase() },
          { defaultValue: '{{appName}}' },
        )}
      </h1>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.sp('mt', 1),
          cm.fontFamily('mono'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wider'),
          cm.textColor('foreground-secondary'),
        )}
      >
        {t('sideNav.brandVersion', {}, { defaultValue: 'V2.0.4' })}
      </p>
    </Link>
  )

  const navAriaLabel = t('mobileNav.primaryNav', {}, { defaultValue: 'Primary navigation' })

  // Page-title block for the top bar — the desktop TopAppBar's leading title,
  // kept on both breakpoints so the current surface is always named.
  const pageTitle = (
    <span
      className={cm.cn(
        cm.fontWeight('bold'),
        cm.textSize('sm'),
        cm.textTruncate,
        cm.fontFamily('mono'),
        cm.textTransform('uppercase'),
        cm.letterSpacing('wider'),
        cm.textColor('violet-400'),
      )}
    >
      {title}
    </span>
  )

  // The shell's TopBar is mobile-only: a non-mobileOnly TopBar becomes a
  // squeezed flex-row COLUMN on desktop (the shared shell's documented
  // composition is mobileOnly + desktop chrome elsewhere). On desktop the
  // page title + actions render as the content column's header strip — only
  // one copy mounts per breakpoint.
  const topBarActions = <TopBarActions ctaLabel={ctaLabel} ctaTo={ctaTo} />
  const isDesktop = useIsDesktop()

  return (
    <ResponsiveAppShell
      sidebarWidth={260}
      className={cm.cn(cm.bgColor('surface-container-lowest'), cm.textColor('on-surface'))}
    >
      {/*
        Top bar (mobile only): the shell renders the 44px menu trigger
        itself below 768px. Carries the page title + the former TopAppBar
        actions (search popover, theme, notifications, user menu, page CTA).
      */}
      <ResponsiveAppShell.TopBar
        mobileOnly
        brand={pageTitle}
        actions={topBarActions}
        className={cm.cn(cm.bgColor('surface-container-lowest', 80), cm.backdropBlur('xl'))}
      />

      {/*
        Desktop sidebar (>=768px): the dark contrast rail — brand block + nav,
        with the theme toggle in the shell's bordered footer row.
      */}
      <ResponsiveAppShell.Sidebar
        navLabel={navAriaLabel}
        className={cm.cn(
          cm.bgColor('on-tertiary-fixed'),
          cm.borderWidth(undefined, 'right'),
          cm.borderColor('outline-variant', undefined, 15),
          cm.when({ dark: true }).bgColor('surface-container-lowest'),
        )}
        dataMolId="side-nav-bar"
      >
        <div className={cm.cn(cm.sp('px', 2), cm.sp('pb', 6))}>{brand}</div>
        {nav}
      </ResponsiveAppShell.Sidebar>

      {/*
        Mobile drawer (<768px): the shell's APG dialog over the SAME nav
        element, with the brand block in its header.
      */}
      <ResponsiveAppShell.Drawer
        navLabel={navAriaLabel}
        header={brand}
        className={cm.cn(
          cm.bgColor('on-tertiary-fixed'),
          cm.borderWidth(undefined, 'right'),
          cm.borderColor('outline-variant', undefined, 15),
          cm.when({ dark: true }).bgColor('surface-container-lowest'),
        )}
      >
        {nav}
      </ResponsiveAppShell.Drawer>

      <ResponsiveAppShell.Content>
        {isDesktop && (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between', gap: 3 }),
              cm.h(12),
              cm.flexShrink(0),
              cm.alignItems('center'),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('surface', undefined, 5),
              cm.bgColor('surface-container-lowest', 80),
              cm.sp('px', 6),
              cm.backdropBlur('xl'),
            )}
          >
            {pageTitle}
            {topBarActions}
          </div>
        )}
        <div className={cm.cn(cm.sp('p', 6), cm.minH('screen'), cm.bgColor('surface-container'))}>
          <Outlet />
        </div>
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}

export default NeuronLayout
