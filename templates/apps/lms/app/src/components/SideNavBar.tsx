import { Link, useLocation } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { planLabel } from '../lib/planLabel.js'
import { useDashboardStats } from '../lib/useDashboardStats.js'

/**
 * The nav links shared by the desktop Sidebar and the mobile Drawer — both
 * `ResponsiveAppShell` surfaces (see `AppShell.tsx`). Only the mounted
 * breakpoint's copy ever instantiates, so the `data-mol-id`s are never
 * duplicated in the DOM. Marking the CURRENT item is the consumer's job:
 * `aria-current="page"` plus the active classes.
 */
export function SideNavLinks() {
  const { t } = useTranslation()
  const cm = getClassMap()
  const { pathname } = useLocation()

  const active = {
    dashboard: pathname === '/' || pathname === '/dashboard',
    myCourses: pathname === '/courses' || pathname.startsWith('/course/'),
    assignments: pathname.startsWith('/assignments'),
    discussions: pathname.startsWith('/discussions'),
    gradebook: pathname.startsWith('/gradebook'),
    settings: pathname.startsWith('/settings'),
  }

  const navInactive = cm.cn(
    cm.flex({ align: 'center', gap: 3 }),
    cm.sp('px', 4),
    cm.sp('py', 3),
    cm.textColor('foreground-secondary'),
    cm.when({ on: 'hover' }).textColor('foreground'),
    cm.when({ on: 'hover' }).bgColor('border', 50),
    cm.transition('colors'),
    cm.duration(200),
  )
  const navActive = cm.cn(
    cm.flex({ align: 'center', gap: 3 }),
    cm.sp('px', 4),
    cm.sp('py', 3),
    cm.fontWeight('semibold'),
    cm.textColor('violet-700'),
    cm.when({ dark: true }).textColor('violet-400'),
    cm.bgColor('surface'),
    cm.cornerRadius('lg'),
    cm.shadow('sm'),
    cm.transition('all'),
    cm.scale({ ratio: 0.98 }),
  )

  // The shell's Sidebar/Drawer already wrap children in a `<nav>` landmark —
  // this stays a plain container to avoid nesting landmarks.
  return (
    <div className={cm.cn(cm.flex1, cm.stack(1))}>
      <Link
        className={active.dashboard ? navActive : navInactive}
        data-mol-id="nav-dashboard"
        to="/dashboard"
        aria-current={active.dashboard ? 'page' : undefined}
      >
        <span
          className={cm.cn('material-symbols-outlined')}
          data-icon="dashboard"
          style={active.dashboard ? { fontVariationSettings: "'FILL' 1" } : undefined}
        >
          dashboard
        </span>
        <span
          className={cm.cn(
            cm.textSize('sm'),
            active.dashboard ? undefined : cm.fontWeight('medium'),
          )}
        >
          {t('nav.dashboard', {}, { defaultValue: 'Dashboard' })}
        </span>
      </Link>
      <Link
        className={active.myCourses ? navActive : navInactive}
        data-mol-id="nav-my-courses"
        to="/courses"
        aria-current={active.myCourses ? 'page' : undefined}
      >
        <span
          className={cm.cn('material-symbols-outlined')}
          data-icon="school"
          style={active.myCourses ? { fontVariationSettings: "'FILL' 1" } : undefined}
        >
          school
        </span>
        <span
          className={cm.cn(
            cm.textSize('sm'),
            active.myCourses ? undefined : cm.fontWeight('medium'),
          )}
        >
          {t('sideNavBar.myCourses', {}, { defaultValue: 'My Courses' })}
        </span>
      </Link>
      <Link
        className={active.assignments ? navActive : navInactive}
        data-mol-id="nav-assignments"
        to="/assignments"
        aria-current={active.assignments ? 'page' : undefined}
      >
        <span
          className={cm.cn('material-symbols-outlined')}
          data-icon="assignment"
          style={active.assignments ? { fontVariationSettings: "'FILL' 1" } : undefined}
        >
          assignment
        </span>
        <span
          className={cm.cn(
            cm.textSize('sm'),
            active.assignments ? undefined : cm.fontWeight('medium'),
          )}
        >
          {t('sideNavBar.assignments', {}, { defaultValue: 'Assignments' })}
        </span>
      </Link>
      <Link
        className={active.discussions ? navActive : navInactive}
        data-mol-id="nav-discussions"
        to="/discussions"
        aria-current={active.discussions ? 'page' : undefined}
      >
        <span
          className={cm.cn('material-symbols-outlined')}
          data-icon="forum"
          style={active.discussions ? { fontVariationSettings: "'FILL' 1" } : undefined}
        >
          forum
        </span>
        <span
          className={cm.cn(
            cm.textSize('sm'),
            active.discussions ? undefined : cm.fontWeight('medium'),
          )}
        >
          {t('sideNavBar.discussions', {}, { defaultValue: 'Discussions' })}
        </span>
      </Link>
      <Link
        className={active.gradebook ? navActive : navInactive}
        data-mol-id="nav-gradebook"
        to="/gradebook"
        aria-current={active.gradebook ? 'page' : undefined}
      >
        <span
          className={cm.cn('material-symbols-outlined')}
          data-icon="grade"
          style={active.gradebook ? { fontVariationSettings: "'FILL' 1" } : undefined}
        >
          grade
        </span>
        <span
          className={cm.cn(
            cm.textSize('sm'),
            active.gradebook ? undefined : cm.fontWeight('medium'),
          )}
        >
          {t('sideNavBar.gradebook', {}, { defaultValue: 'Gradebook' })}
        </span>
      </Link>
      <button
        type="button"
        disabled
        title={t(
          'sideNavBar.calendarUnavailable',
          {},
          { defaultValue: 'Calendar integration is coming soon' },
        )}
        className={cm.cn(
          cm.flex({ align: 'center', gap: 3 }),
          cm.sp('px', 4),
          cm.sp('py', 3),
          cm.w('full'),
          cm.textColor('foreground-tertiary'),
          cm.cursor('not-allowed'),
          cm.opacity(70),
          cm.textAlign('left'),
        )}
        data-mol-id="nav-calendar"
      >
        <span className={cm.cn('material-symbols-outlined')} data-icon="calendar_today">
          calendar_today
        </span>
        <span className={cm.cn(cm.textSize('sm'), cm.fontWeight('medium'))}>
          {t('sideNavBar.calendar', {}, { defaultValue: 'Calendar' })}
        </span>
      </button>
      <Link
        className={active.settings ? navActive : navInactive}
        data-mol-id="nav-settings"
        to="/settings"
        aria-current={active.settings ? 'page' : undefined}
      >
        <span
          className={cm.cn('material-symbols-outlined')}
          data-icon="settings"
          style={active.settings ? { fontVariationSettings: "'FILL' 1" } : undefined}
        >
          settings
        </span>
        <span
          className={cm.cn(
            cm.textSize('sm'),
            active.settings ? undefined : cm.fontWeight('medium'),
          )}
        >
          {t('nav.settings', {}, { defaultValue: 'Settings' })}
        </span>
      </Link>
    </div>
  )
}

