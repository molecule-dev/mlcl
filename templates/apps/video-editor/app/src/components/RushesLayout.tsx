/**
 * Rushes dark-workspace shell — left sidebar with mono-uppercase nav rail,
 * per-page app bar with breadcrumb + search + utility icons, full-bleed
 * canvas slot. Used by every authenticated screen.
 *
 * Bespoke per Rushes DESIGN.md (dark-first, full-bleed, 1024px min-width).
 * Built on the shared `ResponsiveAppShell` from @molecule/app-ui-react, which
 * owns the responsive split: the Sidebar mounts ≥768px (brand + nav + plan
 * card), the mobileOnly TopBar renders the menu trigger below it, and the
 * Drawer carries the SAME nav element under the full APG dialog contract
 * (focus trap, Escape/backdrop close, scroll lock, auto-close on
 * navigation). Only the mounted breakpoint instantiates the nav, so the
 * `rushes-*` data-mol-ids stay unique in the DOM across both surfaces. The
 * shell owns the breakpoint split, drawer open state, root direction, and
 * trigger sizing — no app-side shims. The ⌘K search chip stays a desktop-only
 * affordance (`hidden md:flex`, a non-duplicating surface swap); page
 * padding stays in this layout's content column (pages opt out via
 * `fullBleed`).
 */
