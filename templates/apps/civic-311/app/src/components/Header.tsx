import { Link, useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { BrandWordmark } from './BrandWordmark.js'
import { ThemeToggle } from './ThemeToggle.js'

/**
 * Public-portal header (Stitch design: sticky white bar with the pin-on-grid
 * brand mark, a report-ID search field, section nav, and the Report-an-Issue
 * CTA). Shared by every signed-out page; the signed-in shell uses SideNavBar.
 */
export function Header() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const location = useLocation()

  const navItems = [
    { to: '/explore', label: t('nav.liveStatus', {}, { defaultValue: 'Live Status' }) },
    { to: '/my-reports', label: t('nav.trackReport', {}, { defaultValue: 'Track Report' }) },
    { to: '/watch-areas', label: t('nav.watchAreas', {}, { defaultValue: 'Watch Areas' }) },
    { to: '/pricing', label: t('nav.services', {}, { defaultValue: 'Services' }) },
  ]

  return (
    <header
      data-mol-id="public-header"
      className={cm.cn(
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.zIndex(50),
        cm.bgColor('surface-container-lowest'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('surface-variant'),
        cm.shadow('sm'),
      )}
    >
      <div
        className={cm.cn(
          cm.w('full'),
          cm.maxW('7xl'),
          cm.sp('mx', 'auto'),
          cm.sp('px', 8),
          cm.display('flex'),
          cm.alignItems('center'),
          cm.justifyContent('between'),
          cm.h(16),
          cm.gap(4),
        )}
      >
        {/* Brand: pin-on-grid mark + two-line wordmark */}
        <Link
          to="/"
          data-mol-id="header-brand"
          className={cm.cn(cm.flex({ align: 'center' }), cm.gap(2), cm.flexShrink(0))}
        >
          <BrandWordmark as="span" />
        </Link>

        {/* Report lookup — routes the reader to the public map */}
        <Link
          to="/explore"
          className={cm.cn(
            cm.display('hidden'),
            cm.when({ from: 'lg' }).display('flex'),
            cm.alignItems('center'),
            cm.position('relative'),
            cm.w(72),
            cm.cornerRadius('lg'),
            cm.borderWidth(),
            cm.borderColor('surface-variant'),
            cm.bgColor('surface-container-low'),
            cm.sp('px', 9),
            cm.sp('py', 1.5),
            cm.textSize('sm'),
            cm.textColor('outline'),
            cm.when({ part: 'placeholder' }).textColor('outline'),
            cm.when({ on: 'hover' }).borderColor('primary-container'),
            cm.transition('colors'),
          )}
          data-mol-id="header-search"
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.textColor('outline'),
              cm.textSize('lg'),
            )}
            aria-hidden
          >
            search
          </span>
          <span className={cm.cn(cm.textSize('sm'), cm.textTruncate)}>
            {t(
              'header.searchPlaceholder',
              {},
              { defaultValue: 'Track report by #ID or address...' },
            )}
          </span>
        </Link>

        {/* Section nav */}
        <nav
          className={cm.cn(
            cm.display('hidden'),
            cm.when({ from: 'md' }).display('flex'),
            cm.alignItems('center'),
            cm.gap(6),
          )}
          aria-label="Primary"
        >
          {navItems.map((item) => {
            const active = location.pathname === item.to
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cm.cn(
                  cm.textSize('sm'),
                  cm.sp('pb', 1),
                  cm.borderWidth(2, 'bottom'),
                  cm.transition('colors'),
                  active
                    ? cm.cn(
                        cm.textColor('primary'),
                        cm.fontWeight('semibold'),
                        cm.borderColor('primary'),
                      )
                    : cm.cn(
                        cm.textColor('secondary'),
                        cm.fontWeight('medium'),
                        cm.borderColor('transparent'),
                        cm.when({ on: 'hover' }).textColor('on-surface'),
                      ),
                )}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>

        {/* Trailing actions */}
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(1), cm.flexShrink(0))}>
          <ThemeToggle />
          <Link
            to="/notifications"
            aria-label={t('header.notifications', {}, { defaultValue: 'Notifications' })}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.sp('p', 2),
              cm.textColor('secondary'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.cornerRadius('lg'),
              cm.transition('colors'),
            )}
          >
            <span
              className={cm.cn('material-symbols-outlined', cm.textSize({ px: 22 }))}
              aria-hidden
            >
              notifications
            </span>
          </Link>
          <Link
            to="/about"
            aria-label={t('header.help', {}, { defaultValue: 'Help & knowledge base' })}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('flex'),
              cm.sp('p', 2),
              cm.textColor('secondary'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.when({ on: 'hover' }).bgColor('surface-container-low'),
              cm.cornerRadius('lg'),
              cm.transition('colors'),
            )}
          >
            <span
              className={cm.cn('material-symbols-outlined', cm.textSize({ px: 22 }))}
              aria-hidden
            >
              help
            </span>
          </Link>
          <Link
            to="/login"
            className={cm.cn(
              cm.display('hidden'),
              cm.when({ from: 'sm' }).display('inline-flex'),
              cm.sp('px', 3),
              cm.sp('py', 1.5),
              cm.textColor('secondary'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.fontWeight('medium'),
              cm.textSize('sm'),
              cm.transition('colors'),
            )}
          >
            {t('header.signIn', {}, { defaultValue: 'Sign In' })}
          </Link>
          <Link
            to="/report"
            data-mol-id="header-cta-report"
            className={cm.cn(
              cm.flex({ align: 'center' }),
              cm.display('inline-flex'),
              cm.alignItems('center'),
              cm.gap(1.5),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.bgColor('primary-container'),
              cm.textColor('on-primary'),
              cm.cornerRadius('lg'),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.when({ on: 'hover' }).bgColor({ var: '--color-primary-hover' }),
              cm.shadow('sm'),
              cm.transition('all'),
            )}
          >
            <span
              className={cm.cn('material-symbols-outlined', cm.textSize({ px: 18 }))}
              aria-hidden
            >
              add_circle
            </span>
            <span>{t('header.reportIssue', {}, { defaultValue: 'Report an Issue' })}</span>
          </Link>
        </div>
      </div>
    </header>
  )
}

export default Header
