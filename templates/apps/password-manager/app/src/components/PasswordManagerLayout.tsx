import { useMemo } from 'react'
import { Link, Outlet } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell } from '@molecule/app-ui-react'

import { useSecurityFindings, useVaultItems } from '../lib/api.js'
import { BrandWordmark } from './BrandWordmark.js'
import { UserMenu } from './UserMenu.js'
import {
  type VaultCategory,
  type VaultFolder,
  VaultSidebarContent,
  VaultSidebarFooter,
} from './VaultSidebar.js'

const CATEGORY_DEFS: {
  id: VaultCategory['id']
  labelKey: string
  defaultLabel: string
  dotClass: string
  matchTypes: string[]
}[] = [
  {
    id: 'login',
    labelKey: 'vaultSidebar.cat.login',
    defaultLabel: 'Logins',
    get dotClass() {
      return getClassMap().bgColor('primary')
    },
    matchTypes: ['login'],
  },
  {
    id: 'card',
    labelKey: 'vaultSidebar.cat.card',
    defaultLabel: 'Credit Cards',
    get dotClass() {
      return getClassMap().bgColor('cyan-500')
    },
    matchTypes: ['card'],
  },
  {
    id: 'identity',
    labelKey: 'vaultSidebar.cat.identity',
    defaultLabel: 'Identities',
    get dotClass() {
      return getClassMap().bgColor('purple-600')
    },
    matchTypes: ['identity'],
  },
  {
    id: 'note',
    labelKey: 'vaultSidebar.cat.note',
    defaultLabel: 'Secure Notes',
    get dotClass() {
      return getClassMap().bgColor('emerald-500')
    },
    matchTypes: ['note'],
  },
  {
    id: 'api',
    labelKey: 'vaultSidebar.cat.api',
    defaultLabel: 'API Keys',
    get dotClass() {
      return getClassMap().bgColor('amber-500')
    },
    matchTypes: ['api_key', 'ssh_key'],
  },
  {
    id: 'wifi',
    labelKey: 'vaultSidebar.cat.wifi',
    defaultLabel: 'Wi-Fi',
    get dotClass() {
      return getClassMap().bgColor('gray-500')
    },
    matchTypes: ['wifi'],
  },
]

const DEFAULT_FOLDERS: VaultFolder[] = [
  { id: 'personal', labelKey: 'vaultSidebar.folder.personal', defaultLabel: 'Personal' },
  { id: 'work', labelKey: 'vaultSidebar.folder.work', defaultLabel: 'Work' },
  { id: 'family', labelKey: 'vaultSidebar.folder.family', defaultLabel: 'Family' },
]

const focusRing = () => {
  const fv = getClassMap().when({ on: 'focus-visible' })
  return getClassMap().cn(
    fv.outline(),
    fv.outline(2),
    fv.outlineOffset(2),
    fv.outlineColor('primary'),
  )
}

/** The diamond brand mark as a /vault link — the mobile TopBar's brand slot. */
function BrandLink() {
  const cm = getClassMap()
  return (
    <Link
      to="/vault"
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'xs' }),
        cm.fontWeight('bold'),
        cm.textColor('primary'),
        cm.minW(0),
        cm.h(11),
        focusRing(),
        cm.cornerRadius('md'),
      )}
    >
      <BrandWordmark as="span" size="sm" />
    </Link>
  )
}

/** Compact "Vault secured" strength pill — the mobile TopBar's status chip. */
function StrengthPill({ vaultStrength }: { vaultStrength: number }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <span
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'xs' }),
        cm.sp('px', 2),
        cm.textSize('xs'),
        cm.fontWeight('semibold'),
        cm.flexShrink(0),
        cm.cornerRadius('full'),
        cm.sp('py', 1),
        cm.bgColor('success-light'),
        cm.textColor('success'),
      )}
      title={t(
        'vaultSidebar.strength',
        { strength: vaultStrength },
        { defaultValue: 'Overall strength {{strength}}%' },
      )}
    >
      <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 14 }))} aria-hidden="true">
        shield
      </span>
      {vaultStrength}%
    </span>
  )
}

/**
 * Authenticated shell — the shared `ResponsiveAppShell`: a mobile-only top
 * bar (brand + strength pill + user menu; it renders the drawer menu trigger
 * itself), the desktop vault sidebar (≥768px), the same nav inventory as a
 * dialog drawer below it, and one content column. The shell owns the drawer
 * open state, the APG dialog contract (focus trap, Escape, backdrop),
 * scroll lock and close-on-navigation; pages keep their own padding inside
 * the `<main>` landmark.
 *
 * Sidebar category counts and the "Vault secured" ring read from the
 * live items + findings APIs so they stay in sync with the user's
 * actual vault content.
 */
export function PasswordManagerLayout() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const items = useVaultItems({ is_trashed: false })
  const findings = useSecurityFindings()

  const categories = useMemo<VaultCategory[]>(() => {
    const counts = new Map<string, number>()
    for (const it of items.data) {
      counts.set(it.type, (counts.get(it.type) ?? 0) + 1)
    }
    return CATEGORY_DEFS.map((def) => ({
      id: def.id,
      labelKey: def.labelKey,
      defaultLabel: def.defaultLabel,
      dotClass: def.dotClass,
      count: def.matchTypes.reduce((sum, t) => sum + (counts.get(t) ?? 0), 0),
    }))
  }, [items.data])

  const vaultStrength = useMemo(() => {
    const total = items.data.length
    if (total === 0) return 100
    const flagged = new Set(
      findings.data.filter((f) => !f.dismissed && f.item_id).map((f) => f.item_id as string),
    ).size
    return Math.max(0, Math.min(100, Math.round(100 - (flagged / total) * 100)))
  }, [items.data, findings.data])

  const navLabel = t('vaultSidebar.aria', {}, { defaultValue: 'Vault navigation' })

  // The SAME nav element feeds both breakpoint slots — the sidebar is
  // unmounted below 768px and the drawer above it, so only the mounted
  // breakpoint's copy ever instantiates (no duplicate landmarks).
  const vaultNav = <VaultSidebarContent categories={categories} folders={DEFAULT_FOLDERS} />

  return (
    <ResponsiveAppShell
      sidebarWidth={260}
      className={cm.cn(
        cm.bgColor('surface-container-low', 40),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <ResponsiveAppShell.TopBar
        mobileOnly
        brand={<BrandLink />}
        actions={
          <>
            <StrengthPill vaultStrength={vaultStrength} />
            <UserMenu />
          </>
        }
        className={cm.cn(
          cm.borderColor('primary-light', undefined, 40),
          cm.bgColor('surface', 95),
          cm.backdropBlur('md'),
        )}
      />
      <ResponsiveAppShell.Sidebar
        navLabel={navLabel}
        className={cm.borderColor('primary-light', undefined, 40)}
        footer={<VaultSidebarFooter vaultStrength={vaultStrength} />}
      >
        {vaultNav}
      </ResponsiveAppShell.Sidebar>
      <ResponsiveAppShell.Drawer
        navLabel={navLabel}
        className={cm.cn(
          cm.borderWidth(undefined, 'right'),
          cm.borderColor('primary-light', undefined, 40),
          cm.shadow('xl'),
        )}
      >
        {vaultNav}
      </ResponsiveAppShell.Drawer>
      <ResponsiveAppShell.Content>
        <Outlet />
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}

export default PasswordManagerLayout
