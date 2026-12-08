import { Link, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { NimbusBrandMark } from './NimbusBrandMark.js'
import { NimbusStorageMeter } from './NimbusStorageMeter.js'

interface NavItem {
  to: string
  glyph: string
  labelKey: string
  defaultLabel: string
}

const PRIMARY_ITEMS: NavItem[] = [
  { to: '/files', glyph: 'folder_open', labelKey: 'nimbusSideNav.files', defaultLabel: 'My Files' },
  {
    to: '/shared',
    glyph: 'group',
    labelKey: 'nimbusSideNav.shared',
    defaultLabel: 'Shared with Me',
  },
  { to: '/starred', glyph: 'star', labelKey: 'nimbusSideNav.starred', defaultLabel: 'Starred' },
  { to: '/trash', glyph: 'delete', labelKey: 'nimbusSideNav.trash', defaultLabel: 'Trash' },
]

const SECONDARY_ITEMS: NavItem[] = [
  { to: '/recent', glyph: 'history', labelKey: 'nimbusSideNav.recent', defaultLabel: 'Recent' },
  { to: '/search', glyph: 'search', labelKey: 'nimbusSideNav.search', defaultLabel: 'Search' },
  { to: '/storage', glyph: 'cloud', labelKey: 'nimbusSideNav.storage', defaultLabel: 'Storage' },
  { to: '/upload', glyph: 'upload', labelKey: 'nimbusSideNav.upload', defaultLabel: 'Upload' },
  {
    to: '/settings',
    glyph: 'settings',
    labelKey: 'nimbusSideNav.settings',
    defaultLabel: 'Settings',
  },
]

/**
 * Nav content for the Nimbus shell — consumed by the shared
 * `ResponsiveAppShell` (NimbusFilesLayout): the SAME element feeds the
 * ≥768px Sidebar and the <768px Drawer, and only the mounted breakpoint
 * instantiates it, so the `sidenav-*` data-mol-ids stay unique in the DOM.
 * The former hand-rolled fixed aside + portal drawer (NimbusMobileNav) are
 * deleted with the migration.
 */
export interface NimbusNavProps {
  /** Bytes used by the user — drives the storage meter at the bottom. */
  usedBytes: number
  /** Total bytes available on the user's plan. */
  totalBytes: number
  /** Pre-formatted plan label (e.g. `Pro · 200 GB`). */
  planLabel: string
}

/** Storage card — the sidebar/drawer footer (plan meter + upgrade CTA). */
export function NimbusStorageCard({ usedBytes, totalBytes, planLabel }: NimbusNavProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('m', 4),
        cm.sp('p', 4),
        cm.flex({ direction: 'col', gap: 'sm' }),
        cm.cornerRadius('xl'),
        cm.bgColor('surface-container'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 20),
      )}
    >
      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('nav.currentPlan', {}, { defaultValue: 'Current plan' })}
      </span>
      <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textColor('on-surface'))}>
        {planLabel}
      </span>
      <NimbusStorageMeter usedBytes={usedBytes} totalBytes={totalBytes} variant="compact" />
      <Link
        to="/pricing"
        data-mol-id="sidenav-upgrade"
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
          cm.minH({ px: 44 }),
          cm.cornerRadius('lg'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('tertiary-container'),
          cm.textColor('on-primary'),
          cm.when({ on: 'hover' }).opacity(90),
          cm.transition('opacity'),
          cm.sp('px', 3),
          cm.textSize('xs'),
          cm.fontWeight('bold'),
        )}
      >
        {t('nimbusSideNav.upgradeCta', {}, { defaultValue: 'Upgrade plan' })}
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize('base'))}>arrow_forward</span>
      </Link>
    </div>
  )
}

/** Brand wordmark link — Sidebar lead / Drawer header. */
export function NimbusBrandLink() {
  const cm = getClassMap()
  return (
    <Link to="/files" className={cm.cn(cm.sp('p', 6), cm.display('block'))} data-mol-id="nav-brand">
      <NimbusBrandMark size="md" showIcon />
    </Link>
  )
}

/**
 * Library / Workspace groups. Longest-prefix active rule;
 * `sidenav-<section>` data-mol-ids preserved.
 */
export function NimbusNavGroups() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const location = useLocation()
  const path = location.pathname

  const isActive = (to: string) => to === path || (to !== '/' && path.startsWith(`${to}/`))

  const renderItem = ({ to, glyph, labelKey, defaultLabel }: NavItem) => {
    const active = isActive(to)
    return (
      <Link
        key={to}
        to={to}
        data-mol-id={`sidenav-${to.replace('/', '')}`}
        aria-current={active ? 'page' : undefined}
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'sm' }),
          cm.sp('px', 3),
          cm.minH({ px: 44 }),
          cm.cornerRadius('lg'),
          cm.borderWidth(4, 'left'),
          cm.sp('py', 2),
          cm.transition('colors'),
          cm.textSize('sm'),
          cm.fontWeight(active ? 'bold' : 'medium'),
          active
            ? cm.cn(
                cm.bgColor('primary-fixed', 30),
                cm.textColor('primary'),
                cm.borderColor('primary'),
              )
            : cm.cn(
                cm.borderColor('transparent'),
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).bgColor('surface-container'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
              ),
        )}
      >
        <span
          className={cm.cn(cm.iconGlyphFont, cm.textSize('xl'), cm.flexShrink(0))}
          style={active ? { fontVariationSettings: "'FILL' 1" } : undefined}
        >
          {glyph}
        </span>
        <span className={cm.textTruncate}>{t(labelKey, {}, { defaultValue: defaultLabel })}</span>
      </Link>
    )
  }

  return (
    <div className={cm.cn(cm.flex({ direction: 'col', gap: 'sm' }), cm.sp('px', 4), cm.minH(0))}>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.sp('px', 3),
          cm.sp('mb', 1),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('nav.library', {}, { defaultValue: 'Library' })}
      </p>
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
        {PRIMARY_ITEMS.map(renderItem)}
      </div>
      <p
        className={cm.cn(
          cm.textSize('xs'),
          cm.sp('px', 3),
          cm.sp('mt', 6),
          cm.sp('mb', 1),
          cm.fontWeight('black'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('on-surface-variant'),
        )}
      >
        {t('nav.workspace', {}, { defaultValue: 'Workspace' })}
      </p>
      <div className={cm.cn(cm.flex({ direction: 'col', gap: 'xs' }))}>
        {SECONDARY_ITEMS.map(renderItem)}
      </div>
    </div>
  )
}
