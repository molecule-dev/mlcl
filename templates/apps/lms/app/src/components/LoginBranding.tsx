import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

function LoginBranding() {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.flex({ align: 'center', gap: 3 }), cm.sp('mb', 10))}>
      <div
        className={cm.cn(
          cm.w(10),
          cm.h(10),
          cm.flex({ align: 'center', justify: 'center' }),
          'scholar-gradient',
          cm.cornerRadius('lg'),
          cm.shadow('md'),
        )}
      >
        <span
          className={cm.cn(cm.iconGlyphFont, cm.textColor('white'))}
          style={{ fontVariationSettings: "'FILL' 1" }}
          aria-hidden="true"
        >
          school
        </span>
      </div>
      <h1
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.fontFamily('headline'),
          cm.textSize({ rem: 1.75 }),
          cm.textColor('on-surface'),
          cm.letterSpacing('tight'),
        )}
      >
        {t('loginBranding.appName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
      </h1>
    </div>
  )
}

export default LoginBranding
export { LoginBranding }
