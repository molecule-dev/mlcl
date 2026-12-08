import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell, useIsDesktop } from '@molecule/app-ui-react'

import { APP_NAME } from '../branding.js'
import { ArcanumBrandMark } from './ArcanumBrandMark.js'
import { UserMenu } from './UserMenu.js'

/**
 * Shell for every authenticated Arcanum page (Vaults, VaultDetail,
 * SecretDetail, AuditLog, Rotations, Integrations, Team, ApiTokens,
 * Notifications, Profile, Settings) — the SHARED `ResponsiveAppShell` from
 * `@molecule/app-ui-react`, composed to Arcanum's idiom: a full-width search
 * top bar (with `/` focus shortcut), the mono-uppercase sidebar nav in a
 * bordered rail, environment-switcher slot, and the `▮ ENCRYPTED` status
 * footer.
 *
 * The shell owns the breakpoint split (768px, one chrome mounted per
 * breakpoint): the desktop Sidebar and the mobile Drawer (full APG dialog —
 * focus trap, Escape/backdrop close, scroll lock, auto-close on navigation)
 * receive the SAME nav element, and the mobile-only menu trigger is rendered
 * by the shell's TopBar itself. The former hand-rolled hamburger + portal
 * drawer pair is deleted with the migration.
 */

interface NavLink {
  to: string
  label: string
  icon: string
  match: (path: string) => boolean
}

interface SecretsManagerLayoutProps {
  /** Optional action button rendered in the top-bar (e.g. "New vault"). */
  topAction?: ReactNode
  /** Optional environment switcher slot (DEV / STAGING / PROD pill row). */
  environmentSwitcher?: ReactNode
  /** Optional contextual sidebar slot (vault tree, recent secrets, etc.). */
  sidebarExtra?: ReactNode
  children: ReactNode
}

