import { useLocation } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { SafeLink } from './SafeLink.js'
function SettingsSideNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const location = useLocation()
  const isSettings = location.pathname === '/settings'
  return (
    <aside
      className={cm.cn(
        cm.flex({ direction: 'col', justify: 'between' }),
        cm.sp('p', 6),
        cm.h('screen'),
        cm.position('fixed'),
        cm.offset('left', 0),
        cm.offset('top', 0),
        cm.zIndex(50),
        cm.bgColor('surface-container-low'),
        cm.display('hidden'),
        cm.when({ from: 'lg' }).display('flex'),
        cm.w({ px: 240 }),
      )}
    >
      <div className={cm.flex({ direction: 'col' })}>
        <div className={cm.cn(cm.sp('mb', 10))}>
          <h2
            className={cm.cn(cm.textSize('lg'), cm.fontFamily('serif'), cm.textColor('on-surface'))}
          >
            {t(
              'settingsSideNavBar.workspaceTitle',
              { appName: APP_NAME },
              { defaultValue: '{{appName}}' },
            )}
          </h2>
          <p
            className={cm.cn(
              cm.textSize('xs'),
              cm.textColor('on-surface-variant'),
              cm.fontFamily('sans'),
            )}
          >
            {t('settingsSideNavBar.userRole', {}, { defaultValue: 'Editorial Admin' })}
          </p>
        </div>
        <nav className={cm.cn(cm.flex({ direction: 'col' }), cm.stack(1))}>
          <SafeLink
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 3),
              cm.textColor('on-surface-variant'),
              cm.sp('py', 2.5),
              cm.when({ on: 'hover' }).bgColor('surface-container-lowest'),
              cm.transition('all'),
              cm.duration(300),
              cm.cornerRadius('lg'),
            )}
            to="/dashboard"
          >
            <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>dashboard</span>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.fontFamily('sans'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wide'),
              )}
            >
              {t('nav.dashboard', {}, { defaultValue: 'Dashboard' })}
            </span>
          </SafeLink>
          <SafeLink
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 3),
              cm.textColor('on-surface-variant'),
              cm.sp('py', 2.5),
              cm.when({ on: 'hover' }).bgColor('surface-container-lowest'),
              cm.transition('all'),
              cm.duration(300),
              cm.cornerRadius('lg'),
            )}
            to="/posts"
          >
            <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>
              auto_stories
            </span>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.fontFamily('sans'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wide'),
              )}
            >
              {t('settingsSideNavBar.stories', {}, { defaultValue: 'Stories' })}
            </span>
          </SafeLink>
          <SafeLink
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 3),
              cm.textColor('on-surface-variant'),
              cm.sp('py', 2.5),
              cm.when({ on: 'hover' }).bgColor('surface-container-lowest'),
              cm.transition('all'),
              cm.duration(300),
              cm.cornerRadius('lg'),
            )}
            to="/analytics"
          >
            <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>bar_chart</span>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.fontFamily('sans'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wide'),
              )}
            >
              {t('nav.analytics', {}, { defaultValue: 'Analytics' })}
            </span>
          </SafeLink>
          <SafeLink
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'sm' }),
              cm.sp('px', 3),
              cm.textColor('on-surface-variant'),
              cm.sp('py', 2.5),
              cm.when({ on: 'hover' }).bgColor('surface-container-lowest'),
              cm.transition('all'),
              cm.duration(300),
              cm.cornerRadius('lg'),
            )}
            to="/tags"
          >
            <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>bookmarks</span>
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.fontFamily('sans'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('wide'),
              )}
            >
              {t('nav.library', {}, { defaultValue: 'Library' })}
            </span>
          </SafeLink>
        </nav>
      </div>
      <div
        className={cm.cn(
          cm.flex({ direction: 'col' }),
          cm.sp('pt', 4),
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 50),
        )}
      >
        <SafeLink
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'sm' }),
            cm.sp('px', 3),
            cm.sp('py', 2.5),
            cm.when({ on: 'hover' }).bgColor('surface-container-lowest'),
            cm.transition('all'),
            cm.duration(300),
            cm.cornerRadius('lg'),
            isSettings
              ? cm.cn(cm.bgColor('surface-container-lowest'), cm.textColor('on-surface'))
              : cm.textColor('on-surface-variant'),
          )}
          to="/settings"
        >
          <span className={cm.cn(cm.textSize('xl'), 'material-symbols-outlined')}>settings</span>
          <span
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.fontFamily('sans'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('wide'),
            )}
          >
            {t('nav.settings', {}, { defaultValue: 'Settings' })}
          </span>
        </SafeLink>
      </div>
    </aside>
  )
}

export default SettingsSideNavBar
export { SettingsSideNavBar }
