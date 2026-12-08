import { getClassMap } from '@molecule/app-ui'

import LoginBrandHeader from './LoginBrandHeader.js'
import LoginForm from './LoginForm.js'
import LoginSignupPrompt from './LoginSignupPrompt.js'

function LoginCard() {
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 8),
        cm.bgColor('surface-container-lowest', 90),
        cm.backdropBlur('xl'),
        cm.cornerRadius('xl'),
        cm.when({ from: 'md' }).sp('p', 12),
        cm.borderWidth(),
        cm.borderColor('border', undefined, 80),
        cm.shadow({ x: 0, y: 20, blur: 40, color: { rgb: [26, 27, 32], alpha: 0.08 } }),
      )}
    >
      {/* Brand Identity */}
      <LoginBrandHeader />
      {/* Login Form */}
      <LoginForm />
      {/* Bottom Redirect */}
      <LoginSignupPrompt />
    </div>
  )
}

export default LoginCard
export { LoginCard }
