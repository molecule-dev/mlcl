import { getClassMap } from '@molecule/app-ui'

import LoginForm from './LoginForm.js'
import LoginFormHeader from './LoginFormHeader.js'

function LoginMainContent() {
  const cm = getClassMap()
  return (
    <main
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'center' }),
        cm.flex1,
        cm.sp('pb', 12),
        cm.sp('px', 6),
        cm.sp('pt', 24),
      )}
    >
      <div className={cm.cn(cm.w('full'), cm.maxW({ px: 440 }), cm.enter(), cm.duration(700))}>
        {/* Header Text */}
        <LoginFormHeader />
        {/* Login Form */}
        <LoginForm />
      </div>
    </main>
  )
}

export default LoginMainContent
export { LoginMainContent }
