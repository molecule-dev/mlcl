import { useEffect } from 'react'
import { useNavigate } from 'react-router'

// Phase 1 baseline — verbatim JSX of design-property-listing-login.html
// Phase 2 added a screen-reader-only page heading so the page itself
// (not just child components) routes a string through `t()`.
import { useLegalModals } from '@molecule/app-legal-pages-react'
import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import LoginBrandHeader from '../components/LoginBrandHeader.js'
import LoginFooter from '../components/LoginFooter.js'
import LoginForm from '../components/LoginForm.js'
import LoginSignupPrompt from '../components/LoginSignupPrompt.js'
import LoginWelcomeHeader from '../components/LoginWelcomeHeader.js'
import { OAuthButtons } from '../components/OAuthButtons.js'
import { loadContent } from '../config.js'

function Login() {
  const isAuthenticated = useIsAuthenticated()
  const navigate = useNavigate()
  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true })
  }, [isAuthenticated, navigate])
  const cm = getClassMap()
  const { t } = useTranslation()
  // In-place Privacy/Terms modals (no navigation) — same bonded legal HTML
  // as the standalone /privacy and /terms routes, pre-loaded via loadContent.
  const { openPrivacy, openTerms, modals } = useLegalModals({ appName: APP_NAME, loadContent })
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.sp('p', 6),
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.when({ part: 'selection' }).bgColor('primary-fixed'),
        cm.when({ part: 'selection' }).textColor('on-primary-fixed'),
      )}
    >
      <h1 className={cm.srOnly}>{t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}</h1>
      <main className={cm.cn(cm.w('full'), cm.maxW('lg'))}>
        {/* Auth Card */}
        <div
          className={cm.cn(
            cm.flex({ direction: 'col', align: 'center', gap: 'xl' }),
            cm.w('full'),
            cm.sp('p', 10),
            cm.bgColor('surface-container-lowest'),
            cm.cornerRadius('xl'),
            cm.when({ from: 'md' }).sp('p', 14),
            'luxury-shadow',
          )}
        >
          {/* Logo */}
          <LoginBrandHeader />
          {/* Header */}
          <LoginWelcomeHeader />
          <LoginForm />
          <OAuthButtons />
          <LoginSignupPrompt />
          {/* Legal consent — Terms/Privacy open in-place modals (no navigation). */}
          <p
            className={cm.cn(cm.textCenter, cm.textSize('xs'), cm.textColor('on-surface-variant'))}
          >
            {t('auth.legalConsent', {}, { defaultValue: 'By continuing, you agree to our' })}{' '}
            <button
              type="button"
              onClick={openTerms}
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('nav.terms', {}, { defaultValue: 'Terms' })}
            </button>{' '}
            {t('common.and', {}, { defaultValue: 'and' })}{' '}
            <button
              type="button"
              onClick={openPrivacy}
              className={cm.cn(
                cm.fontWeight('semibold'),
                cm.textColor('primary'),
                cm.when({ on: 'hover' }).textDecoration('underline'),
              )}
            >
              {t('nav.privacy', {}, { defaultValue: 'Privacy' })}
            </button>
          </p>
        </div>
        <LoginFooter />
      </main>
      {/* Background Decoration */}
      <div
        className={cm.cn(
          cm.position('fixed'),
          cm.inset(0),
          cm.zIndex(-10),
          cm.overflow('hidden'),
          cm.pointerEvents('none'),
        )}
      >
        <div
          className={cm.cn(
            cm.w({ percent: 40 }),
            cm.h({ percent: 40 }),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('top', { percent: -10 }),
            cm.offset('right', { percent: -10 }),
            cm.bgColor('primary', 5),
            cm.blur({ px: 120 }),
          )}
        ></div>
        <div
          className={cm.cn(
            cm.w({ percent: 40 }),
            cm.h({ percent: 40 }),
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('bottom', { percent: -10 }),
            cm.offset('left', { percent: -10 }),
            cm.bgColor('secondary', 5),
            cm.blur({ px: 120 }),
          )}
        ></div>
      </div>
      {modals}
    </div>
  )
}

export default Login
export { Login, Login as LoginPage }
