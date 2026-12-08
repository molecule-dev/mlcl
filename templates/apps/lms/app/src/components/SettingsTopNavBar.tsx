import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { planLabel } from '../lib/planLabel.js'
import { UserMenu } from './UserMenu.js'

function SettingsTopNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth<{ name?: string; email?: string; id?: string; planKey?: string }>()
  const userName =
    user?.name ||
    (user?.email ? user.email.split('@')[0] : '') ||
    t('settingsTopNavBar.guestUserName', {}, { defaultValue: 'Student' })
  const userPlanLabel = planLabel(user?.planKey)
  const avatarSeed = user?.id || user?.email || 'student'
  const [search, setSearch] = useState('')
  return (
    <header
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.sp('px', 8),
        cm.h(16),
        cm.position('fixed'),
        cm.offset('top', 0),
        cm.offset('left', 0),
        cm.when({ from: 'md' }).offset('left', { px: 260 }),
        cm.offset('right', 0),
        cm.zIndex(40),
        cm.bgColor('surface', 80),
        cm.backdropBlur('md'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('border'),
        cm.display('hidden'),
        cm.when({ from: 'md' }).display('flex'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }), cm.flex1)}>
        <div className={cm.cn(cm.w('full'), cm.maxW('md'), cm.position('relative'))}>
          <span
            className={cm.cn(
              cm.textSize('xl'),
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('foreground-tertiary'),
            )}
            data-icon="search"
          >
            search
          </span>
          <input
            className={cm.cn(
              cm.w('full'),
              cm.textSize('sm'),
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.bgColor('surface-container-low'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.when({ part: 'placeholder' }).textColor('foreground-tertiary'),
              cm.transition('all'),
              cm.fontFamily('body'),
              cm.outline('none'),
            )}
            placeholder={t(
              'settingsTopNavBar.searchHint',
              {},
              { defaultValue: 'Search courses, files, and more...' },
            )}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && search.trim()) {
                navigate(`/courses?q=${encodeURIComponent(search.trim())}`)
              }
            }}
          />
        </div>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 4 }))}>
        <button
          className={cm.cn(
            cm.w(10),
            cm.h(10),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.roundedFull,
            cm.when({ on: 'hover' }).bgColor('surface-secondary'),
            cm.textColor('foreground-secondary'),
            cm.transition('colors'),
            cm.position('relative'),
          )}
          aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
          data-mol-id="settings-topnav-notifications"
          onClick={() => navigate('/notifications')}
        >
          <span className={cm.cn('material-symbols-outlined')} data-icon="notifications">
            notifications
          </span>
        </button>
        <Link
          to="/help"
          className={cm.cn(
            cm.w(10),
            cm.h(10),
            cm.flex({ align: 'center', justify: 'center' }),
            cm.roundedFull,
            cm.when({ on: 'hover' }).bgColor('surface-secondary'),
            cm.textColor('foreground-secondary'),
            cm.transition('colors'),
          )}
        >
          <span className={cm.cn('material-symbols-outlined')} data-icon="help_outline">
            help_outline
          </span>
        </Link>
        <div className={cm.cn(cm.h(8), cm.w('px'), cm.sp('mx', 2), cm.bgColor('border'))}></div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.sp('pl', 2))}>
          <div
            className={cm.cn(
              cm.textRight,
              cm.display('hidden'),
              cm.when({ from: 'xl' }).display('block'),
            )}
          >
            <p
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.fontFamily('headline'),
                cm.textColor('on-surface'),
              )}
              data-mol-id="settings-topnav-name"
            >
              {userName}
            </p>
            <p className={cm.cn(cm.textSize({ px: 10 }), cm.textColor('foreground-secondary'))}>
              {t(
                'settingsTopNavBar.planTier',
                { plan: userPlanLabel },
                { defaultValue: '{{plan}} Plan' },
              )}
            </p>
          </div>
          <img
            alt={t(
              'settingsTopNavBar.profilePictureAlt',
              { name: userName },
              { defaultValue: 'Profile picture' },
            )}
            className={cm.cn(cm.w(10), cm.h(10), cm.roundedFull, cm.objectFit('cover'))}
            src={`https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(avatarSeed)}`}
          />
          <UserMenu />
        </div>
      </div>
    </header>
  )
}

export default SettingsTopNavBar
export { SettingsTopNavBar }
