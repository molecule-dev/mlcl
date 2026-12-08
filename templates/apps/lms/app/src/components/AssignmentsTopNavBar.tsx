import { useNavigate } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { UserMenu } from './UserMenu.js'

function AssignmentsTopNavBar({
  search,
  onSearchChange,
}: {
  search: string
  onSearchChange: (s: string) => void
}) {
  const { t } = useTranslation()
  const cm = getClassMap()
  const navigate = useNavigate()
  return (
    <header
      className={cm.cn(
        cm.h(16),
        cm.w('full'),
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('px', 8),
        cm.position('sticky'),
        cm.offset('top', 14),
        cm.when({ from: 'md' }).offset('top', 0),
        cm.zIndex(30),
        cm.bgColor('surface', 80),
        cm.backdropBlur('md'),
        cm.borderWidth(undefined, 'bottom'),
        cm.borderColor('border'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center' }), cm.flex1)}>
        <div className={cm.cn(cm.w('full'), cm.maxW('md'), cm.position('relative'))}>
          <span
            className={cm.cn(
              cm.textSize('sm'),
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
              cm.roundedFull,
              cm.sp('pl', 10),
              cm.sp('pr', 4),
              cm.sp('py', 2),
              cm.textSize('sm'),
              cm.bgColor('surface-container-low'),
              cm.borderStyle('none'),
              cm.when({ on: 'focus' }).ring(2),
              cm.when({ on: 'focus' }).ringColor('primary', 20),
              cm.when({ part: 'placeholder' }).textColor('foreground-tertiary'),
              cm.transition('all'),
            )}
            placeholder={t(
              'assignmentsTopNavBar.searchPlaceholder',
              {},
              { defaultValue: 'Search assignments, resources...' },
            )}
            aria-label={t(
              'assignmentsTopNavBar.searchPlaceholder',
              {},
              { defaultValue: 'Search assignments, resources...' },
            )}
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
      </div>
      <div
        className={cm.cn(
          cm.flex({ align: 'center', gap: 4 }),
          cm.display('hidden'),
          cm.when({ from: 'md' }).display('flex'),
        )}
      >
        <button
          className={cm.cn(
            cm.sp('p', 2),
            cm.roundedFull,
            cm.position('relative'),
            cm.textColor('foreground-secondary'),
            cm.when({ on: 'hover' }).bgColor('surface-secondary'),
            cm.transition('colors'),
          )}
          onClick={() => navigate('/notifications')}
          aria-label={t('settings.notifications', {}, { defaultValue: 'Notifications' })}
        >
          <span className={cm.cn('material-symbols-outlined')} data-icon="notifications">
            notifications
          </span>
          <span
            className={cm.cn(
              cm.w(2),
              cm.h(2),
              cm.roundedFull,
              cm.position('absolute'),
              cm.offset('top', 2),
              cm.offset('right', 2),
              cm.bgColor('error'),
              cm.borderWidth(2),
              cm.borderColor('surface'),
            )}
          ></span>
        </button>
        <UserMenu />
      </div>
    </header>
  )
}

export default AssignmentsTopNavBar
export { AssignmentsTopNavBar }