import { type ReactNode, useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router'

import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

interface AccountUser {
  email?: string | null
  name?: string | null
}
interface BillingStatus {
  name?: string | null
  planKey?: string | null
  isFree?: boolean | null
}

interface RushesLayoutProps {
  title?: string
  breadcrumb?: ReactNode
  toolbar?: ReactNode
  children: ReactNode
  /** Render without the inner padding wrapper (Editor canvas / Templates grid). */
  fullBleed?: boolean
}

interface NavItem {
  to: string
  icon: string
  labelKey: string
  defaultLabel: string
}

const NAV: NavItem[] = [
  {
    to: '/dashboard',
    icon: 'dashboard',
    labelKey: 'rushesLayout.nav.dashboard',
    defaultLabel: 'Dashboard',
  },
  {
    to: '/assets',
    icon: 'video_library',
    labelKey: 'rushesLayout.nav.assets',
    defaultLabel: 'Assets',
  },
  {
    to: '/templates',
    icon: 'auto_awesome',
    labelKey: 'rushesLayout.nav.templates',
    defaultLabel: 'Templates',
  },
  {
    to: '/export',
    icon: 'cloud_download',
    labelKey: 'rushesLayout.nav.export',
    defaultLabel: 'Exports',
  },
  {
    to: '/settings',
    icon: 'settings',
    labelKey: 'rushesLayout.nav.settings',
    defaultLabel: 'Settings',
  },
]

export function RushesLayout({
  title,
  breadcrumb,
  toolbar,
  children,
  fullBleed = false,
}: RushesLayoutProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<AccountUser>()
  const http = useHttpClient()
  const location = useLocation()
  const [billing, setBilling] = useState<BillingStatus | null>(null)

  useEffect(() => {
    if (!user) return
    let cancelled = false
    http
      .get('/api/billing/status')
      .then((res) => {
        if (cancelled) return
        // http.get returns { data, status }; the JSON body is in `data`.
        const body = (res as { data?: unknown } | null)?.data ?? res
        if (body && typeof body === 'object') setBilling(body as BillingStatus)
      })
      .catch(() => {
        /* sidebar is best-effort */
      })
    return () => {
      cancelled = true
    }
  }, [http, user])

  const planLabel = billing?.name
    ? t('rushesLayout.planLabel', { name: billing.name }, { defaultValue: `${billing.name} plan` })
    : t('rushesLayout.planFree', {}, { defaultValue: 'Free plan' })

  // Rushes dark NLE chrome — the shell's `cm.page`/`cm.surface` tokens resolve
  // to the theme bond's `bg-background`/`bg-surface`; these pass the Rushes
  // palette through the same className slots (tailwind-merge keeps the last
  // bg/border of each group).
  const panelClasses = cm.cn(
    cm.bgColor({ var: '--video-panel-bg' }),
    cm.borderColor({ var: '--video-border-subtle' }),
  )
  const navAriaLabel = t('rushesLayout.navDialog', {}, { defaultValue: 'Navigation' })

  /** Brand block for the desktop sidebar (rides inside the sidebar children). */
  const sidebarBrand = (
    <div className={cm.cn(cm.sp('px', 6), cm.sp('mb', 8))}>
      <BrandWordmark size="md" />
      <p
        className={cm.cn(
          cm.sp('mt', 1),
          cm.fontFamily('mono'),
          cm.textSize({ px: 10 }),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor({ var: '--video-text-dim' }),
        )}
      >
        {t('rushesLayout.tagline', {}, { defaultValue: 'Cinematic timeline' })}
      </p>
    </div>
  )

  /** Brand block for the drawer header row (next to the shell's close button). */
  const drawerBrand = (
    <div className={cm.cn(cm.sp('px', 3))}>
      <BrandWordmark size="md" />
      <p
        className={cm.cn(
          cm.sp('mt', 1),
          cm.fontFamily('mono'),
          cm.textSize({ px: 10 }),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor({ var: '--video-text-dim' }),
        )}
      >
        {t('rushesLayout.tagline', {}, { defaultValue: 'Cinematic timeline' })}
      </p>
    </div>
  )

  /**
   * The nav column shared by the desktop sidebar and the mobile drawer —
   * ONE element passed to both, so only the mounted breakpoint instantiates
   * it and the `rushes-*` ids stay unique in the DOM.
   */
  const navColumn = (
    <>
      <NavLink
        to="/projects/new"
        data-mol-id="rushes-new-project"
        className={cm.cn(
          cm.fontWeight('semibold'),
          cm.flex({ align: 'center', justify: 'center', gap: 2 }),
          cm.sp('mx', 4),
          cm.sp('mb', 6),
          cm.sp('px', 3),
          cm.minH({ px: 40 }),
          cm.cornerRadius('lg'),
          cm.textColor('white'),
          cm.gradientDirection('r'),
          cm.gradientFrom({ var: '--video-cta-from' }),
          cm.gradientTo({ var: '--video-cta-to' }),
          cm.when({ on: 'hover' }).opacity(90),
          cm.transition('opacity'),
          cm.textSize('sm'),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>add</span>
        <span>{t('nav.newProject', {}, { defaultValue: 'New project' })}</span>
      </NavLink>

      <div className={cm.cn(cm.flex1, cm.sp('px', 4), cm.stack(1))}>
        {NAV.map((item) => {
          const active =
            location.pathname === item.to || location.pathname.startsWith(`${item.to}/`)
          // NavLink carries aria-current="page" on the active link.
          return (
            <NavLink
              key={item.to}
              to={item.to}
              data-mol-id={`rushes-nav-${item.icon}`}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 3 }),
                cm.sp('px', 3),
                cm.minH({ px: 40 }),
                cm.cornerRadius('md'),
                cm.transition('colors'),
                cm.textSize('sm'),
                active
                  ? cm.cn(
                      cm.bgColor({ var: '--video-cta-from' }, 15),
                      cm.textColor({ var: '--video-link' }),
                      cm.borderWidth(2, 'left'),
                      cm.borderColor({ var: '--video-cta-from' }),
                    )
                  : cm.cn(
                      cm.textColor({ var: '--video-text-muted-alt' }),
                      cm.when({ on: 'hover' }).bgColor({ var: '--video-panel-bg-alt' }),
                      cm.when({ on: 'hover' }).textColor({ var: '--video-text-primary' }),
                    ),
              )}
            >
              <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}>{item.icon}</span>
              <span className={cm.fontWeight('medium')}>
                {t(item.labelKey, {}, { defaultValue: item.defaultLabel })}
              </span>
            </NavLink>
          )
        })}
      </div>
    </>
  )

  /** Account card — the shell footer slot renders it after the nav landmark. */
  const userCard = (
    <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }))}>
      <div
        className={cm.cn(
          cm.w(8),
          cm.h(8),
          cm.flex({ align: 'center', justify: 'center' }),
          cm.cornerRadius('full'),
          cm.gradientDirection('br'),
          cm.gradientFrom({ var: '--video-cta-from' }),
          cm.gradientTo({ var: '--video-cta-to' }),
          cm.textColor('white'),
          cm.fontWeight('bold'),
          cm.textSize('sm'),
        )}
      >
        {user?.email?.[0]?.toUpperCase() ?? 'R'}
      </div>
      <div className={cm.cn(cm.flex({ direction: 'col' }), cm.minW(0))}>
        <span
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.textColor({ var: '--video-text-primary' }),
            cm.textTruncate,
          )}
        >
          {user?.email ?? t('rushesLayout.guest', {}, { defaultValue: 'Editor' })}
        </span>
        <span
          data-mol-id="rushes-plan-label"
          className={cm.cn(
            cm.textSize({ px: 10 }),
            cm.fontFamily('mono'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor({ var: '--video-text-dim' }),
          )}
        >
          {planLabel}
        </span>
      </div>
    </div>
  )

  return (
    <ResponsiveAppShell
      sidebarWidth={260}
      className={cm.cn(
        cm.bgColor({ var: '--video-input-bg' }),
        cm.textColor({ var: '--video-text-primary' }),
        cm.fontFamily('body'),
      )}
    >
      {/* Mobile-only top bar (< md): the shell renders the menu trigger; the
          desktop keeps its brand in the sidebar, so the bar mounts nowhere
          else. */}
      <ResponsiveAppShell.TopBar
        mobileOnly
        brand={<BrandWordmark size="sm" />}
        // The /95 bg stays LAST — tailwind-merge keeps the last bg-* of the
        // group, so the translucent bar must not precede the solid panel bg.
        className={cm.cn(
          panelClasses,
          cm.bgColor({ var: '--video-panel-bg' }, 95),
          cm.backdropBlur('md'),
        )}
      />

      {/* Desktop sidebar (≥768px): brand + nav, plan card in the footer slot. */}
      <ResponsiveAppShell.Sidebar
        navLabel={navAriaLabel}
        className={cm.cn(cm.sp('py', 6), panelClasses)}
        footer={userCard}
      >
        {sidebarBrand}
        {navColumn}
      </ResponsiveAppShell.Sidebar>

      {/* Mobile drawer (< md): the same nav element under the shell's full
          dialog contract; brand in the header row, plan card in the footer. */}
      <ResponsiveAppShell.Drawer
        navLabel={navAriaLabel}
        className={cm.cn(cm.h('full'), cm.sp('py', 6), panelClasses)}
        header={drawerBrand}
        footer={userCard}
      >
        {navColumn}
      </ResponsiveAppShell.Drawer>

      <ResponsiveAppShell.Content className={cm.cn(cm.flex({ direction: 'col' }))}>
        <header
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'between' }),
            cm.sp('px', 4),
            cm.when({ from: 'md' }).sp('px', 6),
            cm.h(14),
            cm.flexShrink(0),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor({ var: '--video-border-subtle' }),
            cm.bgColor({ var: '--video-panel-bg' }, 80),
            cm.backdropBlur('md'),
          )}
        >
          <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }), cm.minW(0))}>
            {title && (
              <h1
                className={cm.cn(
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  cm.letterSpacing('tight'),
                  cm.textColor({ var: '--video-text-primary' }),
                  cm.textTruncate,
                )}
              >
                {title}
              </h1>
            )}
            {breadcrumb && (
              <span
                className={cm.cn(
                  cm.display('hidden'),
                  cm.when({ from: 'sm' }).display('inline'),
                  cm.fontFamily('mono'),
                  cm.textSize({ px: 11 }),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--video-text-dim' }),
                  cm.textTruncate,
                )}
              >
                {breadcrumb}
              </span>
            )}
          </div>
          <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.flexShrink(0))}>
            {toolbar}
            <div className={cm.cn(cm.display('hidden'), cm.when({ from: 'md' }).display('flex'))}>
              <button
                type="button"
                data-mol-id="rushes-search"
                onClick={() => {}}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 2 }),
                  cm.sp('px', 3),
                  cm.sp('py', 1.5),
                  cm.textSize('xs'),
                  cm.fontFamily('mono'),
                  cm.textTransform('uppercase'),
                  cm.letterSpacing('widest'),
                  cm.textColor({ var: '--video-text-dim' }),
                  cm.borderWidth(),
                  cm.borderColor({ var: '--video-border-subtle' }),
                  cm.cornerRadius('full'),
                  cm.when({ on: 'hover' }).textColor({ var: '--video-link' }),
                  cm.when({ on: 'hover' }).borderColor({ var: '--video-cta-from' }, undefined, 40),
                  cm.transition('colors'),
                )}
                aria-label={t('common.search', {}, { defaultValue: 'Search' })}
              >
                <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}>search</span>
                <span>⌘K</span>
              </button>
            </div>
            {/* Theme + account chrome — styled so they don't render as bare
                browser controls on the Rushes dark app bar. */}
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 2 }),
                cm.borderWidth(undefined, 'left'),
                cm.borderColor({ var: '--video-border-subtle' }),
                cm.sp('pl', 3),
              )}
            >
              <div
                className={cm.cn(
                  cm.textColor({ var: '--video-text-muted-alt' }),
                  cm.when({ on: 'hover' }).textColor({ var: '--video-text-primary' }),
                  cm.transition('colors'),
                  cm.cornerRadius('lg'),
                  cm.when({ on: 'hover' }).bgColor({ var: '--video-panel-bg-alt' }),
                )}
              >
                <ThemeToggle />
              </div>
              <div
                className={cm.cn(
                  cm.textColor({ var: '--video-text-muted-alt' }),
                  cm.when({ on: 'hover' }).textColor({ var: '--video-text-primary' }),
                  cm.transition('colors'),
                )}
              >
                <UserMenu />
              </div>
            </div>
          </div>
        </header>

        <div className={cm.cn(cm.flex1, cm.overflow('auto', 'y'), fullBleed ? '' : cm.sp('p', 6))}>
          {children}
        </div>
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}

export default RushesLayout
