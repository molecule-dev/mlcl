import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { SidebarUserCard, usePanelClose } from '@molecule/app-ui-react'

import { CommandHint } from './CommandHint.js'
import { QuarryBrandMark } from './QuarryBrandMark.js'
import { SettingsPanel } from './SettingsPanel.js'
import { StatusDot } from './StatusDot.js'

/**
 * Top nav + sidebar + main + status-bar shell shared by every
 * authenticated Quarry page (`Connections`, `QueryEditor`, `TableBrowser`,
 * `SchemaExplorer`, `QueryHistory`, `Monitoring`, `Settings`,
 * `NewConnection`, `EditConnection`, `SavedQueryDetail`).
 *
 * Translated from the verbatim design baseline (top-nav: search +
 * action / sidebar: Quarry brand + nav links + pinned connections + user
 * card / status-bar: ⌘K hints) into a single reusable layout so each
 * page owns only its workspace content. The sidebar user card opens the
 * account drawer (`SettingsPanel`) via the shared `SidebarUserCard`.
 *
 * MOBILE (< 768px): the 280px sidebar would crush a phone's content
 * column, so the desktop chrome is conditionally NOT rendered and a
 * template-local mobile shell takes over — a sticky top bar (hamburger +
 * brand + action) and a slide-in nav drawer (fleet pattern: rendered via
 * matchMedia, not CSS-hidden, so nav `data-mol-id`s are never duplicated
 * in the DOM and every tap target stays ≥ 44px).
 */

const DESKTOP_QUERY = '(min-width: 768px)'

/** Reactive matchMedia check so breakpoint crossings re-render the shell. */
function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window === 'undefined' || window.matchMedia(DESKTOP_QUERY).matches,
  )
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY)
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return isDesktop
}

interface NavLink {
  to: string
  label: string
  icon: string
  match: (path: string) => boolean
}

interface DatabaseAdminLayoutProps {
  /** Action button rendered to the right of the global search bar. */
  topAction?: ReactNode
  /** Placeholder for the global command/search input in the top nav. */
  searchPlaceholder?: string
  /** Optional contextual sidebar slot (Schema-tree, History list, etc.). */
  sidebarExtra?: ReactNode
  children: ReactNode
}

function UserMenuPanel() {
  return <SettingsPanel onClose={usePanelClose()} />
}

/** Focus-visible ring shared by the mobile chrome's interactive elements. */
const FOCUS_RING = () =>
  [
    getClassMap().when({ on: 'focus-visible' }).outline(),
    getClassMap().when({ on: 'focus-visible' }).outline(2),
    getClassMap().when({ on: 'focus-visible' }).outlineOffset(2),
    getClassMap().when({ on: 'focus-visible' }).outlineColor('primary'),
  ].join(' ')

