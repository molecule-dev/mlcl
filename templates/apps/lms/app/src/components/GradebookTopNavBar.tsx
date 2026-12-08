import { Link, useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { UserMenu } from './UserMenu.js'

function GradebookTopNavBar({
  search,
  onSearchChange,
}: {
  search: string
  onSearchChange: (s: string) => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth<{ id?: string; email?: string; name?: string }>()
  const userName =
    user?.name ||
    (user?.email ? user.email.split('@')[0] : '') ||
    t('gradebookTopNavBar.guestUserName', {}, { defaultValue: 'Student' })
  const avatarSeed = user?.id || user?.email || 'student'
  return (
    <header
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.sp('px', 8),
        cm.h(16),
        cm.w('full'),
        cm.position('sticky'),
        cm.offset('top', 14),
        cm.when({ from: 'md' }).offset('top', 0),
        cm.zIndex(30),
        cm.bgColor('surface', 80),
        cm.backdropBlur('md'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('border'),
        cm.sp('px', 4),
        cm.when({ from: 'md' }).sp('px', 8),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
        <span
          className={cm.cn(
            cm.textSize('xl'),
            cm.fontWeight('bold'),
            cm.letterSpacing('tight'),
            cm.textColor('primary'),
            cm.when({ dark: true }).textColor('primary-container'),
            cm.fontFamily('headline'),
          )}
        >
          {t('gradebookTopNavBar.appName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
        </span>
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 6 }),
          cm.minW(0),
          cm.gap(3),
          cm.when({ from: 'md' }).gap(6),
        )}
      >
        <div
          className={cm.cn(
            cm.w(64),
            cm.position('relative'),
            cm.display('hidden'),
            cm.when({ from: 'lg' }).display('block'),
          )}
        >
          <span
            className={cm.cn(
              cm.textSize('lg'),
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('foreground-tertiary'),
            )}
          >
            search
          </span>
          <input
            className={cm.cn(
              cm.w('full'),
              cm.sp('py', 2),
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.textSize('sm'),
              cm.roundedFull,
              cm.bgColor('surface-container-low'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.when({ part: 'placeholder' }).textColor('foreground-tertiary'),
              cm.transition('all'),
            )}
            placeholder={t(
              'gradebookTopNavBar.searchPlaceholder',
              {},
              { defaultValue: 'Search grades...' },
            )}
            aria-label={t(
              'gradebookTopNavBar.searchPlaceholder',
              {},
              { defaultValue: 'Search grades...' },
            )}
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
          <button
            aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
            className={cm.cn(
              cm.w(10),
              cm.h(10),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.roundedFull,
              cm.position('relative'),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.transition('colors'),
            )}
            data-mol-id="gradebook-topnav-notifications"
            onClick={() => navigate('/notifications')}
          >
            <span className={cm.cn('material-symbols-outlined')}>notifications</span>
          </button>
          <Link
            to="/settings"
            aria-label={t('nav.settings', {}, { defaultValue: 'Settings' })}
            className={cm.cn(
              cm.w(10),
              cm.h(10),
              cm.flex({ align: 'center', justify: 'center' }),
              cm.roundedFull,
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
              cm.transition('colors'),
            )}
          >
            <span className={cm.cn('material-symbols-outlined')}>settings</span>
          </Link>
          <div className={cm.cn(cm.sp('mx', 1), cm.h(8), cm.w('px'), cm.bgColor('border'))}></div>
          <img
            alt={t(
              'gradebookTopNavBar.userAvatarAlt',
              { name: userName },
              { defaultValue: 'User profile avatar' },
            )}
            className={cm.cn(
              cm.roundedFull,
              cm.w(10),
              cm.h(10),
              cm.objectFit('cover'),
              cm.ring(2),
              cm.ringColor('primary', 10),
            )}
            src={`https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(avatarSeed)}`}
          />
          <UserMenu />
        </div>
      </div>
    </header>
  )
}

export default GradebookTopNavBar
export { GradebookTopNavBar }
