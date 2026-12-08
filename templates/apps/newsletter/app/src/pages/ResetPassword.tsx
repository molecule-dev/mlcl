import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import LoginFooter from '../components/LoginFooter.js'
import LoginTopNavBar from '../components/LoginTopNavBar.js'
import ResetPasswordForm from '../components/ResetPasswordForm.js'
function ResetPassword() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(cm.flex({ direction: 'col' }), cm.minH('screen'), cm.bgColor('background'))}
    >
      {/* TopNavBar */}
      <LoginTopNavBar />
      {/* Main Content Canvas */}
      <main
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('pb', 12),
          cm.sp('px', 6),
          cm.flex1,
          cm.sp('pt', 24),
        )}
      >
        <div className={cm.cn(cm.w('full'), cm.maxW({ px: 440 }), cm.enter(), cm.duration(700))}>
          <div className={cm.cn(cm.textCenter, cm.sp('mb', 10))}>
            <h1
              className={cm.cn(
                cm.sp('mb', 2),
                cm.fontFamily('headline'),
                cm.textSize({ rem: 2.5 }),
                cm.lineHeight('tight'),
                cm.letterSpacing('tight'),
                cm.textColor('on-surface'),
              )}
            >
              {t('auth.resetPassword.setNewPassword', {}, { defaultValue: 'Set a new password' })}
            </h1>
            <p
              className={cm.cn(
                cm.textSize('sm'),
                'font-sans-ui',
                cm.textColor('on-surface-variant'),
                cm.letterSpacing('wide'),
              )}
            >
              {t(
                'resetPassword.subtitle',
                {},
                { defaultValue: 'Choose a new password for your account' },
              )}
            </p>
          </div>
          <ResetPasswordForm />
        </div>
      </main>
      {/* Footer */}
      <LoginFooter />
    </div>
  )
}

export default ResetPassword
export { ResetPassword, ResetPassword as ResetPasswordPage }
