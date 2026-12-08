import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell, SidebarUserCard, usePanelClose } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { SettingsPanel } from './SettingsPanel.js'

/**
 * The authed shell chrome — the SHARED `ResponsiveAppShell` from
 * `@molecule/app-ui-react`, composed to CivicPulse's shape: the fixed 240px
 * sidebar (brand + the signature Report CTA + nav + the settings user card)
 * on desktop; a sticky top bar (shell-rendered 44px menu trigger + brand +
 * compact Report CTA) plus the APG slide-in drawer on mobile. The two chrome
 * modes are mount-conditioned by the shell (one per breakpoint), so nav
 * `data-mol-id`s are never duplicated. The former hand-rolled
 * matchMedia/drawer state machine is deleted with the migration.
 *
 * Pages render their content as children — each page keeps its own `<main>`
 * landmark inside the shell's content column.
 */

function SideNavUserPanel() {
  return <SettingsPanel onClose={usePanelClose()} />
}

const NAV_ITEMS = [
  {
    to: '/explore',
    icon: 'map',
    molId: 'side-nav-explore',
    labelKey: 'sideNavBar.navExplore',
    defaultLabel: 'Explore',
  },
  {
    to: '/my-reports',
    icon: 'fact_check',
    molId: 'side-nav-my-reports',
    labelKey: 'sideNavBar.navMyReports',
    defaultLabel: 'My reports',
  },
  {
    to: '/watch-areas',
    icon: 'notifications_active',
    molId: 'side-nav-watch-areas',
    labelKey: 'sideNavBar.navWatchAreas',
    defaultLabel: 'Watch areas',
  },
  {
    to: '/notifications',
    icon: 'notifications',
    molId: 'side-nav-notifications',
    labelKey: 'sideNavBar.navNotifications',
    defaultLabel: 'Notifications',
  },
  {
    to: '/settings',
    icon: 'settings',
    molId: 'side-nav-settings',
    labelKey: 'nav.settings',
    defaultLabel: 'Settings',
  },
] as const

function NavLink({
  to,
  icon,
  label,
  molId,
}: {
  to: string
  icon: string
  label: string
  molId: string
}) {
  const cm = getClassMap()
  const location = useLocation()
  const active =
    to === '/'
      ? location.pathname === to
      : location.pathname === to || location.pathname.startsWith(to + '/')
  return (
    <Link
      data-mol-id={molId}
      aria-current={active ? 'page' : undefined}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 3 }),
        cm.sp('px', 4),
        cm.minH({ px: 44 }),
        cm.transition('colors'),
        cm.duration(200),
        active
          ? cm.cn(
              cm.textPrimary,
              cm.fontWeight('bold'),
              cm.borderWidth(2, 'right'),
              cm.borderColor('primary'),
              cm.when({ on: 'hover' }).bgColor('border', 50),
              cm.scale({ ratio: 0.98 }),
            )
          : cm.cn(
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('foreground'),
              cm.when({ on: 'hover' }).bgColor('border', 50),
            ),
      )}
      to={to}
    >
      <span className={cm.cn('material-symbols-outlined')} data-icon={icon}>
        {icon}
      </span>
      <span
        className={cm.cn(
          cm.fontWeight('medium'),
          cm.textSize('sm'),
          cm.fontFamily('Inter'),
          cm.letterSpacing('tight'),
        )}
      >
        {label}
      </span>
    </Link>
  )
}

function useReportCtaClass(): string {
  const cm = getClassMap()
  return cm.cn(
    cm.flex({ align: 'center', justify: 'center', gap: 2 }),
    cm.sp('mb', 6),
    cm.sp('px', 4),
    cm.minH({ px: 44 }),
    cm.cornerRadius('lg'),
    cm.sp('py', 3),
    cm.fontWeight('semibold'),
    cm.textSize('sm'),
    cm.transition('colors'),
    cm.bgColor({ var: '--color-nav-cta' }),
    cm.textColor({ var: '--color-on-nav-cta' }),
    cm.when({ on: 'hover' }).bgColor({ var: '--color-nav-cta-hover' }),
  )
}