export function DatabaseAdminLayout({
  topAction,
  searchPlaceholder,
  sidebarExtra,
  children,
}: DatabaseAdminLayoutProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<{ email?: string }>()
  const { pathname } = useLocation()
  const isDesktop = useIsDesktop()
  const placeholder =
    searchPlaceholder ??
    t(
      'databaseAdminLayout.searchPlaceholder',
      {},
      { defaultValue: '⌘K Search commands, queries, tables…' },
    )

  const links: NavLink[] = [
    {
      to: '/connections',
      label: t('nav.connections', {}, { defaultValue: 'Connections' }),
      icon: 'link',
      match: (p) => p.startsWith('/connections'),
    },
    {
      to: '/history',
      label: t('databaseAdminLayout.queries', {}, { defaultValue: 'Queries' }),
      icon: 'terminal',
      match: (p) => p.startsWith('/query') || p.startsWith('/history'),
    },
    {
      to: '/monitoring',
      label: t('databaseAdminLayout.monitoring', {}, { defaultValue: 'Monitoring' }),
      icon: 'monitoring',
      match: (p) => p.startsWith('/monitoring'),
    },
    {
      to: '/settings',
      label: t('nav.settings', {}, { defaultValue: 'Settings' }),
      icon: 'settings',
      match: (p) => p.startsWith('/settings'),
    },
  ]

  const userEmail = user?.email ?? '—'
  const onNewConnectionPage = pathname === '/connections/new'

  if (!isDesktop) {
    return (
      <MobileShell
        links={links}
        userEmail={userEmail}
        topAction={topAction}
        showNewConnection={!topAction && !onNewConnectionPage}
      >
        {children}
      </MobileShell>
    )
  }

  return (
    <div
      data-mol-id="database-admin-layout"
      className={cm.cn(
        cm.h('screen'),
        cm.overflow('hidden'),
        cm.antialiased,
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.fontFamily('body'),
        cm.bgColor('background'),
        'text-text',
      )}
    >
      {/* Top nav */}
      <nav
        className={cm.cn(
          cm.zIndex(20),
          cm.display('flex'),
          cm.h(10),
          cm.w('full'),
          cm.flexShrink(0),
          cm.alignItems('center'),
          cm.justifyContent('between'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('border'),
          'bg-surface2',
          cm.sp('px', 4),
        )}
      >
        <div
          className={cm.cn(
            cm.sp('mx', 'auto'),
            cm.display('flex'),
            cm.maxW('xl'),
            cm.flexFactor(1),
            cm.alignItems('center'),
          )}
        >
          <div className={cm.cn(cm.position('relative'), cm.w('full'))}>
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('left', 3),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textSize('sm'),
                'text-muted',
              )}
            >
              search
            </span>
            <input
              type="text"
              placeholder={placeholder}
              aria-label={t(
                'databaseAdminLayout.commandPalette',
                {},
                { defaultValue: 'Command palette' },
              )}
              className={cm.cn(
                cm.h(7),
                cm.w('full'),
                cm.cornerRadius('md'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.bgColor('surface'),
                cm.sp('pl', 9),
                cm.sp('pr', 3),
                cm.sp('py', 1),
                cm.fontFamily('body'),
                cm.textSize('sm'),
                'text-text',
                cm.when({ part: 'placeholder' }).fontFamily('mono'),
                cm.when({ part: 'placeholder' }).textSize('xs'),
                'placeholder:text-muted/60',
                cm.transition('colors'),
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(1),
                cm.when({ on: 'focus' }).ringColor('primary'),
              )}
            />
          </div>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.fontFamily('mono'),
            cm.textSize('xs'),
            'text-muted',
          )}
        >
          {topAction ??
            (onNewConnectionPage ? null : (
              <Link
                to="/connections/new"
                data-mol-id="layout-new-connection"
                className={cm.cn(
                  cm.display('inline-flex'),
                  cm.h(7),
                  cm.alignItems('center'),
                  cm.gap(1),
                  cm.cornerRadius('default'),
                  cm.bgColor('primary'),
                  cm.sp('px', 3),
                  cm.sp('py', 1),
                  cm.fontFamily('headline'),
                  cm.fontWeight('bold'),
                  cm.textColor('on-primary'),
                  cm.transition('colors'),
                  cm.when({ on: 'hover' }).bgColor('primary', 90),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))}
                >
                  add
                </span>
                {t('databaseAdminLayout.newConnection', {}, { defaultValue: 'New connection' })}
              </Link>
            ))}
        </div>
      </nav>

      <div className={cm.cn(cm.display('flex'), cm.flexFactor(1), cm.overflow('hidden'))}>
        {/* Sidebar */}
        <aside
          className={cm.cn(
            cm.display('flex'),
            cm.h('full'),
            cm.w({ px: 280 }),
            cm.flexShrink(0),
            cm.flexDirection('col'),
            cm.borderWidth(undefined, 'right'),
            cm.borderColor('border'),
            cm.bgColor('background'),
          )}
        >
          <div
            className={cm.cn(
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('border', undefined, 50),
              cm.sp('p', 4),
            )}
          >
            <Link
              to="/connections"
              className={cm.cn(cm.display('inline-flex'), cm.alignItems('baseline'))}
            >
              <QuarryBrandMark size="md" />
            </Link>
          </div>

          <div
            className={cm.cn(
              cm.display('flex'),
              cm.flexDirection('col'),
              cm.sp('py', 4),
              cm.gap(1),
            )}
          >
            {links.map((link) => {
              const active = link.match(pathname)
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={cm.cn(
                    cm.display('flex'),
                    cm.alignItems('center'),
                    cm.gap(3),
                    cm.borderWidth(2, 'left'),
                    cm.sp('px', 4),
                    cm.sp('py', 2),
                    cm.fontFamily('mono'),
                    cm.textSize('xs'),
                    cm.textTransform('uppercase'),
                    cm.letterSpacing('widest'),
                    cm.transition('colors'),
                    active
                      ? cm.cn(
                          cm.borderColor('primary'),
                          cm.bgColor('primary', 10),
                          cm.fontWeight('bold'),
                          cm.textColor('primary'),
                        )
                      : cm.cn(
                          cm.borderColor('transparent'),
                          'text-muted hover:bg-surface2 hover:text-text',
                        ),
                  )}
                  data-mol-id={`nav-${link.to.slice(1)}`}
                  aria-current={active ? 'page' : undefined}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                  >
                    {link.icon}
                  </span>
                  {link.label}
                </Link>
              )
            })}
          </div>

          {sidebarExtra ? (
            <div
              className={cm.cn(
                cm.flexFactor(1),
                cm.overflow('auto', 'y'),
                cm.sp('px', 4),
                cm.sp('py', 2),
                'custom-scrollbar',
              )}
            >
              {sidebarExtra}
            </div>
          ) : (
            <div className={cm.cn(cm.flexFactor(1))} />
          )}

          <div
            className={cm.cn(
              cm.sp('mt', 'auto'),
              cm.borderWidth(undefined, 'top'),
              cm.borderColor('border'),
              cm.sp('p', 2),
            )}
          >
            <SidebarUserCard
              secondaryLine={t('databaseAdminLayout.adminRole', {}, { defaultValue: 'Admin role' })}
            >
              <UserMenuPanel />
            </SidebarUserCard>
          </div>
        </aside>

        {/* Main */}
        <main
          className={cm.cn(
            cm.display('flex'),
            cm.h('full'),
            cm.flexFactor(1),
            cm.flexDirection('col'),
            cm.overflow('hidden'),
            cm.bgColor('background'),
          )}
        >
          {children}
        </main>
      </div>

      {/* Status bar */}
      <footer
        className={cm.cn(
          cm.display('flex'),
          cm.h(6),
          cm.w('full'),
          cm.flexShrink(0),
          cm.alignItems('center'),
          cm.justifyContent('between'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('border'),
          cm.bgColor('background'),
          cm.sp('px', 3),
          cm.fontFamily('mono'),
          cm.textSize({ px: 10 }),
          cm.lineHeight('tight'),
          'text-accent',
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), 'text-muted', cm.minW(0))}>
          <span className={cm.cn(cm.textTruncate)}>
            {t('databaseAdminLayout.user', {}, { defaultValue: 'User' })}: {userEmail}
          </span>
          <span className={cm.cn(cm.flexShrink(0))}>
            v1.0.4 | {t('databaseAdminLayout.ready', {}, { defaultValue: 'Ready' })} | UTF-8
          </span>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            'text-muted',
            cm.flexShrink(0),
            cm.sp('pl', 3),
          )}
        >
          <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
            <StatusDot tone="connected" size={5} />
            <span>{t('settings.online', {}, { defaultValue: 'Online' })}</span>
          </span>
          <span aria-hidden="true">·</span>
          <CommandHint size="xs">⌘N</CommandHint>
          <span>{t('databaseAdminLayout.new', {}, { defaultValue: 'new' })}</span>
          <span aria-hidden="true">·</span>
          <CommandHint size="xs">⌘K</CommandHint>
          <span>{t('databaseAdminLayout.commands', {}, { defaultValue: 'commands' })}</span>
        </div>
      </footer>
    </div>
  )
}

