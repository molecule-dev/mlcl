import { useEffect } from 'react'
import { useNavigate } from 'react-router'

// Phase 1 baseline — verbatim JSX of design-lms-login.html
// Do not hand-edit; Phase 2 will extract sections one at a time.
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import LoginBranding from '../components/LoginBranding.js'
import LoginFooter from '../components/LoginFooter.js'
import LoginForm from '../components/LoginForm.js'
import LoginSignupPrompt from '../components/LoginSignupPrompt.js'
import LoginWelcome from '../components/LoginWelcome.js'
function Login() {
  const isAuthenticated = useIsAuthenticated()
  const navigate = useNavigate()
  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true })
  }, [isAuthenticated, navigate])
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.surface,
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      {/* Shell Suppression: This is a focused login page, so TopNavBar/SideNav are excluded as per Shell Visibility & Relevance */}
      <main
        className={cm.cn(
          cm.minH('screen'),
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('p', 6),
          cm.surface,
        )}
        aria-label={t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
      >
        <div
          className={cm.cn(
            cm.w('full'),
            cm.maxW('md'),
            cm.sp('p', 12),
            cm.bgColor('surface-container-lowest'),
            'scholar-shadow',
            cm.cornerRadius('xl'),
            cm.position('relative'),
            cm.overflow('hidden'),
          )}
        >
          {/* Branding Section */}
          <LoginBranding />
          {/* Welcome Text */}
          <LoginWelcome />
          {/* Form */}
          <LoginForm />
          {/* Secondary Action */}
          <LoginSignupPrompt />
        </div>
      </main>
      {/* Footer Component as defined in JSON (Content/Styles merged) */}
      <LoginFooter />
    </div>
  )
}

export default Login
export { Login, Login as LoginPage }
