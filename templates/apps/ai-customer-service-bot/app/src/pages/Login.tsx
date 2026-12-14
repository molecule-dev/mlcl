import { useEffect } from 'react'
import { useNavigate } from 'react-router'

import { useIsAuthenticated, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import LoginCard from '../components/LoginCard.js'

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
      data-mol-id="page-login"
      aria-label={t('auth.login.signInButton', {}, { defaultValue: 'Sign in' })}
      className={cm.cn(
        cm.flex({ direction: 'col' }),
        cm.minH('screen'),
        cm.bgColor('background'),
        cm.textColor('on-surface'),
        cm.antialiased,
      )}
    >
      <main
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('p', 6),
          cm.flexGrow(),
          cm.position('relative'),
          cm.overflow('hidden'),
        )}
      >
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('top', { percent: -10 }),
            cm.offset('left', { percent: -10 }),
            cm.w({ vw: 40 }),
            cm.h({ vw: 40 }),
            cm.bgColor('surface-container'),
            cm.blur('3xl'),
            cm.opacity(50),
            cm.mixBlend('multiply'),
            cm.pointerEvents('none'),
          )}
        ></div>
        <div
          aria-hidden="true"
          className={cm.cn(
            cm.roundedFull,
            cm.position('absolute'),
            cm.offset('bottom', { percent: -10 }),
            cm.offset('right', { percent: -10 }),
            cm.w({ vw: 50 }),
            cm.h({ vw: 50 }),
            cm.bgColor('surface-variant'),
            cm.blur('3xl'),
            cm.opacity(30),
            cm.mixBlend('multiply'),
            cm.pointerEvents('none'),
          )}
        ></div>
        <LoginCard />
      </main>
    </div>
  )
}

export default Login
export { Login, Login as LoginPage }