interface MobileShellProps {
  links: NavLink[]
  userEmail: string
  topAction?: ReactNode
  showNewConnection: boolean
  children: ReactNode
}

/**
 * Mobile chrome for the layout: sticky top bar (hamburger + brand +
 * action) + slide-in nav drawer. Rendered only below 768px.
 */
function MobileShell({
  links,
  userEmail,
  topAction,
  showNewConnection,
  children,
}: MobileShellProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { logout } = useAuth<{ email?: string }>()
  const [drawerOpen, setDrawerOpen] = useState(false)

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

  const onSignOut = useCallback(async () => {
    setDrawerOpen(false)
    try {
      await logout()
    } catch (_error) {
      /* ignore — logout failure is non-blocking; navigate to /login regardless */
    }
    navigate('/login')
  }, [logout, navigate])

  return (
    <div
      data-mol-id="database-admin-layout"
      className={cm.cn(
        cm.display('flex'),
        cm.minH('screen'),
        cm.flexDirection('col'),
        cm.antialiased,
        cm.fontFamily('body'),
        cm.bgColor('background'),
        'text-text',
      )}
    >
      {/* Sticky top bar */}
      <header
        data-mol-id="mobile-topbar"
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(40),
          cm.h(12),
          cm.w('full'),
          cm.flexShrink(0),
          cm.alignItems('center'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('border'),
          'bg-surface2',
          cm.sp('px', 2),
        )}
      >
        <button
          type="button"
          data-mol-id="mobile-nav-toggle"
          aria-label={t('mobileNav.openMenu', {}, { defaultValue: 'Open navigation menu' })}
          aria-expanded={drawerOpen}
          aria-controls="quarry-nav-drawer"
          onClick={() => setDrawerOpen(true)}
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.h(11),
            cm.w(11),
            cm.flexShrink(0),
            cm.cornerRadius('md'),
            'text-muted',
            cm.when({ on: 'hover' }).bgColor('surface'),
            'hover:text-text',
            FOCUS_RING(),
          )}
        >
          <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }))}>
            menu
          </span>
        </button>
        <Link
          to="/connections"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.flexShrink(0),
            cm.alignItems('baseline'),
            cm.sp('px', 1),
          )}
        >
          <QuarryBrandMark size="sm" />
        </Link>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'end', gap: 'xs' }),
            cm.sp('ml', 'auto'),
            cm.minW(0),
            cm.flexFactor(1),
          )}
        >
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.w('full'),
              cm.minW(0),
              cm.maxW({ px: 180 }),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(
                cm.iconGlyphFont,
                cm.position('absolute'),
                cm.offset('left', 2),
                cm.offset('top', '1/2'),
                cm.translateY('-1/2'),
                cm.textSize('sm'),
                'text-muted',
              )}
            >
              search
            </span>
            <input
              type="text"
              placeholder={t('mobileNav.search', {}, { defaultValue: 'Search…' })}
              aria-label={t(
                'databaseAdminLayout.commandPalette',
                {},
                { defaultValue: 'Command palette' },
              )}
              className={cm.cn(
                cm.h(8),
                cm.w('full'),
                cm.cornerRadius('md'),
                cm.borderWidth(),
                cm.borderColor('border'),
                cm.bgColor('surface'),
                cm.sp('pl', 8),
                cm.sp('pr', 2),
                cm.fontFamily('body'),
                cm.textSize('xs'),
                'text-text',
                'placeholder:text-muted/60',
                cm.when({ on: 'focus' }).borderColor('primary'),
                cm.when({ on: 'focus' }).outline('none'),
                cm.when({ on: 'focus' }).ring(1),
                cm.when({ on: 'focus' }).ringColor('primary'),
              )}
            />
          </div>
          {/* Page-supplied actions are desktop-sized; keep them on one line
              so they cannot wrap out of the h-12 bar. */}
          <span className={cm.cn(cm.flexShrink(0), cm.whiteSpace('nowrap'))}>
            {topAction ??
              (showNewConnection ? (
                <Link
                  to="/connections/new"
                  data-mol-id="layout-new-connection"
                  aria-label={t(
                    'databaseAdminLayout.newConnection',
                    {},
                    { defaultValue: 'New connection' },
                  )}
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.h(9),
                    cm.w(9),
                    cm.cornerRadius('default'),
                    cm.bgColor('primary'),
                    cm.fontFamily('headline'),
                    cm.fontWeight('bold'),
                    cm.textColor('on-primary'),
                    cm.transition('colors'),
                    cm.when({ on: 'hover' }).bgColor('primary', 90),
                    FOCUS_RING(),
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                  >
                    add
                  </span>
                </Link>
              ) : null)}
          </span>
        </div>
      </header>

      {/* Main */}
      <main
        className={cm.cn(
          cm.display('flex'),
          cm.minH(0),
          cm.w('full'),
          cm.flexFactor(1),
          cm.flexDirection('col'),
          cm.bgColor('background'),
        )}
      >
        {children}
      </main>

      {/* Status bar — the ⌘ hints and the user email are desktop chrome;
          on a phone they clipped the bar, so only the essentials remain. */}
      <footer
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
          cm.h(7),
          cm.w('full'),
          cm.flexShrink(0),
          cm.alignItems('center'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('border'),
          cm.bgColor('background'),
          cm.sp('px', 3),
          cm.fontFamily('mono'),
          cm.textSize({ px: 10 }),
          cm.lineHeight('tight'),
          'text-accent',
        )}
      >
        <span className={cm.cn(cm.flexShrink(0), 'text-muted')}>
          v1.0.4 | {t('databaseAdminLayout.ready', {}, { defaultValue: 'Ready' })}
        </span>
        <span
          className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.flexShrink(0), 'text-muted')}
        >
          <StatusDot tone="connected" size={5} />
          <span>{t('settings.online', {}, { defaultValue: 'Online' })}</span>
        </span>
      </footer>

      {/* Nav drawer */}
      {drawerOpen ? (
        <div className={cm.cn(cm.position('fixed'), cm.inset(0), cm.zIndex(50))}>
          {/* Backdrop: click to dismiss (not tab-reachable — Escape and the
              × button are the keyboard paths). */}
          <button
            type="button"
            tabIndex={-1}
            aria-label={t('mobileNav.closeMenu', {}, { defaultValue: 'Close navigation menu' })}
            onClick={() => setDrawerOpen(false)}
            className={cm.cn(
              cm.position('absolute'),
              cm.inset(0),
              cm.h('full'),
              cm.w('full'),
              cm.cursor('default'),
              cm.bgColor('black', 50),
            )}
          />
          <div
            id="quarry-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={t('mobileNav.mainNavigation', {}, { defaultValue: 'Main navigation' })}
            data-mol-id="mobile-nav-drawer"
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              cm.position('absolute'),
              cm.inset(0, 'y'),
              cm.offset('left', 0),
              cm.w(72),
              cm.maxW({ vw: 85 }),
              cm.overflow('auto', 'y'),
              cm.borderWidth(undefined, 'right'),
              cm.borderColor('border'),
              cm.bgColor('background'),
              cm.shadow('xl'),
            )}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'between' }),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('border', undefined, 50),
                cm.sp('p', 3),
              )}
            >
              <QuarryBrandMark size="md" />
              <button
                type="button"
                aria-label={t('mobileNav.closeMenu', {}, { defaultValue: 'Close navigation menu' })}
                onClick={() => setDrawerOpen(false)}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  cm.h(11),
                  cm.w(11),
                  cm.cornerRadius('md'),
                  'text-muted hover:bg-surface2 hover:text-text',
                  FOCUS_RING(),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }))}
                >
                  close
                </span>
              </button>
            </div>
            <nav
              aria-label={t('mobileNav.mainNavigation', {}, { defaultValue: 'Main navigation' })}
              className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.sp('p', 2))}
            >
              {links.map((link) => {
                const active = link.match(pathname)
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    data-mol-id={`mobile-nav-${link.to.slice(1)}`}
                    aria-current={active ? 'page' : undefined}
                    className={cm.cn(
                      cm.flex({ align: 'center', gap: 'sm' }),
                      cm.minH({ px: 44 }),
                      cm.alignItems('center'),
                      cm.cornerRadius('md'),
                      cm.borderWidth(2, 'left'),
                      cm.sp('px', 3),
                      cm.fontFamily('mono'),
                      cm.textSize('xs'),
                      cm.textTransform('uppercase'),
                      cm.letterSpacing('widest'),
                      active
                        ? cm.cn(
                            cm.borderColor('primary'),
                            cm.bgColor('primary', 10),
                            cm.fontWeight('bold'),
                            cm.textColor('primary'),
                          )
                        : cm.cn(
                            cm.borderColor('transparent'),
                            'text-muted hover:bg-surface2 hover:text-text',
                          ),
                      FOCUS_RING(),
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                    >
                      {link.icon}
                    </span>
                    {link.label}
                  </Link>
                )
              })}
            </nav>
            <div
              className={cm.cn(
                cm.sp('mt', 'auto'),
                cm.borderWidth(undefined, 'top'),
                cm.borderColor('border'),
                cm.sp('p', 3),
                cm.flex({ direction: 'col', gap: 'sm' }),
              )}
            >
              <span
                className={cm.cn(
                  cm.textTruncate,
                  cm.fontFamily('mono'),
                  cm.textSize('xs'),
                  'text-muted',
                )}
                title={userEmail}
              >
                {userEmail}
              </span>
              <button
                type="button"
                data-mol-id="mobile-nav-signout"
                onClick={() => void onSignOut()}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.minH({ px: 44 }),
                  cm.w('full'),
                  cm.alignItems('center'),
                  cm.cornerRadius('md'),
                  cm.sp('px', 3),
                  cm.textAlign('left'),
                  cm.textSize('sm'),
                  'text-muted hover:bg-surface2',
                  cm.when({ on: 'hover' }).textColor('error'),
                  FOCUS_RING(),
                )}
              >
                <span
                  aria-hidden="true"
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 20 }))}
                >
                  logout
                </span>
                {t('settings.logOut', {}, { defaultValue: 'Sign out' })}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
