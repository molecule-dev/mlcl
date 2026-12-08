import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'

import { useAuth, useHttpClient, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { formatHms } from '../lib/format.js'
import { TimerProvider, useTimer } from '../lib/TimerContext.js'
import type { ApiProject } from '../lib/types.js'
import { unwrapList } from '../lib/unwrap.js'

interface NavItem {
  to: string
  icon: string
  labelKey: string
  defaultLabel: string
}

const NAV_PRIMARY: ReadonlyArray<NavItem> = [
  { to: '/dashboard', icon: 'dashboard', labelKey: 'nav.dashboard', defaultLabel: 'Dashboard' },
  { to: '/entries', icon: 'list', labelKey: 'nav.entries', defaultLabel: 'Time Entries' },
  {
    to: '/timesheet',
    icon: 'calendar_view_week',
    labelKey: 'nav.timesheet',
    defaultLabel: 'Timesheet',
  },
]

const NAV_WORK: ReadonlyArray<NavItem> = [
  { to: '/projects', icon: 'folder_open', labelKey: 'nav.projects', defaultLabel: 'Projects' },
  { to: '/clients', icon: 'business_center', labelKey: 'nav.clients', defaultLabel: 'Clients' },
]

const NAV_INSIGHTS: ReadonlyArray<NavItem> = [
  { to: '/reports', icon: 'analytics', labelKey: 'nav.reports', defaultLabel: 'Reports' },
  { to: '/invoices', icon: 'receipt_long', labelKey: 'nav.invoices', defaultLabel: 'Invoices' },
]

const NAV_ALL: ReadonlyArray<NavItem> = [...NAV_PRIMARY, ...NAV_WORK, ...NAV_INSIGHTS]

/**
 * true at >= 768px (the desktop sidebar's comfortable width), false below.
 * Media-query driven so exactly ONE shell is mounted at a time — the mobile
 * shell must not duplicate the desktop <Outlet /> (double fetches, duplicate
 * DOM, double text matches for locators).
 */
function useIsDesktop(): boolean {
  const query = '(min-width: 768px)'
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches,
  )
  useEffect(() => {
    const mq = window.matchMedia(query)
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return isDesktop
}

/** Timer controls shared by the desktop TimerBar and the mobile timer header. */
function useTimerControls() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const http = useHttpClient()
  const navigate = useNavigate()
  const { running, elapsedSeconds, start, stop, updateRunning } = useTimer()

  const [projects, setProjects] = useState<ReadonlyArray<ApiProject>>([])
  const [description, setDescription] = useState('')
  const [pending, setPending] = useState(false)

  useEffect(() => {
    let cancelled = false
    http
      .get('/api/projects')
      .then((res) => {
        if (cancelled) return
        setProjects(unwrapList<ApiProject>(res))
      })
      .catch(() => {
        if (!cancelled) setProjects([])
      })
    return () => {
      cancelled = true
    }
  }, [http])

  // Sync local description with server-side running entry whenever it changes.
  useEffect(() => {
    setDescription(running?.description ?? '')
  }, [running?.id, running?.description])

  const project = useMemo(
    () => projects.find((p) => p.id === running?.project_id) ?? null,
    [projects, running?.project_id],
  )

  const onStartStop = async () => {
    if (pending) return
    setPending(true)
    try {
      if (running) {
        await stop()
      } else {
        await start({ description, is_billable: true })
        navigate('/entries')
      }
    } finally {
      setPending(false)
    }
  }

  const onDescriptionBlur = async () => {
    if (!running) return
    if ((running.description ?? '') === description) return
    await updateRunning({ description })
  }

  const onProjectChange = async (projectId: string | null) => {
    if (!running) return
    await updateRunning({ project_id: projectId })
  }

  return {
    cm,
    t,
    projects,
    description,
    setDescription,
    pending,
    onStartStop,
    onDescriptionBlur,
    onProjectChange,
    running,
    elapsedSeconds,
    project,
    isRunning: !!running,
    isBillable: !!running?.is_billable,
  }
}

function TimerBar() {
  const {
    cm,
    t,
    projects,
    description,
    setDescription,
    pending,
    onStartStop,
    onDescriptionBlur,
    onProjectChange,
    running,
    elapsedSeconds,
    project,
    isRunning,
    isBillable,
  } = useTimerControls()

  return (
    <header
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        getClassMap().sp('px', 4),
        getClassMap().when({ from: 'lg' }).sp('px', 8),
        cm.h(16),
        getClassMap().position('sticky'),
        getClassMap().offset('top', 0),
        getClassMap().zIndex(40),
        getClassMap().backdropBlur('xl'),
        getClassMap().borderWidth(undefined, 'bottom'),
        getClassMap().transition('colors'),
        getClassMap().gap(2),
        isRunning
          ? getClassMap().cn(
              getClassMap().bgColor('success-light', 80),
              getClassMap().borderColor('emerald-200', undefined, 50),
            )
          : getClassMap().cn(
              getClassMap().bgColor('surface', 80),
              getClassMap().borderColor('border', undefined, 60),
            ),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
        <button
          onClick={() => void onStartStop()}
          disabled={pending}
          type="button"
          aria-label={
            isRunning
              ? t('timer.stop', {}, { defaultValue: 'Stop timer' })
              : t('timer.start', {}, { defaultValue: 'Start timer' })
          }
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(11),
            cm.h(11),
            cm.roundedFull,
            getClassMap().textColor('inverse-on-surface'),
            getClassMap().shadow(),
            getClassMap().transition('all'),
            getClassMap().when({ on: 'active' }).scale(95),
            isRunning
              ? ''
              : getClassMap().cn(
                  getClassMap().bgColor('inverse-surface'),
                  getClassMap().when({ on: 'hover' }).bgColor('inverse-surface'),
                ),
            pending
              ? getClassMap().cn(getClassMap().opacity(60), getClassMap().cursor('not-allowed'))
              : '',
          )}
          style={
            isRunning
              ? {
                  backgroundColor: 'var(--color-timer-running)',
                  boxShadow: 'var(--shadow-timer)',
                }
              : undefined
          }
          data-test="timer-toggle"
        >
          <span
            className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            {isRunning ? 'stop' : 'play_arrow'}
          </span>
        </button>
        <div className={cm.flex({ direction: 'col' })}>
          <span
            className={cm.cn(
              cm.textSize('xl'),
              cm.fontWeight('bold'),
              getClassMap().tabularNumbers,
              getClassMap().fontFamily('mono'),
              getClassMap().lineHeight('none'),
              isRunning
                ? getClassMap().textColor('success')
                : getClassMap().textColor('foreground'),
            )}
            data-test="timer-elapsed"
          >
            {formatHms(elapsedSeconds)}
          </span>
          <span
            className={cm.cn(
              getClassMap().textSize({ px: 10 }),
              getClassMap().textTransform('uppercase'),
              getClassMap().letterSpacing('widest'),
              getClassMap().fontWeight('bold'),
              getClassMap().display('hidden'),
              getClassMap().when({ from: 'lg' }).display('block'),
              isRunning
                ? getClassMap().textColor('success', 80)
                : getClassMap().textColor('foreground-secondary'),
            )}
          >
            {isRunning
              ? t(
                  'timer.runningWithProject',
                  {
                    project:
                      project?.name ?? t('timer.noProject', {}, { defaultValue: 'No project' }),
                  },
                  { defaultValue: 'Tracking — {{project}}' },
                )
              : t('timer.idle', {}, { defaultValue: 'Idle — start tracking' })}
          </span>
        </div>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }), getClassMap().minW(0))}>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          onBlur={onDescriptionBlur}
          placeholder={t(
            'timer.descriptionPlaceholder',
            {},
            { defaultValue: 'What are you working on?' },
          )}
          className={cm.cn(
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.textSize('sm'),
            getClassMap().w(32),
            getClassMap().minW(0),
            getClassMap().when({ from: 'lg' }).w(80),
            getClassMap().bgColor('surface', 80),
            getClassMap().borderWidth(),
            getClassMap().cornerRadius('lg'),
            getClassMap().when({ on: 'focus' }).outline('none'),
            getClassMap().when({ on: 'focus' }).ring(2),
            getClassMap().transition('all'),
            isRunning
              ? getClassMap().cn(
                  getClassMap().borderColor('emerald-200', undefined, 60),
                  getClassMap().when({ on: 'focus' }).ringColor('emerald-500', 30),
                )
              : getClassMap().cn(
                  getClassMap().borderColor('border'),
                  getClassMap().when({ on: 'focus' }).ringColor('blue-500', 30),
                ),
          )}
          data-test="timer-description"
        />
        {isRunning && (
          <select
            value={running?.project_id ?? ''}
            onChange={(e) => void onProjectChange(e.target.value || null)}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('sm'),
              getClassMap().maxW({ rem: 8 }),
              getClassMap().minW(0),
              getClassMap().bgColor('surface', 80),
              getClassMap().borderWidth(),
              getClassMap().borderColor('emerald-200', undefined, 60),
              getClassMap().cornerRadius('lg'),
              getClassMap().when({ on: 'focus' }).outline('none'),
              getClassMap().when({ on: 'focus' }).ring(2),
              getClassMap().when({ on: 'focus' }).ringColor('emerald-500', 30),
            )}
            data-test="timer-project"
          >
            <option value="">{t('timer.noProject', {}, { defaultValue: 'No project' })}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        {isRunning && isBillable && (
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 3),
              cm.sp('py', 1),
              cm.roundedFull,
              getClassMap().textSize({ px: 11 }),
              getClassMap().textTransform('uppercase'),
              getClassMap().letterSpacing('widest'),
              getClassMap().fontWeight('black'),
              getClassMap().bgColor('violet-100'),
              getClassMap().textColor('violet-700'),
            )}
          >
            <span className={cm.cn(cm.textSize('xs'), 'material-symbols-outlined')}>
              attach_money
            </span>
            {t('timer.billable', {}, { defaultValue: 'Billable' })}
          </span>
        )}
      </div>
    </header>
  )
}

