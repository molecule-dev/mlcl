import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME, APP_TAGLINE } from '../branding.js'
import { BrandWordmark } from './BrandWordmark.js'
import { UserMenu } from './UserMenu.js'

interface DesignCanvasLayoutProps {
  children: React.ReactNode
  /** Optional dense layout — drops the top app bar (used by canvas page). */
  variant?: 'default' | 'canvas' | 'fullscreen'
  /** Optional eyebrow + page title shown in the top-left of the main canvas. */
  eyebrow?: string
  title?: string
  /** Right-side actions (CTAs) rendered in the top app bar. */
  actions?: React.ReactNode
}

const NAV_ITEMS: Array<{ to: string; icon: string; key: string; defaultLabel: string }> = [
  { to: '/dashboard', icon: 'space_dashboard', key: 'dashboard', defaultLabel: 'Projects' },
  { to: '/templates', icon: 'auto_awesome_mosaic', key: 'templates', defaultLabel: 'Templates' },
  { to: '/library', icon: 'palette', key: 'library', defaultLabel: 'Library' },
  { to: '/team', icon: 'group', key: 'team', defaultLabel: 'Team' },
  {
    to: '/notifications',
    icon: 'notifications_active',
    key: 'notifications',
    defaultLabel: 'Notifications',
  },
  { to: '/search', icon: 'search', key: 'search', defaultLabel: 'Search' },
  { to: '/profile', icon: 'badge', key: 'profile', defaultLabel: 'Profile' },
  { to: '/settings', icon: 'tune', key: 'settings', defaultLabel: 'Settings' },
]

const MOBILE_QUERY = '(max-width: 767px)'

/**
 * Authenticated app shell — sidebar nav + sticky top bar on desktop, and below
 * the md breakpoint (768px) a sticky top bar + horizontally scrollable chip
 * nav (the 260px sidebar would swallow a 390px viewport). Only one shell is
 * mounted at a time so the page content never mounts twice.
 *
 * Translated from whiteboard's WhiteboardLayout.tsx — same 260px sidebar
 * + sticky-blur header pattern, retuned to the Atelier wordmark + Material
 * Symbols `brush` mark.
 */
