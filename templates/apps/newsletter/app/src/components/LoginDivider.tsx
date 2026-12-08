import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function LoginDivider() {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.flex({ align: 'center' }), cm.sp('py', 4), cm.position('relative'))}>
      <div
        className={cm.cn(
          cm.flex1,
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 20),
        )}
      ></div>
      <span
        className={cm.cn(
          cm.sp('mx', 4),
          cm.flexShrink(1),
          'font-sans-ui',
          cm.textSize({ rem: 0.7 }),
          cm.textTransform('uppercase'),
          cm.letterSpacing({ em: 0.2 }),
          cm.textColor('foreground-secondary'),
        )}
      >
        {t('common.or', {}, { defaultValue: 'or' })}
      </span>
      <div
        className={cm.cn(
          cm.flex1,
          cm.borderWidth(undefined, 'top'),
          cm.borderColor('outline-variant', undefined, 20),
        )}
      ></div>
    </div>
  )
}

export default LoginDivider
export { LoginDivider }
