import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function LoginDivider() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div className={cm.cn(cm.w('full'), cm.flex({ align: 'center' }), cm.gap(4))}>
      <div
        className={cm.cn(cm.h({ px: 1 }), cm.flexGrow(), cm.bgColor('surface-container-highest'))}
      ></div>
      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('bold'),
          cm.textColor('outline'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
        )}
      >
        {t('loginDivider.orContinueWith', {}, { defaultValue: 'or continue with' })}
      </span>
      <div
        className={cm.cn(cm.h({ px: 1 }), cm.flexGrow(), cm.bgColor('surface-container-highest'))}
      ></div>
    </div>
  )
}

export default LoginDivider
export { LoginDivider }