interface UserShape {
  id?: string
  name?: string | null
  email?: string | null
}

function useCurrentUser() {
  const { user, logout } = useAuth<UserShape>()
  const navigate = useNavigate()

  const onSignOut = async () => {
    try {
      await logout()
    } finally {
      navigate('/login')
    }
  }

  const initials = (() => {
    const source = user?.name || user?.email || ''
    const parts = source
      .trim()
      .split(/[\s@.]+/)
      .filter(Boolean)
    if (parts.length === 0) return '?'
    const first = parts[0]?.[0] ?? ''
    const second = parts[1]?.[0] ?? ''
    return (first + second).toUpperCase() || '?'
  })()

  return { user, onSignOut, initials }
}

function DesktopSidebar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { user, onSignOut, initials } = useCurrentUser()

  const isActive = (to: string) =>
    location.pathname === to || location.pathname.startsWith(to + '/')

  const navLinkClass = (to: string) =>
    cm.cn(
      cm.flex({ align: 'center', gap: 'sm' }),
      cm.sp('px', 4),
      cm.sp('py', 3),
      cm.textSize('sm'),
      cm.fontWeight('medium'),
      cm.cornerRadius('lg'),
      cm.transition('all'),
      cm.duration(150),
      isActive(to)
        ? cm.cn(
            cm.bgColor('surface', 10),
            cm.textColor('white'),
            cm.borderWidth({ px: 3 }, 'left'),
            cm.borderColor('emerald-400'),
            cm.sp('ml', { px: -3 }),
          )
        : cm.cn(
            cm.textColor('foreground-tertiary'),
            cm.when({ on: 'hover' }).bgColor('surface', 5),
            cm.when({ on: 'hover' }).textColor('white'),
          ),
    )

  return (
    <aside
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.h('screen'),
        cm.w({ px: 240 }),
        cm.position('sticky'),
        cm.offset('top', 0),
        cm.offset('left', 0),
        cm.bgColor('foreground'),
        cm.textColor('foreground-tertiary'),
      )}
    >
      <Link
        to="/dashboard"
        className={cm.cn(
          cm.flex({ align: 'center', gap: 'xs' }),
          cm.minH(11),
          cm.minW(0),
          cm.alignItems('center'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center' }),
            cm.w(9),
            cm.h(9),
            cm.cornerRadius('lg'),
            cm.gradientDirection('br'),
            cm.gradientFrom('blue-500'),
            cm.gradientTo('emerald-500'),
            cm.textColor('white'),
            cm.shadow('lg'),
          )}
        >
          <span
            className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}
            style={{ fontVariationSettings: "'FILL' 1" }}
          >
            schedule
          </span>
        </div>
        <div className={cm.flex({ direction: 'col' })}>
          <span
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.letterSpacing('tight'),
              cm.textColor('white'),
            )}
          >
            {t('brand.name', {}, { defaultValue: APP_NAME })}
          </span>
          <span
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('foreground-tertiary'),
            )}
          >
            {t('brand.tagline', {}, { defaultValue: 'Every second' })}
          </span>
        </div>
      </Link>

      <nav className={cm.cn(cm.flex1, cm.sp('px', 3), cm.stack(1), cm.overflow('auto', 'y'))}>
        {NAV_PRIMARY.map((item) => (
          <NavLink key={item.to} to={item.to} className={() => navLinkClass(item.to)}>
            <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
              {item.icon}
            </span>
            <span>{t(item.labelKey, {}, { defaultValue: item.defaultLabel })}</span>
          </NavLink>
        ))}

        <div className={cm.cn(cm.sp('px', 4), cm.sp('mt', 4), cm.sp('mb', 1))}>
          <span
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('foreground-tertiary'),
              cm.fontWeight('bold'), // foreground-secondary (#475569) was 2.35:1 on the dark sidebar; tertiary (#94a3b8) = 6.9:1, matching the inactive nav items
            )}
          >
            {t('nav.workSection', {}, { defaultValue: 'Work' })}
          </span>
        </div>
        {NAV_WORK.map((item) => (
          <NavLink key={item.to} to={item.to} className={() => navLinkClass(item.to)}>
            <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
              {item.icon}
            </span>
            <span>{t(item.labelKey, {}, { defaultValue: item.defaultLabel })}</span>
          </NavLink>
        ))}

        <div className={cm.cn(cm.sp('px', 4), cm.sp('mt', 4), cm.sp('mb', 1))}>
          <span
            className={cm.cn(
              cm.textSize({ px: 10 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('foreground-tertiary'),
              cm.fontWeight('bold'), // foreground-secondary (#475569) was 2.35:1 on the dark sidebar; tertiary (#94a3b8) = 6.9:1, matching the inactive nav items
            )}
          >
            {t('nav.insightsSection', {}, { defaultValue: 'Insights' })}
          </span>
        </div>
        {NAV_INSIGHTS.map((item) => (
          <NavLink key={item.to} to={item.to} className={() => navLinkClass(item.to)}>
            <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
              {item.icon}
            </span>
            <span>{t(item.labelKey, {}, { defaultValue: item.defaultLabel })}</span>
          </NavLink>
        ))}
      </nav>

      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.stack(2),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('surface', undefined, 5),
        )}
      >
        <NavLink
          to="/settings"
          className={({ isActive: a }) =>
            cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 4),
              cm.sp('py', 3),
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.cornerRadius('lg'),
              cm.transition('all'),
              a
                ? cm.cn(cm.bgColor('surface', 10), cm.textColor('white'))
                : cm.cn(
                    cm.textColor('foreground-tertiary'),
                    cm.when({ on: 'hover' }).bgColor('surface', 5),
                    cm.when({ on: 'hover' }).textColor('white'),
                  ),
            )
          }
        >
          <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>settings</span>
          <span>{t('nav.settings', {}, { defaultValue: 'Settings' })}</span>
        </NavLink>
        {user?.id && (
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.cornerRadius('lg'),
              cm.bgColor('surface', 5),
            )}
            data-test="layout-user"
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(8),
                cm.h(8),
                cm.cornerRadius('full'),
                cm.gradientDirection('br'),
                cm.gradientFrom('blue-500'),
                cm.gradientTo('emerald-500'),
                cm.textColor('white'),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
              )}
              aria-hidden
            >
              {initials}
            </div>
            <div className={cm.cn(cm.flex({ direction: 'col' }), cm.minW(0), cm.flexFactor(1))}>
              <span
                className={cm.cn(
                  cm.textSize('xs'),
                  cm.fontWeight('semibold'),
                  cm.textColor('white'),
                  cm.textTruncate,
                )}
              >
                {user.name || user.email || ''}
              </span>
              {user.email && user.name && (
                <span
                  className={cm.cn(
                    cm.textSize({ px: 10 }),
                    cm.textColor('foreground-tertiary'),
                    cm.textTruncate,
                  )}
                >
                  {user.email}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => void onSignOut()}
              aria-label={t('settings.logOut', {}, { defaultValue: 'Sign out' })}
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(8),
                cm.h(8),
                cm.cornerRadius('lg'),
                cm.textColor('foreground-tertiary'),
                cm.when({ on: 'hover' }).textColor('white'),
                cm.when({ on: 'hover' }).bgColor('surface', 10),
                cm.transition('colors'),
              )}
              data-test="sign-out"
            >
              <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>logout</span>
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => navigate('/entries')}
          className={cm.cn(
            cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
            cm.w('full'),
            cm.sp('py', 3),
            cm.fontWeight('bold'),
            cm.textSize('sm'),
            cm.gradientDirection('br'),
            cm.gradientFrom('emerald-500'),
            cm.gradientTo('emerald-600'),
            cm.textColor('white'),
            cm.cornerRadius('xl'),
            cm.shadow('lg'),
            cm.when({ on: 'active' }).scale({ ratio: 0.98 }),
            cm.transition('transform'),
          )}
        >
          <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>add</span>
          {t('nav.newEntry', {}, { defaultValue: 'New Entry' })}
        </button>
      </div>
    </aside>
  )
}

