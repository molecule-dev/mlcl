import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import { useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { ResponsiveAppShell, useIsDesktop } from '@molecule/app-ui-react'

import { NimbusBrandLink, NimbusNavGroups, NimbusStorageCard } from './NimbusSideNav.js'
import { ThemeToggle } from './ThemeToggle.js'
import { UserMenu } from './UserMenu.js'

/**
 * Authenticated shell for cloud-file-manager — the SHARED `ResponsiveAppShell`
 * from `@molecule/app-ui-react`, composed to Nimbus's chrome: the branded
 * sidebar (NimbusNavBody + storage card) beside a top bar carrying
 * breadcrumbs, search, and a view toggle, per DESIGN.md `### App Constraints`.
 *
 * The shell owns the breakpoint split (768px, one chrome mounted per
 * breakpoint): the desktop Sidebar and the mobile Drawer (full APG dialog —
 * focus trap, Escape/backdrop close, scroll lock, auto-close on navigation)
 * receive the SAME nav element, and the mobile-only 44px menu trigger is
 * rendered by the shell's TopBar itself. The former hand-rolled fixed rail +
 * portal drawer (NimbusMobileNav/useIsDesktop) are deleted with the
 * migration.
 *
 * Wrap any auth'd page in `<NimbusFilesLayout breadcrumbs={...}>` to inherit
 * the chrome. Storage figures and the plan label are fetched from
 * `/api/stats` + `/api/billing/status` unless the page passes overrides.
 */
export interface BreadcrumbItem {
  to?: string
  label: string
}

export interface NimbusFilesLayoutProps {
  breadcrumbs?: BreadcrumbItem[]
  /** Optional element rendered to the right of the breadcrumbs (e.g. view toggle, primary action). */
  topbarRight?: ReactNode
  /** When false, hides the global search input in the topbar. */
  showSearch?: boolean
  usedBytes?: number
  totalBytes?: number
  planLabel?: string
  children: ReactNode
}

const DEFAULT_TOTAL = 200 * 1024 ** 3

/** Plan storage allowances by billing category — mirrors the Storage page. */
const PLAN_TOTALS: Record<string, number> = {
  free: 15 * 1024 ** 3,
  pro: 200 * 1024 ** 3,
  team: 2 * 1024 ** 4,
}

function formatPlanTotal(bytes: number): string {
  if (bytes >= 1024 ** 4) return `${(bytes / 1024 ** 4).toFixed(0)} TB`
  return `${Math.round(bytes / 1024 ** 3)} GB`
}

export function NimbusFilesLayout({
  breadcrumbs = [],
  topbarRight,
  showSearch = true,
  usedBytes,
  totalBytes,
  planLabel,
  children,
}: NimbusFilesLayoutProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()

  const [fetchedUsed, setFetchedUsed] = useState<number | null>(null)
  const [plan, setPlan] = useState<{ name?: string; category?: string } | null>(null)

  // When the page doesn't supply real figures, fetch them so the sidebar
  // meter reflects the signed-in user instead of placeholder numbers.
  const wantsUsage = usedBytes === undefined
  const wantsPlan = planLabel === undefined
  useEffect(() => {
    if (!wantsUsage && !wantsPlan) return
    let cancelled = false
    Promise.all([
      wantsUsage
        ? http.get<{ usedBytes?: number }>('/api/stats').catch(() => null)
        : Promise.resolve(null),
      wantsPlan
        ? http.get<{ name?: string; category?: string }>('/api/billing/status').catch(() => null)
        : Promise.resolve(null),
    ]).then(([statsRes, statusRes]) => {
      if (cancelled) return
      if (statsRes?.data) setFetchedUsed(statsRes.data.usedBytes ?? 0)
      if (statusRes?.data) setPlan(statusRes.data)
    })
    return () => {
      cancelled = true
    }
  }, [http, wantsUsage, wantsPlan])

  const resolvedTotal =
    totalBytes ?? (plan?.category ? (PLAN_TOTALS[plan.category] ?? DEFAULT_TOTAL) : DEFAULT_TOTAL)
  const resolvedUsed = usedBytes ?? fetchedUsed ?? 0
  const resolvedPlanLabel =
    planLabel ??
    (plan?.name
      ? `${plan.name} · ${formatPlanTotal(resolvedTotal)}`
      : t('nimbusFilesLayout.defaultPlanLabel', {}, { defaultValue: 'Pro · 200 GB' }))

  const storage = {
    usedBytes: resolvedUsed,
    totalBytes: resolvedTotal,
    planLabel: resolvedPlanLabel,
  }
  const navLabel = t('nimbusSideNav.primaryNavLabel', {}, { defaultValue: 'Primary navigation' })

  // Breadcrumbs — the top bar's leading slot on BOTH breakpoints (the shell
  // renders its menu trigger before it below 768px).
  const breadcrumbsNav = (
    <nav
      aria-label={t('nimbusFilesLayout.breadcrumbsLabel', {}, { defaultValue: 'Breadcrumbs' })}
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'xs' }),
        cm.textSize('sm'),
        cm.minW(0),
        cm.overflow('auto', 'x'),
      )}
    >
      {breadcrumbs.length === 0 ? (
        <span className={cm.textColor('on-surface-variant')}>
          {t('nimbusFilesLayout.defaultCrumb', {}, { defaultValue: 'Nimbus' })}
        </span>
      ) : (
        breadcrumbs.map((c, i) => {
          const last = i === breadcrumbs.length - 1
          // The app-name crumb is redundant behind the brand — drop it below
          // `sm` so short top bars (trash, upload) keep the meaningful crumb
          // visible instead of truncating it.
          const brandCrumb = i === 0 && breadcrumbs.length > 1
          return (
            <span
              key={`${c.label}-${i}`}
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'xs' }),
                cm.flexShrink(0),
                brandCrumb && cm.cn(cm.display('hidden'), cm.when({ from: 'sm' }).display('flex')),
              )}
            >
              {c.to && !last ? (
                <Link
                  to={c.to}
                  className={cm.cn(
                    cm.fontWeight('medium'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).textColor('primary'),
                    cm.transition('colors'),
                  )}
                >
                  {c.label}
                </Link>
              ) : (
                <span
                  className={cm.cn(
                    cm.fontWeight(last ? 'bold' : 'medium'),
                    last ? cm.textColor('on-surface') : cm.textColor('on-surface-variant'),
                  )}
                >
                  {c.label}
                </span>
              )}
              {!last && <span className={cm.textColor('on-surface-variant')}>›</span>}
            </span>
          )
        })
      )}
    </nav>
  )

  // The shell's TopBar is mobile-only: a non-mobileOnly TopBar becomes a
  // squeezed flex-row COLUMN on desktop (the shared shell's documented
  // composition is mobileOnly + desktop chrome elsewhere). On desktop the
  // breadcrumbs + actions render as the content column's header strip —
  // only one copy mounts per breakpoint.
  const topActions = (
    <div className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexShrink(0))}>
      {showSearch && (
        <Link
          to="/search"
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.textSize('sm'),
            cm.cornerRadius('lg'),
            cm.bgColor('surface-container-low'),
            cm.textColor('on-surface-variant'),
            cm.when({ on: 'hover' }).bgColor('surface-container'),
            cm.transition('colors'),
            cm.w(72),
            cm.display('hidden'),
            cm.when({ from: 'lg' }).display('flex'),
          )}
        >
          <span className={cm.cn(cm.iconGlyphFont, cm.textSize('lg'))}>search</span>
          <span>
            {t('nimbusFilesLayout.searchPlaceholder', {}, { defaultValue: 'Search Nimbus…' })}
          </span>
        </Link>
      )}
      {topbarRight}
      <ThemeToggle />
      <UserMenu />
    </div>
  )
  const isDesktop = useIsDesktop()

  return (
    <ResponsiveAppShell
      sidebarWidth={260}
      className={cm.cn(cm.bgColor('background'), cm.textColor('on-surface'), cm.antialiased)}
    >
      <ResponsiveAppShell.TopBar
        mobileOnly
        brand={breadcrumbsNav}
        className={cm.cn(
          cm.bgColor('surface', 80),
          cm.backdropBlur('xl'),
          cm.borderColor('outline-variant', undefined, 20),
        )}
        actions={topActions}
      />

      {/*
        Desktop sidebar (>=768px): brand + Library/Workspace groups + the
        storage card in the shell's footer row.
      */}
      <ResponsiveAppShell.Sidebar
        navLabel={navLabel}
        dataMolId="nimbus-side-nav"
        className={cm.cn(
          cm.bgColor('surface-container-low'),
          cm.borderColor('outline-variant', undefined, 20),
          cm.borderWidth(undefined, 'right'),
        )}
        footer={<NimbusStorageCard {...storage} />}
      >
        <NimbusBrandLink />
        <NimbusNavGroups />
      </ResponsiveAppShell.Sidebar>

      {/*
        Mobile drawer (<768px): the shell's APG dialog over the SAME nav
        groups; brand in the header, storage card in the footer.
      */}
      <ResponsiveAppShell.Drawer
        navLabel={navLabel}
        header={<NimbusBrandLink />}
        footer={<NimbusStorageCard {...storage} />}
        className={cm.cn(
          cm.h('full'),
          cm.bgColor('surface-container-low'),
          cm.borderColor('outline-variant', undefined, 20),
          cm.borderWidth(undefined, 'right'),
        )}
      >
        <NimbusNavGroups />
      </ResponsiveAppShell.Drawer>

      <ResponsiveAppShell.Content>
        {isDesktop && (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
              cm.h(14),
              cm.flexShrink(0),
              cm.alignItems('center'),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 20),
              cm.bgColor('surface', 80),
              cm.backdropBlur('xl'),
              cm.position('sticky'),
              cm.offset('top', 0),
              cm.zIndex(20),
              cm.sp('px', 4),
              cm.when({ from: 'md' }).sp('px', 8),
            )}
          >
            {breadcrumbsNav}
            {topActions}
          </div>
        )}
        <div className={cm.cn(cm.sp('p', 4), cm.when({ from: 'md' }).sp('p', 8))}>{children}</div>
      </ResponsiveAppShell.Content>
    </ResponsiveAppShell>
  )
}
