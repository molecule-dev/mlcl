import { useEffect } from 'react'
import { useNavigate } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import LoginBackgroundOrbs from '../components/LoginBackgroundOrbs.js'
import LoginCard from '../components/LoginCard.js'
import LoginFooter from '../components/LoginFooter.js'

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
        cm.bgColor('surface'),
        cm.fontFamily('body'),
        cm.textColor('on-surface'),
        cm.minH('screen'),
        cm.display('flex'),
        cm.flexDirection('col'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
      aria-label={t('login.pageLabel', {}, { defaultValue: 'Sign in to Chatbot Builder' })}
    >
      <LoginBackgroundOrbs />
      {/* Main Content */}
      <LoginCard />
      {/* Shared Component Footer */}
      <LoginFooter />
    </div>
  )
}

export default Login
export { Login, Login as LoginPage }