/**
 * Template-local mobile shell (below 768px): a sticky timer header (the
 * product's primary control) with a hamburger that opens a left drawer
 * carrying the same nav items as the desktop sidebar. The desktop sidebar
 * has no mobile collapse, so this is the app's own compact shell — same
 * brand, labels, active highlighting and data-test hooks, sized for a 390px
 * viewport with >=44px tap targets.
 */
function MobileShell() {
  const {
    cm,
    t,
    projects,
    description,
    setDescription,
    pending,
    onStartStop,
    onDescriptionBlur,
    onProjectChange,
    running,
    elapsedSeconds,
    isRunning,
    isBillable,
  } = useTimerControls()
  const { user, onSignOut, initials } = useCurrentUser()
  const { pathname } = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)

  // Close the drawer whenever the route changes.
  useEffect(() => {
    setDrawerOpen(false)
  }, [pathname])

  // While open: Escape closes the drawer, background scroll locks (the one
  // gap the shell family's drawer contract names that this hand-rolled
  // shell was missing — the APG dialog behavior itself is otherwise
  // equivalent, so the shell stays template-local).
  useEffect(() => {
    if (!drawerOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false)
    }
    window.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
    }
  }, [drawerOpen])

  // Same longest-prefix active resolution the desktop sidebar applies.
  const activeTo =
    NAV_ALL.reduce<string | null>((best, item) => {
      const isMatch = pathname === item.to || pathname.startsWith(`${item.to}/`)
      if (!isMatch) return best
      if (best === null) return item.to
      return item.to.length > best.length ? item.to : best
    }, null) ?? ''

  const navLabel = (item: NavItem) => t(item.labelKey, {}, { defaultValue: item.defaultLabel })
  const navAriaLabel = t('nav.primary', {}, { defaultValue: 'Primary navigation' })

  const drawerLinkClass = (to: string) =>
    cm.cn(
      cm.flex({ align: 'center', gap: 'sm' }),
      cm.sp('px', 4),
      cm.sp('py', 3),
      cm.textSize('sm'),
      cm.fontWeight('medium'),
      getClassMap().cornerRadius('lg'),
      getClassMap().minH(11),
      getClassMap().transition('all'),
      activeTo === to || (to === '/settings' && pathname.startsWith('/settings'))
        ? getClassMap().cn(getClassMap().bgColor('surface', 15), getClassMap().textColor('white'))
        : getClassMap().cn(
            getClassMap().textColor('foreground-tertiary'),
            getClassMap().when({ on: 'hover' }).bgColor('surface', 5),
            getClassMap().when({ on: 'hover' }).textColor('white'),
          ),
    )

  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        getClassMap().bgColor('surface-secondary'),
        getClassMap().antialiased,
      )}
    >
      <header
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          getClassMap().position('sticky'),
          getClassMap().offset('top', 0),
          getClassMap().zIndex(40),
          getClassMap().borderWidth(undefined, 'bottom'),
          getClassMap().backdropBlur('xl'),
          getClassMap().transition('colors'),
          isRunning
            ? getClassMap().cn(
                getClassMap().bgColor('success-light', 90),
                getClassMap().borderColor('emerald-200', undefined, 50),
              )
            : getClassMap().cn(
                getClassMap().bgColor('surface', 90),
                getClassMap().borderColor('border', undefined, 60),
              ),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('px', 3),
            getClassMap().h(14),
            getClassMap().flexShrink(0),
          )}
        >
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label={t('nav.openMenu', {}, { defaultValue: 'Open navigation menu' })}
            aria-expanded={drawerOpen}
            aria-controls="mobile-nav-drawer"
            className={cm.cn(
              cm.flex({ align: 'center', justify: 'center' }),
              getClassMap().h(11),
              getClassMap().w(11),
              getClassMap().flexShrink(0),
              getClassMap().cornerRadius('full'),
              getClassMap().textColor('foreground'),
              getClassMap().when({ on: 'hover' }).bgColor('surface-secondary'),
              getClassMap().transition('colors'),
            )}
            data-test="mobile-nav-toggle"
          >
            <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>menu</span>
          </button>
          <Link
            to="/dashboard"
            className={cm.cn(cm.flex({ align: 'center', gap: 'xs' }), getClassMap().minW(0))}
          >
            <div
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.w(8),
                cm.h(8),
                getClassMap().flexShrink(0),
                getClassMap().cornerRadius('lg'),
                getClassMap().gradientDirection('br'),
                getClassMap().gradientFrom('blue-500'),
                getClassMap().gradientTo('emerald-500'),
                getClassMap().textColor('white'),
                getClassMap().shadow(),
              )}
            >
              <span
                className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                schedule
              </span>
            </div>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('bold'),
                getClassMap().letterSpacing('tight'),
                getClassMap().textColor('foreground'),
                getClassMap().textTruncate,
              )}
            >
              {t('brand.name', {}, { defaultValue: APP_NAME })}
            </span>
          </Link>
          <div
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              getClassMap().sp('ml', 'auto'),
              getClassMap().flexShrink(0),
            )}
          >
            <span
              className={cm.cn(
                cm.textSize('lg'),
                cm.fontWeight('bold'),
                getClassMap().tabularNumbers,
                getClassMap().fontFamily('mono'),
                isRunning
                  ? getClassMap().textColor('success')
                  : getClassMap().textColor('foreground'),
              )}
              data-test="timer-elapsed"
            >
              {formatHms(elapsedSeconds)}
            </span>
            <button
              onClick={() => void onStartStop()}
              disabled={pending}
              type="button"
              aria-label={
                isRunning
                  ? t('timer.stop', {}, { defaultValue: 'Stop timer' })
                  : t('timer.start', {}, { defaultValue: 'Start timer' })
              }
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                getClassMap().h(12),
                getClassMap().w(12),
                getClassMap().flexShrink(0),
                getClassMap().cornerRadius('full'),
                getClassMap().textColor('inverse-on-surface'),
                getClassMap().shadow(),
                getClassMap().transition('all'),
                getClassMap().when({ on: 'active' }).scale(95),
                isRunning
                  ? ''
                  : getClassMap().cn(
                      getClassMap().bgColor('inverse-surface'),
                      getClassMap().when({ on: 'hover' }).bgColor('inverse-surface'),
                    ),
                pending
                  ? getClassMap().cn(getClassMap().opacity(60), getClassMap().cursor('not-allowed'))
                  : '',
              )}
              style={
                isRunning
                  ? {
                      backgroundColor: 'var(--color-timer-running)',
                      boxShadow: 'var(--shadow-timer)',
                    }
                  : undefined
              }
              data-test="timer-toggle"
            >
              <span
                className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                {isRunning ? 'stop' : 'play_arrow'}
              </span>
            </button>
          </div>
        </div>
        <div
          className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }), cm.sp('px', 3), cm.sp('pb', 2))}
        >
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            onBlur={onDescriptionBlur}
            placeholder={t(
              'timer.descriptionPlaceholder',
              {},
              { defaultValue: 'What are you working on?' },
            )}
            className={cm.cn(
              cm.sp('px', 3),
              cm.sp('py', 2),
              cm.textSize('sm'),
              getClassMap().minW(0),
              getClassMap().flexFactor(1),
              getClassMap().minH(11),
              getClassMap().bgColor('surface'),
              getClassMap().borderWidth(),
              getClassMap().cornerRadius('lg'),
              getClassMap().when({ on: 'focus' }).outline('none'),
              getClassMap().when({ on: 'focus' }).ring(2),
              getClassMap().transition('all'),
              isRunning
                ? getClassMap().cn(
                    getClassMap().borderColor('emerald-200', undefined, 60),
                    getClassMap().when({ on: 'focus' }).ringColor('emerald-500', 30),
                  )
                : getClassMap().cn(
                    getClassMap().borderColor('border'),
                    getClassMap().when({ on: 'focus' }).ringColor('blue-500', 30),
                  ),
            )}
            data-test="timer-description"
          />
          {isRunning && (
            <select
              value={running?.project_id ?? ''}
              onChange={(e) => void onProjectChange(e.target.value || null)}
              aria-label={t('nav.project', {}, { defaultValue: 'Project' })}
              className={cm.cn(
                cm.sp('px', 2),
                cm.sp('py', 2),
                cm.textSize('sm'),
                getClassMap().maxW({ rem: 9 }),
                getClassMap().bgColor('surface'),
                getClassMap().borderWidth(),
                getClassMap().borderColor('emerald-200', undefined, 60),
                getClassMap().cornerRadius('lg'),
                getClassMap().when({ on: 'focus' }).outline('none'),
                getClassMap().when({ on: 'focus' }).ring(2),
                getClassMap().when({ on: 'focus' }).ringColor('emerald-500', 30),
              )}
              data-test="timer-project"
            >
              <option value="">{t('timer.noProject', {}, { defaultValue: 'No project' })}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
          {isRunning && isBillable && (
            <span
              className={cm.cn(
                cm.flex({ align: 'center', justify: 'center' }),
                cm.sp('px', 2),
                getClassMap().h(8),
                getClassMap().flexShrink(0),
                getClassMap().cornerRadius('full'),
                getClassMap().bgColor('violet-100'),
                getClassMap().textColor('violet-700'),
              )}
              aria-label={t('timer.billable', {}, { defaultValue: 'Billable' })}
            >
              <span className={cm.cn(cm.textSize('xs'), 'material-symbols-outlined')}>
                attach_money
              </span>
            </span>
          )}
        </div>
      </header>

      {drawerOpen ? (
        <div
          className={getClassMap().cn(
            getClassMap().position('fixed'),
            getClassMap().inset(0),
            getClassMap().zIndex(50),
            getClassMap().hiddenFrom('md'),
          )}
        >
          <button
            type="button"
            aria-label={t('nav.closeMenu', {}, { defaultValue: 'Close navigation menu' })}
            onClick={() => setDrawerOpen(false)}
            className={getClassMap().cn(
              getClassMap().position('absolute'),
              getClassMap().inset(0),
              getClassMap().h('full'),
              getClassMap().w('full'),
              getClassMap().cursor('default'),
              getClassMap().bgColor('black', 40),
            )}
          />
          <nav
            id="mobile-nav-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={navAriaLabel}
            className={cm.cn(
              cm.flex({ direction: 'col' }),
              getClassMap().position('absolute'),
              getClassMap().offset('left', 0),
              getClassMap().offset('top', 0),
              getClassMap().h('full'),
              getClassMap().w(72),
              getClassMap().maxW({ vw: 85 }),
              getClassMap().overflow('auto', 'y'),
              getClassMap().bgColor('foreground'),
              getClassMap().sp('p', 4),
              getClassMap().shadow('xl'),
            )}
          >
            <div
              className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 4))}
            >
              <Link
                to="/dashboard"
                className={cm.cn(cm.flex({ align: 'center', gap: 'sm' }))}
                onClick={() => setDrawerOpen(false)}
              >
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', justify: 'center' }),
                    cm.w(8),
                    cm.h(8),
                    getClassMap().cornerRadius('lg'),
                    getClassMap().gradientDirection('br'),
                    getClassMap().gradientFrom('blue-500'),
                    getClassMap().gradientTo('emerald-500'),
                    getClassMap().textColor('white'),
                  )}
                >
                  <span
                    className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    schedule
                  </span>
                </div>
                <span
                  className={cm.cn(
                    cm.textSize('lg'),
                    cm.fontWeight('bold'),
                    getClassMap().textColor('white'),
                  )}
                >
                  {t('brand.name', {}, { defaultValue: APP_NAME })}
                </span>
              </Link>
              <button
                type="button"
                aria-label={t('nav.closeMenu', {}, { defaultValue: 'Close navigation menu' })}
                onClick={() => setDrawerOpen(false)}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center' }),
                  getClassMap().h(10),
                  getClassMap().w(10),
                  getClassMap().cornerRadius('full'),
                  getClassMap().textColor('foreground-tertiary'),
                  getClassMap().when({ on: 'hover' }).bgColor('surface', 10),
                  getClassMap().when({ on: 'hover' }).textColor('white'),
                )}
              >
                <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>close</span>
              </button>
            </div>

            <div className={cm.cn(cm.stack(1))}>
              {NAV_ALL.map((item) => {
                const isActive = activeTo === item.to
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setDrawerOpen(false)}
                    aria-current={isActive ? 'page' : undefined}
                    className={() => drawerLinkClass(item.to)}
                  >
                    <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
                      {item.icon}
                    </span>
                    <span>{navLabel(item)}</span>
                  </NavLink>
                )
              })}
              <NavLink
                to="/settings"
                onClick={() => setDrawerOpen(false)}
                className={({ isActive: a }) =>
                  cm.cn(
                    drawerLinkClass('/settings'),
                    a
                      ? getClassMap().cn(
                          getClassMap().bgColor('surface', 15),
                          getClassMap().textColor('white'),
                        )
                      : '',
                  )
                }
              >
                <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
                  settings
                </span>
                <span>{t('nav.settings', {}, { defaultValue: 'Settings' })}</span>
              </NavLink>
            </div>

            <div
              className={cm.cn(
                cm.flex({ direction: 'col' }),
                cm.stack(2),
                cm.sp('mt', 4),
                getClassMap().borderWidth(undefined, 'top'),
                getClassMap().borderColor('surface', undefined, 10),
                getClassMap().sp('pt', 4),
              )}
            >
              {user?.id && (
                <div
                  className={cm.cn(
                    cm.flex({ align: 'center', gap: 'sm' }),
                    cm.sp('px', 3),
                    cm.sp('py', 2),
                    getClassMap().cornerRadius('lg'),
                    getClassMap().bgColor('surface', 5),
                  )}
                  data-test="layout-user"
                >
                  <div
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(9),
                      cm.h(9),
                      getClassMap().cornerRadius('full'),
                      getClassMap().gradientDirection('br'),
                      getClassMap().gradientFrom('blue-500'),
                      getClassMap().gradientTo('emerald-500'),
                      getClassMap().textColor('white'),
                      getClassMap().textSize('xs'),
                      getClassMap().fontWeight('bold'),
                    )}
                    aria-hidden
                  >
                    {initials}
                  </div>
                  <div
                    className={cm.cn(
                      cm.flex({ direction: 'col' }),
                      getClassMap().minW(0),
                      getClassMap().flexFactor(1),
                    )}
                  >
                    <span
                      className={cm.cn(
                        cm.textSize('xs'),
                        cm.fontWeight('semibold'),
                        getClassMap().textColor('white'),
                        getClassMap().textTruncate,
                      )}
                    >
                      {user.name || user.email || ''}
                    </span>
                    {user.email && user.name && (
                      <span
                        className={cm.cn(
                          getClassMap().textSize({ px: 10 }),
                          getClassMap().textColor('foreground-tertiary'),
                          getClassMap().textTruncate,
                        )}
                      >
                        {user.email}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    aria-label={t('settings.logOut', {}, { defaultValue: 'Sign out' })}
                    className={cm.cn(
                      cm.flex({ align: 'center', justify: 'center' }),
                      cm.w(11),
                      cm.h(11),
                      getClassMap().flexShrink(0),
                      getClassMap().cornerRadius('lg'),
                      getClassMap().textColor('foreground-tertiary'),
                      getClassMap().when({ on: 'hover' }).textColor('white'),
                      getClassMap().when({ on: 'hover' }).bgColor('surface', 10),
                      getClassMap().transition('colors'),
                    )}
                    data-test="sign-out"
                  >
                    <span className={cm.cn(cm.textSize('lg'), 'material-symbols-outlined')}>
                      logout
                    </span>
                  </button>
                </div>
              )}
              <Link
                to="/entries"
                onClick={() => setDrawerOpen(false)}
                className={cm.cn(
                  cm.flex({ align: 'center', justify: 'center', gap: 'xs' }),
                  cm.sp('py', 3),
                  cm.fontWeight('bold'),
                  cm.textSize('sm'),
                  getClassMap().gradientDirection('br'),
                  getClassMap().gradientFrom('emerald-500'),
                  getClassMap().gradientTo('emerald-600'),
                  getClassMap().textColor('white'),
                  getClassMap().cornerRadius('xl'),
                  getClassMap().shadow('lg'),
                  getClassMap().when({ on: 'active' }).scale({ ratio: 0.98 }),
                  getClassMap().transition('transform'),
                )}
              >
                <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>add</span>
                {t('nav.newEntry', {}, { defaultValue: 'New Entry' })}
              </Link>
            </div>
          </nav>
        </div>
      ) : null}

      <main className={cm.cn(getClassMap().minW(0), getClassMap().flexFactor(1))}>
        <Outlet />
      </main>
    </div>
  )
}

export function TimeTrackingLayout() {
  const isDesktop = useIsDesktop()
  const cm = getClassMap()

  return (
    <TimerProvider>
      {isDesktop ? (
        <div
          className={cm.cn(
            cm.flex({}),
            cm.minH('screen'),
            cm.bgColor('surface-secondary'),
            cm.antialiased,
          )}
        >
          <DesktopSidebar />
          {/* min-w-0 lets the flex item shrink below its content's min width, so
              page-level tables scroll INSIDE their overflow-x-auto wrappers
              instead of widening the whole app (tablet 768px overflow). */}
          <main
            className={cm.cn(
              cm.flex1,
              cm.flex({ direction: 'col' }),
              cm.minH('screen'),
              cm.minW(0),
            )}
          >
            <TimerBar />
            <div className={cm.cn(cm.flexFactor(1), cm.overflow('auto', 'y'))}>
              <Outlet />
            </div>
          </main>
        </div>
      ) : (
        <MobileShell />
      )}
    </TimerProvider>
  )
}

export default TimeTrackingLayout
