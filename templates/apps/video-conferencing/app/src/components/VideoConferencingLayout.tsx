/**
 * Convoke shell layout — the shared `ResponsiveAppShell`
 * (`@molecule/app-ui-react`), composed the fleet-canonical way: the brand
 * leads the desktop Sidebar, the mobile-only TopBar carries the menu trigger
 * (rendered by the shell when a Drawer is composed) plus the user menu, and
 * the SAME nav element is passed to `.Sidebar` and `.Drawer` so only the
 * mounted breakpoint's copy ever instantiates. The drawer is the shell's full
 * APG dialog (focus trap, Escape/backdrop close, scroll lock, auto-close on
 * navigation) — the former hand-rolled hamburger button, drawer open state
 * and scrim/Escape handlers are deleted with it. The ≥md desktop chrome
 * (page title + search + theme toggle + user menu) rides at the top of the
 * content region as md+-only non-duplicating chrome, exactly where the old
 * sticky top bar sat.
 */
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

const NAV_ITEMS: ReadonlyArray<{ to: string; icon: string; key: string; defaultLabel: string }> = [
  { to: '/dashboard', icon: 'dashboard', key: 'nav.dashboard', defaultLabel: 'Dashboard' },
  { to: '/schedule', icon: 'event', key: 'nav.schedule', defaultLabel: 'Schedule' },
  { to: '/recordings', icon: 'play_circle', key: 'nav.recordings', defaultLabel: 'Recordings' },
  {
    to: '/notifications',
    icon: 'notifications',
    key: 'nav.notifications',
    defaultLabel: 'Notifications',
  },
  { to: '/team-members', icon: 'groups', key: 'nav.team', defaultLabel: 'Team' },
]

const FOOTER_NAV: ReadonlyArray<{ to: string; icon: string; key: string; defaultLabel: string }> = [
  { to: '/settings', icon: 'settings', key: 'nav.settings', defaultLabel: 'Settings' },
  { to: '/billing', icon: 'credit_card', key: 'nav.billing', defaultLabel: 'Billing' },
]

function navLinkClass(cm: ReturnType<typeof getClassMap>, isActive: boolean): string {
  return cm.cn(
    cm.flex({ align: 'center', gap: 3 }),
    cm.sp('px', 3),
    cm.sp('py', 2),
    cm.textSize('sm'),
    cm.fontWeight('medium'),
    cm.cornerRadius('lg'),
    cm.transition('colors'),
    isActive
      ? cm.cn(
          cm.bgColor('primary-container', 30),
          cm.textColor('primary'),
          cm.fontWeight('semibold'),
        )
      : cm.cn(
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).bgColor('surface-container'),
          cm.when({ on: 'hover' }).textColor('on-surface'),
        ),
  )
}