/**
 * Overall-progress + user card, shared by the desktop sidebar footer and the
 * mobile drawer bottom.
 */
export function SideNavFooter() {
  const { t } = useTranslation()
  const cm = getClassMap()
  const { user } = useAuth<{ name?: string; email?: string; id?: string; planKey?: string }>()
  const userName =
    user?.name ||
    (user?.email ? user.email.split('@')[0] : '') ||
    t('sideNavBar.guestUserName', {}, { defaultValue: 'Student' })
  const avatarSeed = user?.id || user?.email || 'student'
  const userPlanLabel = planLabel(user?.planKey)
  const { stats } = useDashboardStats()
  const totalLessons = stats?.totalLessons ?? 0
  const completedLessons = stats?.completedLessons ?? 0
  const progressPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0

  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col', gap: 4 }), cm.sp('pt', 6), cm.sp('mt', 'auto'))}
    >
      <div
        className={cm.cn(
          cm.sp('p', 4),
          cm.bgColor('surface'),
          cm.cornerRadius('xl'),
          cm.shadow('sm'),
        )}
        data-mol-id="sidebar-progress"
      >
        <div className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.sp('mb', 2))}>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.textColor('foreground-secondary'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wider'),
            )}
          >
            {t('sideNavBar.overallProgress', {}, { defaultValue: 'Overall Progress' })}
          </span>
          <span
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('bold'),
              cm.textColor('primary'),
              cm.when({ dark: true }).textColor('primary-container'),
            )}
          >
            {t(
              'sideNavBar.completionPercent',
              { percent: progressPercent },
              { defaultValue: '{{percent}}%' },
            )}
          </span>
        </div>
        <div
          className={cm.cn(
            cm.w('full'),
            cm.roundedFull,
            cm.bgColor('surface-secondary'),
            cm.h(1.5),
            cm.overflow('hidden'),
          )}
        >
          <div
            className={cm.cn(cm.h('full'), cm.bgColor('primary-container'))}
            style={{ width: `${progressPercent}%` }}
          ></div>
        </div>
      </div>
      <div
        className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.sp('px', 2))}
        data-mol-id="sidebar-user-card"
      >
        <img
          alt={t('sideNavBar.userAvatarAlt', { name: userName }, { defaultValue: '{{name}}' })}
          className={cm.cn(cm.w(10), cm.h(10), cm.roundedFull, cm.objectFit('cover'))}
          src={`https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(avatarSeed)}`}
        />
        <div className={cm.flex({ direction: 'col' })}>
          <span
            className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textColor('on-surface'))}
            data-mol-id="sidebar-user-name"
          >
            {userName}
          </span>
          <span className={cm.cn(cm.textSize('xs'), cm.textColor('foreground-secondary'))}>
            {t('sideNavBar.userPlan', { plan: userPlanLabel }, { defaultValue: '{{plan}} Plan' })}
          </span>
        </div>
      </div>
    </div>
  )
}