export function SecretsManagerLayout({
  topAction,
  environmentSwitcher,
  sidebarExtra,
  children,
}: SecretsManagerLayoutProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { user } = useAuth<{ email?: string }>()
  const { pathname } = useLocation()
  const listRoute = useListRoute({ filters: { q: {} } })
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState(listRoute.filters.q ?? '')
  const searchRef = useRef<HTMLInputElement>(null)

  // Keep the search input in sync when the URL changes (e.g. user clicks
  // a different page or hits back). Without this, the box shows stale
  // text while the page is filtering by something else.
  useEffect(() => {
    setSearchQuery(listRoute.filters.q ?? '')
  }, [listRoute.filters.q])

  // "/" focuses the search box from anywhere — matches the visible kbd
  // hint to the right of the input. Skip when typing in another field.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return
      if (target?.isContentEditable) return
      e.preventDefault()
      searchRef.current?.focus()
      searchRef.current?.select()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function applySearch(value: string) {
    const trimmed = value.trim()
    const url = trimmed ? `/vaults?q=${encodeURIComponent(trimmed)}` : '/vaults'
    navigate(url)
  }

  const links: NavLink[] = [
    {
      to: '/vaults',
      label: t('secretsManagerLayout.vaults', {}, { defaultValue: 'Vaults' }),
      icon: 'lock',
      match: (p) => p.startsWith('/vaults') || p.startsWith('/secrets'),
    },
    {
      to: '/rotations',
      label: t('secretsManagerLayout.rotations', {}, { defaultValue: 'Rotations' }),
      icon: 'autorenew',
      match: (p) => p.startsWith('/rotations'),
    },
    {
      to: '/audit',
      label: t('secretsManagerLayout.audit', {}, { defaultValue: 'Audit' }),
      icon: 'history',
      match: (p) => p.startsWith('/audit'),
    },
    {
      to: '/integrations',
      label: t('nav.integrations', {}, { defaultValue: 'Integrations' }),
      icon: 'cable',
      match: (p) => p.startsWith('/integrations'),
    },
    {
      to: '/team',
      label: t('nav.team', {}, { defaultValue: 'Team' }),
      icon: 'group',
      match: (p) => p.startsWith('/team'),
    },
    {
      to: '/tokens',
      label: t('secretsManagerLayout.tokens', {}, { defaultValue: 'API tokens' }),
      icon: 'key',
      match: (p) => p.startsWith('/tokens'),
    },
    {
      to: '/notifications',
      label: t('nav.inbox', {}, { defaultValue: 'Inbox' }),
      icon: 'inbox',
      match: (p) => p.startsWith('/notifications'),
    },
    {
      to: '/settings',
      label: t('nav.settings', {}, { defaultValue: 'Settings' }),
      icon: 'settings',
      match: (p) => p.startsWith('/settings'),
    },
  ]

  const userEmail = user?.email ?? 'admin@arcanum.dev'
  const navLabel = t('secretsManagerLayout.navLabel', {}, { defaultValue: 'Primary navigation' })

  // One nav element for BOTH mounts — the shell instantiates only the
  // breakpoint's copy, so the nav links are never in the DOM twice.
  const nav = (
    <div
      className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }), cm.sp('px', 2), cm.sp('py', 3))}
    >
      {links.map((link) => {
        const active = link.match(pathname)
        return (
          <Link
            key={link.to}
            to={link.to}
            data-mol-id={`nav-${link.to.slice(1)}`}
            aria-current={active ? 'page' : undefined}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.minH({ px: 44 }),
              cm.sp('mx', 2),
              cm.cornerRadius('md'),
              cm.borderWidth(2, 'left'),
              cm.sp('px', 3),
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
                    'text-muted',
                    cm.when({ on: 'hover' }).bgColor('surface'),
                    'hover:text-text',
                  ),
            )}
          >
            <span
              aria-hidden="true"
              className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'), cm.flexShrink(0))}
            >
              {link.icon}
            </span>
            {link.label}
          </Link>
        )
      })}
    </div>
  )

  // Profile row — the sidebar/drawer footer (was a bare Link in both).
  const profileFooter = (
    <Link
      to="/profile"
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'sm' }),
        cm.w('full'),
        cm.transition('colors'),
        cm.when({ on: 'hover' }).bgColor('surface'),
      )}
    >
      <span
        aria-hidden="true"
        className={cm.cn(
          cm.display('inline-flex'),
          cm.h(8),
          cm.w(8),
          cm.flexShrink(0),
          cm.alignItems('center'),
          cm.justifyContent('center'),
          cm.cornerRadius('full'),
          cm.borderWidth(),
          cm.borderColor('border'),
          cm.bgColor('surface'),
          cm.fontFamily('mono'),
          cm.textSize('sm'),
          cm.fontWeight('bold'),
          cm.textColor('primary'),
        )}
      >
        {userEmail.charAt(0).toUpperCase()}
      </span>
      <div className={cm.cn(cm.flex({ direction: 'col' }), cm.minW(0))}>
        <span
          className={cm.cn(
            cm.textTruncate,
            cm.fontFamily('body'),
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            'text-text',
          )}
        >
          {userEmail}
        </span>
        <span className={cm.cn(cm.fontFamily('mono'), cm.textSize({ px: 10 }), 'text-muted')}>
          {t(
            'secretsManagerLayout.adminRole',
            { appName: APP_NAME },
            { defaultValue: 'Admin · {{appName}} workspace' },
          )}
        </span>
      </div>
    </Link>
  )

  // Search box — the top bar's leading slot on BOTH breakpoints (the shell
  // renders its menu trigger before it below 768px).
  const searchBox = (
    <div className={cm.cn(cm.position('relative'), cm.minW(0), cm.flexFactor(1), cm.maxW('xl'))}>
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
        ref={searchRef}
        type="text"
        data-mol-id="layout-search"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            applySearch(searchQuery)
          } else if (e.key === 'Escape') {
            setSearchQuery('')
            applySearch('')
            ;(e.target as HTMLInputElement).blur()
          }
        }}
        placeholder={t(
          'secretsManagerLayout.searchPlaceholder',
          {},
          { defaultValue: 'Search secrets by key, path, or tag…' },
        )}
        aria-label={t('secretsManagerLayout.search', {}, { defaultValue: 'Search secrets' })}
        className={cm.cn(
          cm.h(9),
          cm.w('full'),
          cm.cornerRadius('md'),
          cm.borderWidth(),
          cm.borderColor('border'),
          cm.bgColor('background'),
          cm.sp('pl', 9),
          cm.sp('pr', 10),
          cm.sp('py', 1),
          cm.fontFamily('mono'),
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
      <kbd
        aria-hidden="true"
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', 2),
          cm.offset('top', '1/2'),
          cm.translateY('-1/2'),
          cm.cornerRadius('default'),
          cm.borderWidth(),
          cm.borderColor('border'),
          cm.bgColor('surface-secondary'),
          cm.sp('px', 1.5),
          cm.sp('py', 0.5),
          cm.fontFamily('mono'),
          cm.textSize({ px: 10 }),
          'text-muted',
        )}
      >
        /
      </kbd>
    </div>
  )

  // Desktop top strip — the shell's TopBar is mobile-only (a non-mobileOnly
  // TopBar becomes a squeezed flex-row COLUMN on desktop; the shared shell's
  // documented composition is mobileOnly + sidebar/desktop chrome). The same
  // search + action cluster therefore renders as the content column's header
  // strip on desktop. Only one copy mounts per breakpoint.
  const topActions = (
    <div className={cm.cn(cm.flex({ align: 'center', gap: 2 }), cm.flexShrink(0))}>
      {environmentSwitcher}
      {topAction ?? (
        <Link
          to="/vaults"
          className={cm.cn(
            cm.display('inline-flex'),
            cm.h(8),
            cm.alignItems('center'),
            cm.gap(1),
            cm.cornerRadius('default'),
            cm.bgColor('primary'),
            cm.sp('px', 3),
            cm.fontFamily('headline'),
            cm.textSize({ px: 12 }),
            cm.fontWeight('bold'),
            cm.textColor('on-primary'),
            cm.transition('colors'),
            cm.when({ on: 'hover' }).bgColor('primary', 90),
          )}
        >
          <span aria-hidden="true" className={cm.cn(cm.iconGlyphFont, cm.textSize('sm'))}>
            add
          </span>
          <span className={cm.cn(cm.display('hidden'), cm.when({ from: 'sm' }).display('inline'))}>
            {t('secretsManagerLayout.newVault', {}, { defaultValue: 'New vault' })}
          </span>
          <span className={cm.hiddenFrom('sm')} aria-hidden="true">
            {t('secretsManagerLayout.newVaultShort', {}, { defaultValue: 'New' })}
          </span>
        </Link>
      )}
      <UserMenu />
    </div>
  )
  const isDesktop = useIsDesktop()

  return (
    <div
      data-mol-id="secrets-manager-layout"
      className={cm.cn(
        cm.display('flex'),
        cm.minH('screen'),
        cm.flexDirection('col'),
        cm.fontFamily('body'),
        cm.antialiased,
        cm.bgColor('background'),
        'text-text',
      )}
    >
      <ResponsiveAppShell sidebarWidth={260} className={cm.flexFactor(1)}>
        <ResponsiveAppShell.TopBar
          mobileOnly
          brand={searchBox}
          className={cm.cn(cm.bgColor('surface'), cm.borderColor('border'))}
          actions={topActions}
        />

        {/*
          Desktop sidebar (>=768px): brand + mono nav + contextual extra +
          the profile row in the shell's bordered footer.
        */}
        <ResponsiveAppShell.Sidebar
          navLabel={navLabel}
          dataMolId="layout-sidebar"
          className={cm.cn(
            cm.bgColor('background'),
            cm.borderColor('border'),
            cm.borderWidth(undefined, 'right'),
          )}
          footer={profileFooter}
        >
          <div
            className={cm.cn(
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('border', undefined, 50),
              cm.sp('px', 4),
              cm.sp('py', 3),
            )}
          >
            <Link
              to="/vaults"
              className={cm.cn(cm.display('inline-flex'), cm.alignItems('baseline'))}
            >
              <ArcanumBrandMark size="md" />
            </Link>
          </div>
          {nav}
          {sidebarExtra ? (
            <div
              className={cm.cn(
                cm.minH(0),
                cm.overflow('auto', 'y'),
                cm.sp('px', 4),
                cm.sp('py', 2),
              )}
            >
              {sidebarExtra}
            </div>
          ) : null}
        </ResponsiveAppShell.Sidebar>

        {/*
          Mobile drawer (<768px): the shell's APG dialog over the SAME nav
          element; brand in the header, profile row in the footer.
        */}
        <ResponsiveAppShell.Drawer
          navLabel={navLabel}
          header={
            <Link
              to="/vaults"
              className={cm.cn(cm.display('inline-flex'), cm.alignItems('baseline'))}
            >
              <ArcanumBrandMark size="md" />
            </Link>
          }
          footer={profileFooter}
          className={cm.cn(
            cm.h('full'),
            cm.bgColor('background'),
            cm.borderColor('border'),
            cm.borderWidth(undefined, 'right'),
          )}
        >
          {nav}
        </ResponsiveAppShell.Drawer>

        <ResponsiveAppShell.Content className={cm.bgColor('background')}>
          {isDesktop && (
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 3 }),
                cm.sp('px', 4),
                cm.h(12),
                cm.flexShrink(0),
                cm.alignItems('center'),
                cm.justifyContent('between'),
                cm.borderWidth(undefined, 'bottom'),
                cm.borderColor('border'),
                cm.bgColor('surface'),
              )}
            >
              {searchBox}
              {topActions}
            </div>
          )}
          {children}
        </ResponsiveAppShell.Content>
      </ResponsiveAppShell>

      <footer
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('bottom', 0),
          cm.zIndex(30),
          cm.display('flex'),
          cm.h(7),
          cm.w('full'),
          cm.alignItems('center'),
          cm.justifyContent('between'),
          cm.gap(3),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('border'),
          cm.bgColor('background'),
          cm.sp('px', 3),
          cm.fontFamily('mono'),
          cm.textSize({ px: 10 }),
          cm.lineHeight('tight'),
          'text-muted',
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }) +
              ' ' +
              cm.cn(cm.minW(0), cm.flexFactor(1), cm.overflow('hidden')),
          )}
        >
          <span
            aria-hidden="true"
            className={cm.cn(
              cm.display('inline-block'),
              cm.h(1.5),
              cm.w(1.5),
              cm.flexShrink(0),
              cm.cornerRadius('full'),
              cm.bgColor('primary'),
            )}
            style={{ boxShadow: '0 0 6px rgba(0, 217, 146, 0.6)' }}
          />
          <span className={cm.cn(cm.flexShrink(0), cm.textColor('primary'))}>
            {t('secretsManagerLayout.encrypted', {}, { defaultValue: 'AES-256 · ENCRYPTED' })}
          </span>
          <span
            aria-hidden="true"
            className={cm.cn(cm.display('hidden'), cm.when({ from: 'sm' }).display('inline'))}
          >
            ·
          </span>
          <span className={cm.cn(cm.textTruncate)}>
            {t('secretsManagerLayout.user', {}, { defaultValue: 'User' })}: {userEmail}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }) +
              ' ' +
              cm.cn(
                cm.display('hidden'),
                cm.flexShrink(0),
                cm.when({ from: 'lg' }).display('flex'),
              ),
          )}
        >
          <kbd
            className={cm.cn(
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('border', undefined, 70),
              cm.sp('px', 1.5),
              cm.sp('py', 0.5),
              cm.textSize({ px: 9 }),
              'text-muted',
            )}
          >
            ⌘K
          </kbd>
          <span>{t('secretsManagerLayout.commands', {}, { defaultValue: 'commands' })}</span>
          <span aria-hidden="true">·</span>
          <kbd
            className={cm.cn(
              cm.cornerRadius('default'),
              cm.borderWidth(),
              cm.borderColor('border', undefined, 70),
              cm.sp('px', 1.5),
              cm.sp('py', 0.5),
              cm.textSize({ px: 9 }),
              'text-muted',
            )}
          >
            /
          </kbd>
          <span>{t('secretsManagerLayout.search', {}, { defaultValue: 'search' })}</span>
        </div>
      </footer>
    </div>
  )
}
