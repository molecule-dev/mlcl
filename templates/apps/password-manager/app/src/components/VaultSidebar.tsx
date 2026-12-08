import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { useListRoute } from '@molecule/app-routing-react-router'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'
import { UserMenu } from './UserMenu.js'

export interface VaultCategory {
  id: string
  labelKey: string
  defaultLabel: string
  count: number
  /** Tailwind text color class for the dot (e.g. 'bg-primary'). */
  dotClass: string
}

export interface VaultFolder {
  id: string
  labelKey: string
  defaultLabel: string
}

interface VaultSidebarFooterProps {
  /** Vault strength score 0-100 shown in the secured-status ring. */
  vaultStrength: number
}

interface VaultSidebarContentProps {
  categories: VaultCategory[]
  folders: VaultFolder[]
}

/**
 * The sidebar's scrollable body — brand mark, vault search, primary nav,
 * categories with colored dots + counts, folders. The shared shell renders
 * it in BOTH breakpoint slots (`ResponsiveAppShell.Sidebar` ≥768px and
 * `.Drawer` below) from the same element, so the two can never drift; the
 * shell closes the drawer on navigation, so links need no close callback.
 */
export function VaultSidebarContent({ categories, folders }: VaultSidebarContentProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const listRoute = useListRoute({ filters: { search: {} } })
  const [query, setQuery] = useState(listRoute.filters.search ?? '')
  const searchInputRef = useRef<HTMLInputElement>(null)
  const path = location.pathname

  // keep input in sync when the URL search param changes (e.g. clearing it on /vault)
  useEffect(() => {
    if (path === '/vault') {
      setQuery(listRoute.filters.search ?? '')
    }
  }, [listRoute.filters.search, path])

  // ⌘K / Ctrl+K focuses the vault search — this backs the shortcut hint
  // rendered inside the search field.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchInputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const isActive = (to: string) => path === to || path.startsWith(`${to}/`)

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault()
    const next = query.trim()
    navigate(next ? `/vault?search=${encodeURIComponent(next)}` : '/vault')
  }

  const navLink = (to: string, icon: string, labelKey: string, defaultLabel: string) => {
    const active = isActive(to)
    return (
      <Link
        key={to}
        to={to}
        aria-current={active ? 'page' : undefined}
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('px', 3),
          cm.sp('py', 2),
          cm.textSize('sm'),
          cm.fontWeight('medium'),
          active
            ? cm.cn(
                cm.bgColor('primary-light'),
                cm.textColor('primary-dark'),
                cm.cornerRadius('lg'),
              )
            : cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                cm.cornerRadius('lg'),
                cm.transition('colors'),
              ),
        )}
      >
        <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')} aria-hidden="true">
          {icon}
        </span>
        {t(labelKey, {}, { defaultValue: defaultLabel })}
      </Link>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.flex({ direction: 'col', gap: 'lg' }),
        cm.flexFactor(1),
        cm.minH(0),
        cm.overflow('auto', 'y'),
      )}
    >
      <Link
        to="/vault"
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.fontWeight('bold'),
          cm.textSize({ px: 22 }),
          cm.letterSpacing('tight'),
          cm.textColor('primary'),
        )}
      >
        <BrandWordmark as="span" size="md" />
      </Link>

      <form
        onSubmit={submitSearch}
        className={cm.cn(cm.position('relative'))}
        role="search"
        data-testid="vault-search-form"
      >
        <span
          className={cm.cn(
            cm.textSize('lg'),
            cm.iconGlyphFont,
            cm.position('absolute'),
            cm.offset('left', 3),
            cm.offset('top', '1/2'),
            cm.translateY('-1/2'),
            cm.textColor('on-surface-variant'),
          )}
          aria-hidden="true"
        >
          search
        </span>
        <input
          ref={searchInputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('vaultSidebar.searchPlaceholder', {}, { defaultValue: 'Search vault...' })}
          aria-label={t('vaultSidebar.searchAria', {}, { defaultValue: 'Search vault' })}
          data-testid="vault-search-input"
          className={cm.cn(
            cm.w('full'),
            cm.sp('py', 2),
            cm.sp('pl', 10),
            cm.sp('pr', 12),
            cm.textSize('sm'),
            cm.bgColor('surface-container-low'),
            cm.borderWidth(),
            cm.borderColor('primary-light', undefined, 40),
            cm.cornerRadius('lg'),
            cm.textColor('on-surface'),
            cm.when({ part: 'placeholder' }).textColor('on-surface-variant'),
            cm.when({ on: 'focus' }).outline('none'),
            cm.when({ on: 'focus' }).ring(2),
            cm.when({ on: 'focus' }).ringColor('primary', 30),
            cm.when({ on: 'focus' }).borderColor('primary'),
            cm.transition('all'),
          )}
        />
        <span
          className={cm.cn(
            cm.position('absolute'),
            cm.offset('right', 2),
            cm.offset('top', '1/2'),
            cm.translateY('-1/2'),
            cm.textSize({ px: 10 }),
            cm.fontFamily('mono'),
            cm.textColor('on-surface-variant'),
            cm.bgColor('surface'),
            cm.sp('px', 1.5),
            cm.sp('py', 0.5),
            cm.cornerRadius('default'),
            cm.borderWidth(),
            cm.borderColor('primary-light', undefined, 40),
          )}
          aria-hidden="true"
        >
          ⌘K
        </span>
      </form>

      <nav className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
        {navLink('/vault', 'inventory_2', 'vaultSidebar.allItems', 'All Items')}
        {navLink('/security', 'health_and_safety', 'vaultSidebar.security', 'Security Report')}
        {navLink('/shared', 'group', 'vaultSidebar.shared', 'Shared Vaults')}
        {navLink('/generator', 'vpn_key', 'vaultSidebar.generator', 'Generator')}
        {navLink('/notifications', 'notifications', 'vaultSidebar.notifications', 'Notifications')}
        {navLink('/trash', 'delete', 'vaultSidebar.trash', 'Trash')}
      </nav>

      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
        <div
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('mb', 1),
            cm.fontWeight('bold'),
            cm.textSize({ px: 11 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('vaultSidebar.categoriesHeading', {}, { defaultValue: 'Categories' })}
        </div>
        {categories.map((cat) => (
          <Link
            key={cat.id}
            to={`/vault?category=${cat.id}`}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.cornerRadius('lg'),
              cm.transition('colors'),
              'group',
            )}
          >
            <span className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }))}>
              <span
                className={cm.cn(cm.w(2), cm.h(2), cm.cornerRadius('full'), cat.dotClass)}
                aria-hidden="true"
              />
              {t(cat.labelKey, {}, { defaultValue: cat.defaultLabel })}
            </span>
            <span className={cm.cn(cm.textSize('xs'), cm.textColor('on-surface-variant', 70))}>
              {cat.count}
            </span>
          </Link>
        ))}
      </div>

      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
        <div
          className={cm.cn(
            cm.sp('px', 3),
            cm.sp('mb', 1),
            cm.fontWeight('bold'),
            cm.textSize({ px: 11 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('vaultSidebar.foldersHeading', {}, { defaultValue: 'Folders' })}
        </div>
        {folders.map((f) => (
          <Link
            key={f.id}
            to={`/vault?folder=${f.id}`}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.textSize('sm'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.cornerRadius('lg'),
              cm.transition('colors'),
            )}
          >
            <span
              className={cm.cn(
                cm.iconGlyphFont,
                cm.textSize({ px: 16 }),
                cm.textColor('on-surface-variant', 70),
              )}
              aria-hidden="true"
            >
              folder
            </span>
            {t(f.labelKey, {}, { defaultValue: f.defaultLabel })}
          </Link>
        ))}
      </div>
    </div>
  )
}