export function DesignCanvasLayout({
  children,
  variant = 'default',
  eyebrow,
  title,
  actions,
}: DesignCanvasLayoutProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const { logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [belowMobile, setBelowMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(MOBILE_QUERY).matches,
  )

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY)
    const onChange = (e: MediaQueryListEvent) => setBelowMobile(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const handleLogout = async () => {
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

  const isCanvas = variant === 'canvas'

  // Mobile + canvas: the editor carries its own complete chrome (back,
  // toolbar, drawers, user menu) — render it bare so the canvas gets the
  // full viewport.
  if (belowMobile && isCanvas) {
    return (
      <div
        className={cm.cn(
          cm.minH('screen'),
          cm.bgColor('surface'),
          cm.textColor('on-surface'),
          cm.antialiased,
        )}
      >
        {children}
      </div>
    )
  }

  if (belowMobile) {
    const navLabel = t(
      'designCanvasLayout.primaryNavLabel',
      {},
      { defaultValue: 'Primary navigation' },
    )!
    return (
      <div
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.minH('screen'),
          cm.bgColor('surface'),
          cm.textColor('on-surface'),
          cm.antialiased,
        )}
        data-mol-id="design-canvas-mobile-shell"
      >
        <header
          className={cm.cn(
            cm.position('sticky'),
            cm.offset('top', 0),
            cm.zIndex(40),
            cm.bgColor('surface', 90),
            cm.backdropBlur('xl'),
            cm.borderWidth(undefined, 'bottom'),
            cm.borderColor('outline-variant', undefined, 30),
          )}
        >
          <div
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between', gap: 'sm' }),
              cm.sp('px', 4),
              cm.h(14),
            )}
          >
            <Link to="/dashboard" className={cm.minW(0)}>
              <BrandWordmark as="span" size="sm" />
            </Link>
            <div
              className={cm.cn(
                cm.textColor('on-surface-variant'),
                cm.when({ on: 'hover' }).textColor('on-surface'),
                cm.transition('colors'),
              )}
            >
              <UserMenu />
            </div>
          </div>
        </header>
        <main className={cm.cn(cm.flex1, cm.minW(0))}>
          {!isCanvas && (
            <>
              <nav
                aria-label={navLabel}
                data-mol-id="design-canvas-mobile-nav"
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'xs' }),
                  cm.sp('px', 3),
                  cm.sp('pb', 2),
                  cm.overflow('auto', 'x'),
                )}
              >
                <Link
                  to="/dashboard?new=1"
                  data-mol-id="mobile-nav-new-project"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('bold'),
                    cm.roundedFull,
                    cm.whiteSpace('nowrap'),
                    cm.gradientDirection('br'),
                    cm.gradientFrom('primary'),
                    cm.gradientTo('secondary'),
                    cm.textColor('white'),
                    cm.shadow('sm'),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                    aria-hidden="true"
                  >
                    add
                  </span>
                  {t('designCanvasLayout.newProject', {}, { defaultValue: 'New project' })}
                </Link>
                {NAV_ITEMS.map((item) => {
                  const active =
                    location.pathname === item.to ||
                    (item.to !== '/' && location.pathname.startsWith(item.to))
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      data-mol-id={`mobile-nav-${item.key}`}
                      aria-current={active ? 'page' : undefined}
                      className={cm.cn(
                        cm.flex({ align: 'center', gap: 'xs' }),
                        cm.sp('px', 3),
                        cm.sp('py', 2),
                        cm.textSize('sm'),
                        cm.fontWeight('medium'),
                        cm.roundedFull,
                        cm.whiteSpace('nowrap'),
                        active
                          ? cm.cn(
                              cm.bgColor('primary-fixed', 40),
                              cm.textColor('on-primary-container'),
                            )
                          : cm.cn(
                              cm.textColor('on-surface-variant'),
                              cm.when({ on: 'hover' }).bgColor('surface-container', 60),
                            ),
                      )}
                    >
                      <span
                        className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                        aria-hidden="true"
                      >
                        {item.icon}
                      </span>
                      {t(
                        `designCanvasLayout.nav.${item.key}`,
                        {},
                        { defaultValue: item.defaultLabel },
                      )}
                    </Link>
                  )
                })}
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  data-mol-id="mobile-nav-signout"
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'xs' }),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    cm.textSize('sm'),
                    cm.fontWeight('medium'),
                    cm.roundedFull,
                    cm.whiteSpace('nowrap'),
                    cm.textColor('on-surface-variant'),
                    cm.when({ on: 'hover' }).bgColor('surface-container', 60),
                  )}
                >
                  <span
                    className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 16 }))}
                    aria-hidden="true"
                  >
                    logout
                  </span>
                  {t('settings.logOut', {}, { defaultValue: 'Sign out' })}
                </button>
              </nav>
              <div
                className={cm.cn(
                  cm.flex({ direction: 'col', gap: 'sm' }),
                  cm.sp('px', 4),
                  cm.sp('py', 4),
                )}
              >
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
                    cm.textSize('xl'),
                    cm.fontWeight('bold'),
                    cm.letterSpacing('tight'),
                    cm.textColor('on-surface'),
                  )}
                >
                  {title ?? APP_NAME}
                </h1>
                {actions && (
                  <div
                    className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.flexWrap('wrap'))}
                  >
                    {actions}
                  </div>
                )}
              </div>
            </>
          )}
          <div className={cm.cn(cm.flex1, isCanvas ? '' : cm.sp('px', 4))}>{children}</div>
        </main>
      </div>
    )
  }

  return (
    <div
      className={cm.cn(
        cm.flex({}),
        cm.minH('screen'),
        cm.bgColor('surface'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <aside
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.h('screen'),
          cm.w({ px: 260 }),
          cm.position('sticky'),
          cm.offset('top', 0),
          cm.offset('left', 0),
          cm.bgColor('surface-container-low'),
          cm.borderWidth(undefined, 'right'),
          cm.borderColor('outline-variant', undefined, 30),
        )}
      >
        <Link
          to="/dashboard"
          className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('px', 6), cm.sp('py', 8))}
        >
          <span className={cm.cn(cm.flex({ direction: 'col' }), cm.gap(1), cm.minW(0))}>
            <BrandWordmark as="span" size="lg" />
            <span
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textSize({ px: 10 }),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
                cm.textColor('on-surface-variant'),
              )}
            >
              {APP_TAGLINE}
            </span>
          </span>
        </Link>

        <nav className={cm.cn(cm.flex1, cm.sp('px', 3), cm.stack(1))}>
          {NAV_ITEMS.map((item) => {
            const active =
              location.pathname === item.to ||
              (item.to !== '/' && location.pathname.startsWith(item.to))
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cm.cn(
                  cm.flex({ align: 'center', gap: 'sm' }),
                  cm.sp('px', 4),
                  cm.sp('py', 3),
                  cm.fontWeight('semibold'),
                  cm.textSize('sm'),
                  active
                    ? cm.cn(
                        cm.bgColor('primary-fixed', 40),
                        cm.textColor('on-primary-container'),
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
                )}
              >
                <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
                  {item.icon}
                </span>
                {t(`designCanvasLayout.nav.${item.key}`, {}, { defaultValue: item.defaultLabel })}
              </Link>
            )
          })}
        </nav>

        <div
          className={cm.cn(
            cm.sp('p', 4),
            cm.sp('mt', 'auto'),
            cm.borderWidth(undefined, 'top'),
            cm.borderColor('outline-variant', undefined, 30),
          )}
        >
          <button
            type="button"
            onClick={() => navigate('/dashboard?new=1')}
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center', gap: 'sm' }),
              cm.w('full'),
              cm.sp('py', 3),
              cm.fontWeight('bold'),
              cm.sp('mb', 3),
              cm.gradientDirection('br'),
              cm.gradientFrom('primary'),
              cm.gradientTo('secondary'),
              cm.textColor('white'),
              cm.cornerRadius('xl'),
              cm.shadow('md'),
              cm.shadowColor('primary', 30),
              cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
              cm.transition('transform'),
            )}
          >
            <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>add</span>
            {t('designCanvasLayout.newProject', {}, { defaultValue: 'New project' })}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 4),
              cm.sp('py', 2),
              cm.fontWeight('semibold'),
              cm.textSize('sm'),
              cm.w('full'),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).bgColor('surface-container', 50),
              cm.cornerRadius('lg'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>logout</span>
            {t('settings.logOut', {}, { defaultValue: 'Sign out' })}
          </button>
        </div>
      </aside>

      <main className={cm.cn(cm.flex1, cm.flex({ direction: 'col' }), cm.minW(0))}>
        {!isCanvas && (
          <header
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'between', gap: 'md' }),
              cm.sp('px', 8),
              cm.sp('py', 5),
              cm.position('sticky'),
              cm.offset('top', 0),
              cm.zIndex(30),
              cm.bgColor('surface', 80),
              cm.backdropBlur('xl'),
              cm.borderWidth(undefined, 'bottom'),
              cm.borderColor('outline-variant', undefined, 30),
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
                  cm.textSize('2xl'),
                  cm.fontWeight('extrabold'),
                  cm.letterSpacing('tight'),
                  cm.textColor('on-surface'),
                )}
              >
                {title ?? APP_NAME}
              </h1>
            </div>
            <div
              className={cm.cn(
                cm.flex({ align: 'center', gap: 'sm' }),
                cm.flexWrap('wrap'),
                cm.justifyContent('end'),
                cm.minW(0),
              )}
            >
              {actions}
              <div
                className={cm.cn(
                  cm.textColor('on-surface-variant'),
                  cm.when({ on: 'hover' }).textColor('on-surface'),
                  cm.transition('colors'),
                )}
              >
                <UserMenu />
              </div>
            </div>
          </header>
        )}
        <div className={cm.cn(cm.flex1, isCanvas ? '' : cm.sp('p', 8))}>{children}</div>
      </main>
    </div>
  )
}

export default DesignCanvasLayout
