import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
function SignUpPrompt() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <p
      className={cm.cn(
        cm.sp('mt', 8),
        cm.textCenter,
        cm.textSize('sm'),
        cm.textColor('on-surface-variant'),
      )}
    >
      {t('signUpPrompt.newToApp', { appName: APP_NAME }, { defaultValue: 'New to {{appName}}?' })}{' '}
      <Link
        className={cm.cn(
          cm.fontWeight('semibold'),
          cm.textColor('primary'),
          cm.when({ on: 'hover' }).textColor('primary-container'),
          cm.transition('colors'),
        )}
        to="/signup"
      >
        {t('auth.login.signUp', {}, { defaultValue: 'Sign up' })}
      </Link>
    </p>
  )
}

export default SignUpPrompt
export { SignUpPrompt }
