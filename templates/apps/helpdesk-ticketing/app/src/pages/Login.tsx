// Phase 1 baseline — verbatim JSX of design-helpdesk-ticketing-login.html
// Do not hand-edit; Phase 2 will extract sections one at a time.
import { useEffect } from 'react'
import { useNavigate } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'
import LoginCard from '../components/LoginCard.js'
import LoginDecorations from '../components/LoginDecorations.js'
import LoginFooter from '../components/LoginFooter.js'
import LoginLogo from '../components/LoginLogo.js'

function Login() {
  const isAuthenticated = useIsAuthenticated()
  const navigate = useNavigate()
  useEffect(() => {
    if (isAuthenticated) navigate('/dashboard', { replace: true })
  }, [isAuthenticated, navigate])
  const cm = getClassMap()
  const { t } = useTranslation()
  useEffect(() => {
    document.title = t(
      'login.pageTitle',
      { appName: APP_NAME },
      { defaultValue: 'Sign in — {{appName}} Support' },
    )
  }, [t])
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.minH('screen'),
        cm.sp('p', 6),
        cm.bgColor('background'),
        cm.when({ part: 'selection' }).bgColor('primary-fixed'),
        cm.when({ part: 'selection' }).textColor('on-primary-fixed'),
      )}
    >
      <main
        className={cm.cn(
          cm.w('full'),
          cm.maxW('[440px]'),
          cm.stack(10),
          cm.enter(),
          cm.duration(700),
        )}
      >
        {/* Logo Area */}
        <LoginLogo />
        {/* Login Card */}
        <LoginCard />
        {/* Global Footer (Shared Component Guidance) */}
        <LoginFooter />
      </main>
      <LoginDecorations />
    </div>
  )
}

export default Login
export { Login, Login as LoginPage }