export function VideoConferencingLayout() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const [searchQuery, setSearchQuery] = useState('')
  const [pageTitle, setPageTitle] = useState<string>('')

  useEffect(() => {
    const match = NAV_ITEMS.find((item) => location.pathname.startsWith(item.to))
    setPageTitle(match ? t(match.key, {}, { defaultValue: match.defaultLabel }) : APP_NAME)
  }, [location.pathname, t])

  // New-meeting quick action — the sidebar and the drawer share one element;
  // only the mounted breakpoint's copy ever instantiates.
  const newMeetingButton = (
    <button
      type="button"
      onClick={() => navigate('/schedule')}
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center', gap: 2 }),
        cm.sp('px', 4),
        cm.fontWeight('semibold'),
        cm.textSize('sm'),
        cm.w('full'),
        cm.sp('py', 2.5),
        cm.cornerRadius('lg'),
        cm.textColor('on-primary'),
        cm.gradientDirection('r'),
        cm.gradientFrom('primary'),
        cm.gradientTo('secondary'),
        cm.shadow('md'),
        cm.shadowColor('primary', 25),
        cm.when({ on: 'hover' }).shadow('lg'),
        cm.when({ on: 'hover' }).shadowColor('primary', 40),
        cm.transition('all'),
        cm.when({ on: 'active' }).scale(95),
      )}
    >
      <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>add</span>
      {t('nav.newMeeting', {}, { defaultValue: 'New meeting' })}
    </button>
  )

  // ONE nav element for both breakpoints — the Sidebar (≥768px) and the
  // Drawer (<768px) each render it, but only the mounted breakpoint's copy
  // instantiates. NavLink sets `aria-current="page"` on the active link.
  const nav = (
    <>
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) => navLinkClass(cm, isActive)}
        >
          <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>{item.icon}</span>
          <span>{t(item.key, {}, { defaultValue: item.defaultLabel })}</span>
        </NavLink>
      ))}
    </>
  )

  const footerNav = (
    <>
      {FOOTER_NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) => navLinkClass(cm, isActive)}
        >
          <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>{item.icon}</span>
          <span>{t(item.key, {}, { defaultValue: item.defaultLabel })}</span>
        </NavLink>
      ))}
    </>
  )

  // Brand — leads the desktop sidebar and rides in the mobile-only TopBar.
  // Breakpoint-exclusive mounts, so never duplicated on one screen.
  const desktopBrand = (
    <Link to="/dashboard" className={cm.cn(cm.flex({ align: 'center' }), cm.sp('p', 6))}>
      <BrandWordmark
        as="span"
        subline={t('nav.organization', {}, { defaultValue: 'Acme Workspace' })}
      />
    </Link>
  )

  const mobileBrand = (
    <Link to="/dashboard" className={cm.cn(cm.flex({ align: 'center', gap: 2 }))}>
      <BrandWordmark as="span" size="sm" />
    </Link>
  )

  return (
    <ResponsiveAppShell sidebarWidth="lg">
      {/*
        Mobile top bar (<768px): the drawer menu trigger (rendered by the
        shell) + brand + user menu. Desktop returns null — the sidebar and
        the content-region chrome carry the shell there.
      */}
      <ResponsiveAppShell.TopBar mobileOnly brand={mobileBrand} actions={<UserMenu />} />

      {/*
        Desktop sidebar (>=768px): brand row, quick action and the primary
        nav; the shared Sidebar's footer slot carries the settings/billing
        links below its own bordered divider.
      */}
      <ResponsiveAppShell.Sidebar footer={footerNav}>
        {desktopBrand}
        <div className={cm.cn(cm.sp('px', 4), cm.sp('mb', 4))}>{newMeetingButton}</div>
        <div className={cm.cn(cm.flex1, cm.sp('px', 3), cm.sp('pb', 4))}>{nav}</div>
      </ResponsiveAppShell.Sidebar>

      {/*
        Mobile drawer (<768px): the shell's full dialog panel over the same
        nav, with the quick action on top and the footer links below.
      */}
      <ResponsiveAppShell.Drawer
        // The shared panel ships no height token (its content would size it);
        // `h-full` restores the documented full-height left-panel geometry.
        className={cm.h('full')}
        footer={footerNav}
      >
        <div className={cm.cn(cm.sp('p', 4), cm.sp('pb', 0))}>{newMeetingButton}</div>
        <div className={cm.cn(cm.sp('px', 3), cm.sp('pb', 4))}>{nav}</div>
      </ResponsiveAppShell.Drawer>

      <ResponsiveAppShell.Content>
        {/*
          Desktop chrome — page title + search + theme + user menu, the old
          sticky content top bar. md+-only: the shell's mobile TopBar replaces
          it below the breakpoint (non-duplicating surface swap).
        */}
        <header
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('px', 8),
            cm.position('sticky'),
            cm.offset('top', 0),
            cm.zIndex(30),
            cm.display('hidden'),
            cm.h(14),
            cm.flexShrink(0),
            cm.bgColor('surface', 80),
            cm.backdropBlur('xl'),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 40),
            cm.when({ from: 'md' }).display('flex'),
          )}
        >
          <div className={cm.flex({ align: 'center', gap: 4 })}>
            <h2
              className={cm.cn(
                cm.textSize('base'),
                cm.fontWeight('semibold'),
                cm.textColor('on-surface'),
              )}
            >
              {pageTitle}
            </h2>
          </div>
          <div className={cm.flex({ align: 'center', gap: 4 })}>
            <div className={cm.cn(cm.flex({ align: 'center' }), cm.position('relative'))}>
              <span
                className={cm.cn(
                  cm.textSize('lg'),
                  cm.iconGlyphFont,
                  cm.position('absolute'),
                  cm.offset('left', 3),
                  cm.textColor('on-surface-variant', 60),
                )}
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label={t(
                  'common.search',
                  {},
                  { defaultValue: 'Search meetings, recordings…' },
                )}
                placeholder={t(
                  'common.search',
                  {},
                  { defaultValue: 'Search meetings, recordings…' },
                )}
                className={cm.cn(
                  cm.sp('pl', 10),
                  cm.sp('pr', 4),
                  cm.textSize('sm'),
                  cm.w(72),
                  cm.sp('py', 1.5),
                  cm.bgColor('surface-container-low'),
                  cm.borderStyle('none'),
                  cm.cornerRadius('lg'),
                  cm.textColor('on-surface'),
                  cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 60),
                  cm.when({ on: 'focus' }).ring(2),
                  cm.when({ on: 'focus' }).ringColor('primary', 30),
                  cm.when({ on: 'focus' }).outline('none'),
                  cm.transition('all'),
                )}
              />
            </div>
            {/* Theme + account chrome — styled so they don't render as bare
                browser controls on the glass header. */}
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.borderWidth(undefined, 'left'),
                cm.borderColor('outline-variant', undefined, 40),
                cm.sp('pl', 3),
              )}
            >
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
              <div
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.transition('colors'),
                )}
              >
                <UserMenu />
              </div>
            </div>
          </div>
        </header>
        <div className={cm.cn(cm.w('full'), cm.sp('p', 4), cm.when({ from: 'md' }).sp('p', 8))}>
          <div className={cm.cn(cm.mxAuto, cm.maxW('2xl'), cm.w('full'), cm.maxW({ px: 1400 }))}>
            <Outlet />
          </div>
        </div>
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}
