import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import { SafeLink } from './SafeLink.js'
function PostDetailTopNavBar() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <nav
      className={cm.cn(
        cm.w('full'),
        cm.position('fixed'),
        cm.offset('top', 0),
        cm.zIndex(50),
        cm.bgColor('background', 80),
        cm.backdropBlur('md'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ justify: 'between', align: 'center' }),
          cm.sp('px', 8),
          cm.sp('py', 4),
          cm.mxAuto,
          cm.maxW('7xl'),
        )}
      >
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'xl' }))}>
          <SafeLink
            className={cm.cn(
              cm.textSize('2xl'),
              cm.fontWeight('bold'),
              cm.fontFamily('serif'),
              cm.textColor({ var: '--color-status-published' }),
              cm.when({ dark: true }).textColor({ var: '--color-status-published' }),
              cm.letterSpacing('tight'),
            )}
            to="/"
          >
            {t('postDetailTopNavBar.brand', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
          </SafeLink>
          <div
            className={cm.cn(
              cm.flex({ gap: 'lg' }),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('flex'),
            )}
          >
            <SafeLink
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
                cm.duration(200),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              to="/about"
            >
              {t('postDetailTopNavBar.about', {}, { defaultValue: 'Our story' })}
            </SafeLink>
            <SafeLink
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
                cm.duration(200),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              to="/pricing"
            >
              {t('postDetailTopNavBar.membership', {}, { defaultValue: 'Membership' })}
            </SafeLink>
            <SafeLink
              className={cm.cn(
                cm.textSize('xs'),
                cm.fontWeight('medium'),
                cm.textColor('foreground-secondary'),
                cm.when({ on: 'hover' }).textColor('primary'),
                cm.transition('colors'),
                cm.duration(200),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
              to="/signup?intent=write"
            >
              {t('postDetailTopNavBar.write', {}, { defaultValue: 'Write' })}
            </SafeLink>
          </div>
        </div>
        <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
          <SafeLink
            className={cm.cn(
              cm.textSize('xs'),
              cm.fontWeight('medium'),
              cm.display('hidden'),
              cm.when({ from: 'md' }).display('block'),
              cm.textColor('foreground-secondary'),
              cm.when({ on: 'hover' }).textColor('primary'),
              cm.transition('colors'),
              cm.duration(200),
            )}
            to="/login"
          >
            {t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
          </SafeLink>
          <SafeLink
            className={cm.cn(
              cm.sp('px', 6),
              cm.sp('py', 2),
              cm.roundedFull,
              cm.textSize('xs'),
              cm.fontWeight('semibold'),
              cm.bgColor('primary'),
              cm.textColor('on-primary'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.when({ on: 'hover' }).bgColor('primary-container'),
              cm.transition('all'),
              cm.when({ on: 'active' }).scale(95),
              cm.duration(200),
            )}
            to="/signup"
          >
            {t('common.getStarted', {}, { defaultValue: 'Get started' })}
          </SafeLink>
        </div>
      </div>
    </nav>
  )
}

export default PostDetailTopNavBar
export { PostDetailTopNavBar }