function BrandBlock() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <Link to="/explore" className={cm.cn(cm.flex({ direction: 'col', gap: 1 }), cm.minW(0))}>
      <span
        className={cm.cn(
          cm.textSize('2xl'),
          cm.textPrimary,
          cm.fontWeight('black'),
          cm.letterSpacing('tighter'),
        )}
      >
        {t('sideNavBar.brandName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
      </span>
      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('medium'),
          cm.textColor('foreground-secondary'),
          cm.letterSpacing('tight'),
          cm.textTransform('uppercase'),
        )}
      >
        {t('sideNavBar.productTagline', {}, { defaultValue: 'Riverton 311' })}
      </span>
    </Link>
  )
}

export function SideNavBar({ children }: { children: ReactNode }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const reportCtaClass = useReportCtaClass()

  const navAriaLabel = t('sideNavBar.menuLabel', {}, { defaultValue: 'Navigation' })

  // One nav element for BOTH mounts — the shell instantiates only the
  // breakpoint's copy, so the `side-nav-*` ids stay unique in the DOM.
  const nav = (
    <nav className={cm.cn(cm.flex1, cm.stack(2))}>
      {NAV_ITEMS.map((item) => (
        <NavLink
          key={item.molId}
          to={item.to}
          icon={item.icon}
          molId={item.molId}
          label={t(item.labelKey, {}, { defaultValue: item.defaultLabel })}
        />
      ))}
    </nav>
  )

  // The signature action: always one click away (sidebar lead on desktop,
  // compact form in the mobile top bar).
  const sidebarCta = (
    <Link data-mol-id="side-nav-report-cta" to="/report" className={reportCtaClass}>
      <span className="material-symbols-outlined" aria-hidden>
        add_location_alt
      </span>
      {t('sideNavBar.reportIssue', {}, { defaultValue: 'Report an issue' })}
    </Link>
  )
  const userCard = (
    <SidebarUserCard>
      <SideNavUserPanel />
    </SidebarUserCard>
  )

  return (
    <ResponsiveAppShell
      sidebarWidth={240}
      className={cm.cn(cm.bgColor('surface-secondary'), cm.textColor('on-surface'))}
    >
      {/*
        Mobile top bar (<768px): the shell's menu trigger + brand + the
        compact Report CTA. Desktop returns null (mobileOnly): the Sidebar
        carries the chrome.
      */}
      <ResponsiveAppShell.TopBar
        mobileOnly
        brand={<BrandBlock />}
        className={cm.cn(
          cm.bgColor('surface-secondary'),
          cm.borderColor('outline-variant', undefined, 40),
        )}
        actions={
          <Link
            data-mol-id="side-nav-report-cta"
            to="/report"
            className={cm.cn(
              cm.flex({ align: 'center', gap: 1 }),
              cm.sp('px', 3),
              cm.minH({ px: 36 }),
              cm.cornerRadius('lg'),
              cm.sp('py', 2),
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.transition('colors'),
              cm.flexShrink(0),
              cm.bgColor({ var: '--color-nav-cta' }),
              cm.textColor({ var: '--color-on-nav-cta' }),
            )}
          >
            <span className="material-symbols-outlined" aria-hidden>
              add_location_alt
            </span>
            {t('sideNavBar.reportShort', {}, { defaultValue: 'Report' })}
          </Link>
        }
      />

      {/*
        Desktop sidebar (>=768px): brand + the Report CTA + nav + the
        signed-in user card (opens the settings drawer) in the footer row.
      */}
      <ResponsiveAppShell.Sidebar
        navLabel={navAriaLabel}
        dataMolId="side-nav-bar"
        className={cm.bgColor('surface-secondary')}
        footer={userCard}
      >
        <div className={cm.sp('mb', 6)}>
          <BrandBlock />
        </div>
        {sidebarCta}
        {nav}
      </ResponsiveAppShell.Sidebar>

      {/*
        Mobile drawer (<768px): the shell's APG dialog over the SAME nav
        element — brand in the header, user card in the footer.
      */}
      <ResponsiveAppShell.Drawer
        navLabel={navAriaLabel}
        header={<BrandBlock />}
        footer={userCard}
        className={cm.cn(cm.h('full'), cm.bgColor('surface-secondary'))}
      >
        {nav}
      </ResponsiveAppShell.Drawer>

      {/*
        Content column — pages own the `<main>` landmark, so the shell's
        `<main>` (Content) is deliberately not used here.
      */}
      <div className={cm.cn(cm.flex1)} style={{ minWidth: 0 }}>
        {children}
      </div>
    </ResponsiveAppShell>
  )
}
export default SideNavBar
