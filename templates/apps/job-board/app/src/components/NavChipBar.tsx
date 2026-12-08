/**
 * Primary navigation for the signed-in shell.
 *
 * The app shipped with NO persistent navigation — pages only cross-linked to
 * each other, so there was no way to jump between Dashboard / Jobs /
 * Applications / Companies without backing out through breadcrumbs. This is
 * the fleet-standard template-local mobile shell, split by breakpoint:
 *
 * - Below 768px: a fixed bottom tab bar (thumb-reachable, flex-1 items so
 *   every target is ~55px wide, ≥48px tall, safe-area padding so
 *   home-indicator devices don't clip the labels, active route carries
 *   `aria-current="page"`).
 * - 768px and up: a sticky chip rail under the header.
 */
import { Link, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

const NAV_ITEMS = [
  {
    to: '/dashboard',
    icon: 'space_dashboard',
    labelKey: 'nav.dashboard',
    defaultLabel: 'Dashboard',
    molId: 'nav-chip-dashboard',
  },
  {
    to: '/jobs',
    icon: 'work',
    labelKey: 'nav.jobs',
    defaultLabel: 'Jobs',
    molId: 'nav-chip-jobs',
  },
  {
    to: '/applications',
    icon: 'description',
    labelKey: 'nav.applications',
    defaultLabel: 'Pipelines',
    molId: 'nav-chip-applications',
  },
  {
    to: '/companies',
    icon: 'apartment',
    labelKey: 'nav.companies',
    defaultLabel: 'Companies',
    molId: 'nav-chip-companies',
  },
  {
    to: '/post-job',
    icon: 'add_circle',
    labelKey: 'nav.postJob',
    defaultLabel: 'Post job',
    molId: 'nav-chip-post-job',
  },
  {
    to: '/notifications',
    icon: 'notifications',
    labelKey: 'nav.notifications',
    defaultLabel: 'Alerts',
    molId: 'nav-chip-notifications',
  },
] as const

export function NavChipBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { pathname } = useLocation()

  const isActive = (to: string) => pathname === to || pathname.startsWith(`${to}/`)

  return (
    <>
      {/* Mobile: fixed bottom tab bar */}
      <nav
        aria-label={t('nav.primaryNavigation', {}, { defaultValue: 'Primary navigation' })}
        className={cm.cn(
          cm.flex({ align: 'stretch' }),
          cm.sp('px', 1),
          cm.position('fixed'),
          cm.offset('bottom', 0),
          cm.offset('left', 0),
          cm.offset('right', 0),
          cm.zIndex(40),
          cm.hiddenFrom('md'),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 20),
          cm.bgColor('surface', 95),
          cm.backdropBlur(),
          cm.sp('pb', { safeArea: 'bottom' }),
        )}
      >
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.to)
          return (
            <Link
              key={item.to}
              to={item.to}
              data-mol-id={item.molId.replace('nav-chip-', 'nav-tab-')}
              aria-current={active ? 'page' : undefined}
              className={cm.cn(
                cm.flex({ direction: 'col', align: 'center', justify: 'center', gap: 'xs' }),
                cm.flexFactor(1),
                cm.minW(0),
                cm.minH({ px: 48 }),
                cm.cornerRadius('xl'),
                cm.transition('colors'),
                cm.when({ on: 'active' }).scale(95),
                active
                  ? cm.cn(cm.textColor('primary'), cm.fontWeight('semibold'))
                  : cm.cn(cm.textColor('on-surface-variant'), cm.fontWeight('medium')),
              )}
            >
              <span
                aria-hidden="true"
                className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 22 }), cm.lineHeight('none'))}
              >
                {item.icon}
              </span>
              <span
                className={cm.cn(
                  cm.textSize({ px: 10 }),
                  cm.lineHeight('tight'),
                  cm.textTruncate,
                  cm.maxW('full'),
                  cm.sp('px', 0.5),
                )}
              >
                {t(item.labelKey, {}, { defaultValue: item.defaultLabel })}
              </span>
            </Link>
          )
        })}
      </nav>

      {/* Desktop: sticky chip rail under the header */}
      <nav
        aria-label={t('nav.primaryNavigation', {}, { defaultValue: 'Primary navigation' })}
        className={cm.cn(
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.zIndex(30),
          cm.display('hidden'),
          cm.borderWidth(undefined, 'bottom'),
          cm.borderColor('outline-variant', undefined, 20),
          cm.bgColor('surface', 95),
          cm.backdropBlur(),
          cm.when({ from: 'md' }).display('block'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), cm.sp('px', 4))}>
          {NAV_ITEMS.map((item) => {
            const active = isActive(item.to)
            return (
              <Link
                key={item.to}
                to={item.to}
                data-mol-id={item.molId}
                aria-current={active ? 'page' : undefined}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 3),
                  cm.textSize('sm'),
                  cm.sp('my', 2),
                  cm.minH({ px: 40 }),
                  cm.alignItems('center'),
                  cm.whiteSpace('nowrap'),
                  cm.cornerRadius('full'),
                  cm.fontWeight('bold'),
                  cm.transition('colors'),
                  active
                    ? cm.cn(cm.bgColor('primary'), cm.textColor('on-primary'))
                    : cm.cn(
                        cm.textColor('on-surface-variant'),
                        cm.when({ on: 'hover' }).bgColor('surface-container-low'),
                        cm.when({ on: 'hover' }).textColor('on-surface'),
                      ),
                )}
              >
                <span
                  className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                {t(item.labelKey, {}, { defaultValue: item.defaultLabel })}
              </Link>
            )
          })}
        </div>
      </nav>
    </>
  )
}
