import { useState } from 'react'

import { useAuth, useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export function SSOButton() {
  const cm = getClassMap()
  const { t } = useTranslation()
  const auth = useAuth()
  const [isLoading, setIsLoading] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const handleSSO = async () => {
    setIsLoading(true)
    setNotice(null)
    try {
      await Promise.resolve(auth)
      setNotice(
        t('demo.ssoUnavailable', {}, { defaultValue: 'Single sign-on is not wired in this demo.' }),
      )
    } catch (err) {
      console.error('SSO initiation failed:', err)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className={cm.cn(cm.flex({ direction: 'col' }), cm.w('full'), cm.gap(3))}>
      {notice && (
        <p
          className={cm.cn(
            cm.textSize('xs'),
            cm.sp('px', 3),
            cm.sp('py', 2),
            cm.cornerRadius('md'),
            cm.bgColor('warning-light'),
            cm.textColor('amber-950'),
          )}
        >
          {notice}
        </p>
      )}
      <button
        type="button"
        onClick={handleSSO}
        disabled={isLoading}
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.w('full'),
          cm.sp('p', 3),
          cm.cornerRadius('lg'),
          cm.fontWeight('medium'),
          cm.textSize('sm'),
          cm.gap(3),
          cm.borderStyle('none'),
          cm.bgColor({ var: '--mol-color-primary-light' }),
          cm.textColor({ var: '--mol-color-text' }),
          cm.transition(),
          cm.when({ on: 'hover' }).opacity(90),
          cm.when({ dark: true }).bgColor('primary-container', 50),
          cm.when({ dark: true }).textColor('on-primary-container'),
          isLoading ? cm.cn(cm.cursor('wait'), cm.opacity(70)) : cm.cursorPointer,
        )}
      >
        <span className={cm.cn('material-symbols-outlined')} data-icon="cloud">
          cloud
        </span>
        {t('sso.continue', {}, { defaultValue: 'Continue with SSO' })}
      </button>
    </div>
  )
}
export default SSOButton
