import { Link, useNavigate } from 'react-router'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { UserMenu } from './UserMenu.js'

function DiscussionsHeader({
  search,
  onSearchChange,
}: {
  search: string
  onSearchChange: (s: string) => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { user } = useAuth<{ name?: string; email?: string; id?: string }>()
  const userName =
    user?.name ||
    (user?.email ? user.email.split('@')[0] : '') ||
    t('discussionsHeader.guestUserName', {}, { defaultValue: 'Student' })
  const avatarSeed = user?.id || user?.email || 'student'

  return (
    <header
      className={cm.cn(
        cm.flex({ justify: 'between', align: 'center' }),
        cm.h(16),
        cm.sp('px', 8),
        cm.w('full'),
        cm.position('sticky'),
        cm.offset('top', 14),
        cm.when({ from: 'md' }).offset('top', 0),
        cm.bgColor('surface', 80),
        cm.backdropBlur('md'),
        cm.zIndex(30),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('border'),
        cm.h('auto'),
        cm.when({ from: 'sm' }).h(16),
        cm.sp('py', 3),
        cm.when({ from: 'sm' }).sp('py', 0),
        cm.flexDirection('col'),
        cm.when({ from: 'sm' }).flexDirection('row'),
        cm.alignItems('start'),
        cm.when({ from: 'sm' }).alignItems('center'),
        cm.gap(3),
        cm.sp('px', 4),
        cm.when({ from: 'md' }).sp('px', 8),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center' }), cm.flex1, cm.gap(6), cm.minW(0))}>
        <h1
          className={cm.cn(
            cm.textSize('4xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tight'),
            cm.textColor('on-surface'),
            cm.textSize('2xl'),
            cm.when({ from: 'sm' }).textSize('4xl'),
          )}
        >
          {t('discussionsHeader.title', {}, { defaultValue: 'Discussions' })}
        </h1>
        <div
          className={cm.cn(
            cm.w('full'),
            cm.maxW('md'),
            cm.position('relative'),
            'group',
            cm.minW(0),
            cm.flexFactor(1),
          )}
        >
          <span
            className={cm.cn(
              cm.iconGlyphFont,
              cm.position('absolute'),
              cm.offset('left', 3),
              cm.offset('top', '1/2'),
              cm.translateY('-1/2'),
              cm.textColor('on-surface-variant'),
              cm.textSize({ px: 18 }),
            )}
          >
            search
          </span>
          <input
            className={cm.cn(
              cm.w('full'),
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.cornerRadius('xl'),
              cm.bgColor('surface-container-low'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.transition('all'),
              cm.when({ part: 'placeholder' }).textColor('on-surface-variant', 50),
            )}
            placeholder={t(
              'discussionsHeader.searchPlaceholder',
              {},
              { defaultValue: 'Search discussions...' },
            )}
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center' }),
          cm.gap(4),
          cm.display('hidden'),
          cm.when({ from: 'lg' }).display('flex'),
        )}
      >
        <div
          className={cm.cn(
            cm.flex({ align: 'center' }),
            cm.sp('mr', 4),
            cm.sp('pr', 4),
            cm.gap(2),
            cm.borderWidth(undefined, 'right'),
            cm.borderColor('border'),
          )}
        >
          <button
            className={cm.cn(
              cm.sp('p', 2),
              cm.cornerRadius('xl'),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('all'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
            )}
            onClick={() => navigate('/notifications')}
            aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
              data-icon="notifications"
            >
              notifications
            </span>
          </button>
          <Link
            to="/help"
            className={cm.cn(
              cm.sp('p', 2),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('all'),
              cm.cornerRadius('xl'),
              cm.when({ on: 'hover' }).bgColor('surface-secondary'),
            )}
          >
            <span
              className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 18 }))}
              data-icon="help_outline"
            >
              help_outline
            </span>
          </Link>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center' }), cm.gap(3))}>
          <img
            className={cm.cn(
              cm.w(8),
              cm.h(8),
              cm.roundedFull,
              cm.borderWidth(),
              cm.borderColor('primary', undefined, 20),
            )}
            src={`https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(avatarSeed)}`}
            alt={t('discussionsHeader.userName', { name: userName }, { defaultValue: '{{name}}' })}
            data-mol-id="discussions-header-avatar"
          />
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface'),
              cm.display('hidden'),
              cm.when({ from: 'lg' }).display('block'),
            )}
            data-mol-id="discussions-header-name"
          >
            {userName}
          </span>
          <UserMenu />
        </div>
      </div>
    </header>
  )
}

export default DiscussionsHeader
export { DiscussionsHeader }
