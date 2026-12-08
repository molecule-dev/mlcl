import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
function LoginSignupPrompt() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div className={cm.cn(cm.sp('mt', 10), cm.textCenter)}>
      <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
        {t('auth.login.dontHaveAccount', {}, { defaultValue: "Don't have an account?" })}
        <Link
          className={cm.cn(
            cm.textColor('primary'),
            cm.fontWeight('semibold'),
            cm.when({ on: 'hover' }).textDecoration('underline'),
            cm.decorationThickness(2),
            cm.underlineOffset(4),
            cm.sp('ml', 1),
          )}
          to="/signup"
        >
          {t('auth.login.signUp', {}, { defaultValue: 'Sign up' })}
        </Link>
      </p>
    </div>
  )
}

export default LoginSignupPrompt
export { LoginSignupPrompt }
