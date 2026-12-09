import type { ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import {
  ResponsiveAppShell,
  SidebarUserCard,
  useIsDesktop,
  usePanelClose,
} from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { SettingsPanel } from './SettingsPanel.js'
import { ThemeToggle } from './ThemeToggle.js'

/**
 * Account drawer body for the sidebar user card — the app's shared
 * SettingsPanel, dismissed via the panel-close context.
 */
function UserMenuPanel() {
  return <SettingsPanel onClose={usePanelClose()} />
}

interface WhiteboardLayoutProps {
  children: ReactNode
  /** Optional dense layout — drops the top app bar (used by canvas / present). */
  variant?: 'default' | 'canvas' | 'fullscreen'
  /** Optional eyebrow + page title shown in the top-left of the main canvas. */
  eyebrow?: string
  title?: string
  /** Right-side actions (CTAs) rendered in the top app bar. */
  actions?: ReactNode
}

const NAV_ITEMS: Array<{ to: string; icon: string; key: string; defaultLabel: string }> = [
  { to: '/boards', icon: 'space_dashboard', key: 'boards', defaultLabel: 'Boards' },
  { to: '/templates', icon: 'auto_awesome_mosaic', key: 'templates', defaultLabel: 'Templates' },
  { to: '/shared', icon: 'group', key: 'shared', defaultLabel: 'Shared with me' },
  {
    to: '/notifications',
    icon: 'notifications_active',
    key: 'notifications',
    defaultLabel: 'Inbox',
  },
  { to: '/workspace', icon: 'corporate_fare', key: 'workspace', defaultLabel: 'Workspace' },
  { to: '/profile', icon: 'badge', key: 'profile', defaultLabel: 'Profile' },
  { to: '/billing', icon: 'credit_card', key: 'billing', defaultLabel: 'Billing' },
  { to: '/settings', icon: 'tune', key: 'settings', defaultLabel: 'Settings' },
]

const FOCUS_RING = () =>
  [
    getClassMap().when({ on: 'focus-visible' }).outline(),
    getClassMap().when({ on: 'focus-visible' }).outline(2),
    getClassMap().when({ on: 'focus-visible' }).outlineOffset(2),
    getClassMap().when({ on: 'focus-visible' }).outlineColor('primary'),
  ].join(' ')

/**
 * Signed-in shell — the shared `ResponsiveAppShell` (fleet standard): a
 * mobile-only top bar (menu trigger + brand + New board), a desktop sidebar
 * (≥768px), an APG dialog drawer (<768px) and one content column. The shell
 * owns the breakpoint signal, drawer open state, focus trap, scroll lock and
 * close-on-navigate; the nav element is passed to BOTH `Sidebar` and
 * `Drawer`, so only the mounted breakpoint's copy ever instantiates.
 */
export function WhiteboardLayout({
  children,
  variant = 'default',
  eyebrow,
  title,
  actions,
}: WhiteboardLayoutProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const isMobile = !useIsDesktop()

  const handleLogout = async (): Promise<void> => {
    try {
      await logout()
    } finally {
      navigate('/login')
    }
  }

  if (variant === 'fullscreen') {
    return (
      <div className={cm.cn(cm.minH('screen'), cm.bgColor('on-surface'), cm.textColor('white'))}>
        {children}
      </div>
    )
  }

  // Canvas variant on a phone: the drawing surface is a fullscreen app view
  // with its own chrome (BoardCanvas header) — no shell, no drawer.
  if (isMobile && variant === 'canvas') {
    return (
      <div className={cm.cn(cm.bgColor('surface'), cm.textColor('on-surface'), cm.antialiased)}>
        {children}
      </div>
    )
  }

  const isCanvas = variant === 'canvas'

  const isActive = (to: string): boolean =>
    location.pathname === to || (to !== '/' && location.pathname.startsWith(to))

  // The primary nav — the SAME element goes to `Sidebar` and `Drawer`.
  // Marking the current item is the consumer's job (the shell renders rows
  // pass-through): `aria-current="page"` + the active surface class.
  const nav = (
    <>
      {NAV_ITEMS.map((item) => {
        const active = isActive(item.to)
        return (
          <Link
            key={item.to}
            to={item.to}
            aria-current={active ? 'page' : undefined}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'md' }),
              cm.sp('px', 4),
              cm.sp('py', 3),
              active ? cm.fontWeight('bold') : cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.minH({ px: 44 }),
              active
                ? cm.cn(
                    cm.bgColor('primary-fixed', 40),
                    cm.textColor('primary-dark'),
                    cm.borderWidth(4, 'left'),
                    cm.borderColor('primary'),
                    cm.cornerRadius('lg', 'right'),
                  )
                : cm.cn(
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container', 50),
                    cm.cornerRadius('lg'),
                    cm.transition('colors'),
                  ),
              FOCUS_RING(),
            )}
          >
            <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')} aria-hidden>
              {item.icon}
            </span>
            {t(`whiteboardLayout.nav.${item.key}`, {}, { defaultValue: item.defaultLabel })}
          </Link>
        )
      })}
    </>
  )

  // Brand block for the desktop sidebar (icon + wordmark + tagline).
  const brand = (
    <div className={cm.cn(cm.sp('px', 6), cm.sp('py', 8))}>
      <BrandWordmark as="span" size="lg" withTagline />
    </div>
  )

  // Compact brand for the mobile-only top bar and the drawer header.
  const brandCompact = <BrandWordmark as="span" size="sm" />

  // Below-nav content — user card, theme toggle, New board and Sign out; the
  // same element serves the sidebar footer and the drawer footer.
  const shellFooter = (
    <>
      <SidebarUserCard dataMolId="user-menu" ariaLabelKey="userMenu.open">
        <UserMenuPanel />
      </SidebarUserCard>
      {/* Theme toggle — styled so it doesn't render as a bare floating icon
          next to the user card. */}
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
      <button
        type="button"
        onClick={() => navigate('/boards?new=1')}
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
          cm.w('full'),
          cm.sp('py', 3),
          cm.fontWeight('bold'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-hover'),
          cm.textColor('white'),
          cm.cornerRadius('xl'),
          cm.shadow('md'),
          cm.shadowColor('primary', 30),
          cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
          cm.transition('transform'),
          cm.minH({ px: 44 }),
          FOCUS_RING(),
        )}
      >
        <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>add</span>
        {t('whiteboardLayout.newBoard', {}, { defaultValue: 'New board' })}
      </button>
      <button
        type="button"
        onClick={handleLogout}
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.fontWeight('semibold'),
          cm.textSize('sm'),
          cm.w('full'),
          cm.textColor('on-surface-variant'),
          cm.when({ on: 'hover' }).bgColor('surface-container', 50),
          cm.cornerRadius('lg'),
          cm.transition('colors'),
          cm.minH({ px: 44 }),
          FOCUS_RING(),
        )}
      >
        <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')} aria-hidden>
          logout
        </span>
        {t('settings.logOut', {}, { defaultValue: 'Sign out' })}
      </button>
    </>
  )

  // Page header (eyebrow + title + actions). Desktop sticks to the viewport
  // top; mobile sticks BELOW the shell's h-14 (56px) top bar.
  const pageHeader = isCanvas ? null : (
    <header
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
        isMobile ? cm.sp('px', 4) : cm.sp('px', 8),
        isMobile ? cm.sp('py', 3) : cm.sp('py', 5),
        isMobile
          ? cm.cn(
              cm.position('sticky'),
              cm.offset('top', { px: 56 }),
              cm.zIndex(30),
              cm.bgColor('surface', 90),
            )
          : cm.cn(
              cm.position('sticky'),
              cm.offset('top', 0),
              cm.zIndex(30),
              cm.bgColor('surface', 80),
            ),
        cm.backdropBlur('xl'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('outline-variant', undefined, 30),
        cm.flexWrap('wrap'),
        cm.rowGap(2),
        cm.flexShrink(0),
      )}
    >
      <div className={cm.stack(1)}>
        {eyebrow && (
          <span
            className={cm.cn(
              cm.fontWeight('bold'),
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {eyebrow}
          </span>
        )}
        <h1
          className={cm.cn(
            cm.textSize(isMobile ? 'xl' : '2xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
          )}
        >
          {title ?? APP_NAME}
        </h1>
      </div>
      {actions && (
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.flexWrap('wrap'),
            cm.justifyContent('end'),
            cm.minW(0),
          )}
        >
          {actions}
        </div>
      )}
    </header>
  )

  return (
    <ResponsiveAppShell
      sidebarWidth="md"
      className={cm.cn(
        cm.antialiased,
        isCanvas ? cm.cn(cm.h('screen'), cm.overflow('hidden')) : '',
      )}
    >
      <ResponsiveAppShell.TopBar
        mobileOnly
        brand={brandCompact}
        actions={
          <button
            type="button"
            data-mol-id="mobile-new-board"
            onClick={() => navigate('/boards?new=1')}
            aria-label={t('whiteboardLayout.newBoard', {}, { defaultValue: 'New board' })}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.h(11),
              cm.sp('mr', 1),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('primary-hover'),
              cm.textColor('white'),
              cm.cornerRadius('xl'),
              cm.shadow('md'),
              cm.shadowColor('primary', 30),
              cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
              cm.transition('transform'),
              cm.fontWeight('bold'),
              cm.textSize('sm'),
              FOCUS_RING(),
            )}
          >
            <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))} aria-hidden>
              add
            </span>
            <span
              className={cm.cn(cm.display('hidden'), cm.when({ from: 'sm' }).display('inline'))}
            >
              {t('mobileNav.new', {}, { defaultValue: 'New' })}
            </span>
          </button>
        }
      />
      <ResponsiveAppShell.Sidebar
        className={cm.bgColor('surface-container-low')}
        footer={shellFooter}
      >
        {brand}
        {nav}
      </ResponsiveAppShell.Sidebar>
      <ResponsiveAppShell.Drawer
        className={cm.cn(cm.bgColor('surface-container-lowest'), cm.shadow('xl'))}
        header={brandCompact}
        footer={shellFooter}
      >
        {nav}
      </ResponsiveAppShell.Drawer>
      <ResponsiveAppShell.Content className={cm.cn(cm.flex({ direction: 'col' }), cm.minH(0))}>
        {pageHeader}
        <div
          className={cm.cn(
            cm.flex1,
            isCanvas ? cm.cn(cm.minH(0), cm.overflow('hidden')) : cm.sp('p', 8),
          )}
        >
          {children}
        </div>
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}

export default WhiteboardLayout
