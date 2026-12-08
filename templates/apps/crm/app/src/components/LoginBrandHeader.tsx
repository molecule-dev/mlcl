import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

import { APP_NAME } from '../branding.js'

function LoginBrandHeader() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div className={cm.cn(cm.flex({ direction: 'col', align: 'center' }), cm.sp('mb', 10))}>
      <div
        className={cm.cn(
          cm.w(12),
          cm.h(12),
          cm.flex({ align: 'center', justify: 'center' }),
          cm.sp('mb', 6),
          'architect-gradient',
          cm.cornerRadius('xl'),
          cm.shadow('lg'),
          cm.shadowColor('primary', 20),
        )}
      >
        <span
          className={cm.cn(cm.textSize('3xl'), cm.iconGlyphFont, cm.textColor('white'))}
          data-icon="architecture"
        >
          architecture
        </span>
      </div>
      <h1
        className={cm.cn(
          cm.textSize('2xl'),
          cm.fontWeight('extrabold'),
          cm.letterSpacing('tight'),
          cm.textColor('on-surface'),
          cm.fontFamily('headline'),
          cm.textTransform('uppercase'),
        )}
      >
        {t('loginBrandHeader.appName', { appName: APP_NAME }, { defaultValue: '{{appName}}' })}
      </h1>
      <p
        className={cm.cn(
          cm.textSize('sm'),
          cm.sp('mt', 2),
          cm.fontWeight('medium'),
          cm.textColor('on-surface-variant'),
          cm.letterSpacing('wide'),
        )}
      >
        {t('loginBrandHeader.tagline', {}, { defaultValue: 'PRECISION ARCHITECTED DATA' })}
      </p>
    </div>
  )
}

export default LoginBrandHeader
export { LoginBrandHeader }
