import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function LiveSyncIndicator() {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', gap: 'sm' }),
        cm.sp('px', 4),
        cm.sp('py', 2),
        cm.roundedFull,
        cm.position('fixed'),
        cm.offset('bottom', 8),
        cm.offset('right', 8),
        cm.bgColor('surface'),
        cm.shadow('lg'),
        cm.zIndex(50),
      )}
    >
      <span className={cm.cn(cm.flex(), cm.h(2), cm.w(2), cm.position('relative'))}>
        <span
          className={cm.cn(
            cm.roundedFull,
            cm.h('full'),
            cm.w('full'),
            cm.animation('ping'),
            cm.position('absolute'),
            cm.display('inline-flex'),
            cm.bgColor('primary'),
            cm.opacity(75),
          )}
        ></span>
        <span
          className={cm.cn(
            cm.roundedFull,
            cm.h(2),
            cm.w(2),
            cm.position('relative'),
            cm.display('inline-flex'),
            cm.bgColor('primary'),
          )}
        ></span>
      </span>
      <span
        className={cm.cn(
          cm.fontWeight('bold'),
          cm.textSize({ px: 10 }),
          cm.textTransform('uppercase'),
          cm.letterSpacing('widest'),
          cm.textColor('success'),
        )}
      >
        {t('liveSyncIndicator.label', {}, { defaultValue: 'Live Ledger Sync' })}
      </span>
    </div>
  )
}

export default LiveSyncIndicator
export { LiveSyncIndicator }