/**
 * The sidebar footer — the emerald "Vault secured" status card: strength
 * ring, label + percentage, and the user menu. Rendered by the shared
 * shell's `Sidebar` footer slot (below the `<nav>` landmark).
 */
export function VaultSidebarFooter({ vaultStrength }: VaultSidebarFooterProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const ringPct = Math.max(0, Math.min(100, vaultStrength))
  const ringDash = `${ringPct}, 100`

  return (
    <div
      className={cm.cn(cm.sp('p', 3), cm.bgColor('surface-container-low'), cm.cornerRadius('lg'))}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}>
        <div className={cm.cn(cm.position('relative'), cm.w(8), cm.h(8))}>
          <svg
            className={cm.cn(cm.w(8), cm.h(8), cm.rotate(-90))}
            viewBox="0 0 36 36"
            aria-hidden="true"
          >
            <path
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              className={cm.textColor('primary-light')}
            />
            <path
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeDasharray={ringDash}
              className={cm.textColor('success')}
            />
          </svg>
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.inset(0),
              cm.display('flex'),
              cm.alignItems('center'),
              cm.justifyContent('center'),
              cm.textColor('success'),
              cm.textSize({ px: 14 }),
            )}
            aria-hidden="true"
          >
            shield
          </span>
        </div>
        <div className={cm.cn(cm.flex({ direction: 'col' }), cm.flex1, cm.minW(0))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textColor('on-surface'),
            )}
          >
            {t('vaultSidebar.secured', {}, { defaultValue: 'Vault secured' })}
          </span>
          <span className={cm.cn(cm.textSize({ px: 10 }), cm.textColor('on-surface-variant'))}>
            {t(
              'vaultSidebar.strength',
              { strength: vaultStrength },
              { defaultValue: 'Overall strength {{strength}}%' },
            )}
          </span>
        </div>
        <UserMenu side="left" />
      </div>
    </div>
  )
}

export default VaultSidebarContent
