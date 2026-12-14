import { useEffect } from 'react'
// Phase 1 baseline — verbatim JSX of design-personal-finance-login.html
// Do not hand-edit; Phase 2 will extract sections one at a time.
import { Link, useNavigate } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import LoginBrandingHeader from '../components/LoginBrandingHeader.js'
import LoginForm from '../components/LoginForm.js'
import LoginGlobalFooter from '../components/LoginGlobalFooter.js'
import SocialLoginButtons from '../components/SocialLoginButtons.js'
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
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.minH('screen'),
        cm.bgColor('surface-container-low'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
      )}
    >
      <main className={cm.cn(cm.w('full'), cm.maxW('md'))}>
        {/* Login Card */}
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', gap: 'xl' }),
            cm.sp('p', 10),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('xl'),
            'tonal-sculpting',
          )}
        >
          {/* Branding Header */}
          <LoginBrandingHeader />
          {/* Form */}
          <LoginForm />
          {/* Divider */}
          <div
            className={cm.cn(
              cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
              cm.sp('py', 2),
              cm.position('relative'),
            )}
          >
            <div
              className={cm.cn(cm.flex({ align: 'center' }), cm.position('absolute'), cm.inset(0))}
            >
              <div
                className={cm.cn(cm.w('full'), cm.bgColor('surface-container'), cm.h({ px: 1 }))}
              ></div>
            </div>
            <span
              className={cm.cn(
                cm.sp('px', 4),
                cm.textSize('xs'),
                cm.fontWeight('bold'),
                cm.position('relative'),
                cm.bgColor('surface-container-lowest'),
                cm.textColor('outline'),
                cm.textTransform('uppercase'),
                cm.letterSpacing('widest'),
              )}
            >
              {t('login.orContinueWith', {}, { defaultValue: 'or continue with' })}
            </span>
          </div>
          {/* Social Logins */}
          <SocialLoginButtons />
        </div>
        {/* Footer Link */}
        <footer className={cm.cn(cm.sp('mt', 8), cm.textCenter)}>
          <p
            className={cm.cn(
              cm.textSize('sm'),
              cm.fontWeight('medium'),
              cm.textColor('on-surface-variant'),
            )}
          >
            {t('auth.login.dontHaveAccount', {}, { defaultValue: "Don't have an account?" })}

            <Link
              className={cm.cn(
                cm.textColor('primary'),
                cm.fontWeight('bold'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
                cm.decorationThickness(2),
                cm.underlineOffset(4),
                cm.sp('ml', 1),
              )}
              to="/signup"
            >
              {t('login.signUp', {}, { defaultValue: 'Sign Up' })}
            </Link>
          </p>
        </footer>
      </main>
      {/* Global Footer from Shared Components (Condensed for Login View) */}
      <LoginGlobalFooter />
    </div>
  )
}

export default Login
export { Login, Login as LoginPage }
