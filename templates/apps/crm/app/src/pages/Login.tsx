import { useEffect } from 'react'
import { useNavigate } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import LoginBackground from '../components/LoginBackground.js'
import LoginCard from '../components/LoginCard.js'
import LoginFooter from '../components/LoginFooter.js'
import LoginMetaLinks from '../components/LoginMetaLinks.js'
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
      aria-label={t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
      className={cm.cn(
        cm.flex({ direction: 'col', align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      {/* Hero Background Texture (Subtle Architectural Detail) */}
      <LoginBackground />
      <main
        className={cm.cn(
          cm.w('full'),
          cm.maxW('md'),
          cm.sp('px', 6),
          cm.sp('py', 10),
          cm.position('relative'),
          cm.zIndex(10),
        )}
      >
        {/* Main Login Card */}
        <LoginCard />
        {/* Secondary Meta Links */}
        <LoginMetaLinks />
      </main>
      {/* Shared Component: Footer */}
      <LoginFooter />
    </div>
  )
}

export default Login
export { Login, Login as LoginPage }
