import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function StudyTipCard() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.bgColor('tertiary-fixed'),
        cm.textColor('on-tertiary-fixed'),
        cm.cornerRadius('2xl'),
        cm.shadow('sm'),
        cm.position('relative'),
        cm.overflow('hidden'),
      )}
    >
      <div className={cm.cn(cm.position('relative'), cm.zIndex(10))}>
        <span className={cm.cn(cm.sp('mb', 2), 'material-symbols-outlined')} data-icon="lightbulb">
          lightbulb
        </span>
        <h3
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize('lg'),
            cm.sp('mb', 2),
            cm.fontFamily('headline'),
          )}
        >
          {t('studyTipCard.title', {}, { defaultValue: 'Deep Study Tip' })}
        </h3>
        <p className={cm.cn(cm.textSize('sm'), cm.lineHeight('relaxed'), cm.opacity(90))}>
          {t(
            'studyTipCard.breakTip',
            { minutes: 5 },
            {
              defaultValue:
                'Take a {{minutes}}-minute break after this lesson to let the key concepts settle into your long-term memory.',
            },
          )}
        </p>
      </div>
      <div
        className={cm.cn(
          cm.position('absolute'),
          cm.offset('right', -4),
          cm.offset('bottom', -4),
          cm.opacity(10),
        )}
      >
        <span className={cm.cn(cm.iconGlyphFont, cm.textSize({ px: 120 }))} data-icon="psychology">
          psychology
        </span>
      </div>
    </div>
  )
}

export default StudyTipCard
export { StudyTipCard }
