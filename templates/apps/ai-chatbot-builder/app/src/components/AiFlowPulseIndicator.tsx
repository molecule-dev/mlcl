import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function AiFlowPulseIndicator() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center' }),
        cm.sp('px', 4),
        cm.sp('py', 2),
        cm.roundedFull,
        cm.position('fixed'),
        cm.offset('bottom', 8),
        cm.offset('left', '1/2'),
        cm.translateX('-1/2'),
        cm.gap(3),
        cm.bgColor('surface-container-highest', 80),
        cm.backdropBlur('md'),
        cm.borderWidth(),
        cm.borderColor('surface', undefined, 5),
        cm.shadow('2xl'),
        cm.zIndex(50),
      )}
    >
      <div className={cm.cn(cm.position('relative'))}>
        <div className={cm.cn(cm.w(2), cm.h(2), cm.roundedFull, cm.bgColor('amber-500'))}></div>
        <div
          className={cm.cn(
            cm.w(2),
            cm.h(2),
            cm.roundedFull,
            cm.position('absolute'),
            cm.inset(0),
            cm.bgColor('amber-400'),
            cm.animation('ping'),
            cm.opacity(75),
          )}
        ></div>
      </div>
      <span
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.textSize({ px: 10 }),
          cm.textColor('amber-200'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
        )}
      >
        {t('aiFlowPulseIndicator.liveStatus', {}, { defaultValue: 'AI Flow Analysis Live' })}
      </span>
    </div>
  )
}

export default AiFlowPulseIndicator
export { AiFlowPulseIndicator }
