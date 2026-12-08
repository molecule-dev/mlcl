import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface BotSettingsFooterProps {
  onSave: () => void
  onDiscard: () => void
  saving: boolean
  savedAt: number | null
}
function BotSettingsFooter({ onSave, onDiscard, saving, savedAt }: BotSettingsFooterProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <>
      {/* Fixed Footer */}
      <footer
        className={cm.cn(
          cm.sp('py', 6),
          cm.sp('px', 12),
          cm.position('fixed'),
          cm.offset('bottom', 0),
          cm.offset('right', 0),
          cm.offset('left', 64),
          cm.bgColor('background', 80),
          cm.backdropBlur('md'),
          cm.zIndex(20),
        )}
      >
        <div className={cm.cn(cm.maxW('5xl'), cm.mxAuto, cm.flex({ justify: 'end' }), cm.gap(6))}>
          {savedAt && (
            <span
              className={cm.cn(
                cm.textSize('sm'),
                cm.fontWeight('medium'),
                cm.textColor('tertiary'),
              )}
            >
              {t('common.saved', {}, { defaultValue: 'Saved' })}
            </span>
          )}
          <button
            onClick={onDiscard}
            disabled={saving}
            className={cm.cn(
              cm.sp('px', 8),
              cm.fontWeight('bold'),
              cm.sp('py', 3.5),
              cm.textColor('on-surface-variant'),
              cm.when({ on: 'hover' }).textColor('on-surface'),
              cm.transition('colors'),
              cm.when({ on: 'disabled' }).opacity(50),
            )}
          >
            {t('common.discardChanges', {}, { defaultValue: 'Discard Changes' })}
          </button>
          <button
            onClick={onSave}
            disabled={saving}
            className={cm.cn(
              cm.sp('px', 10),
              cm.fontWeight('bold'),
              cm.sp('py', 3.5),
              cm.gradientDirection('r'),
              cm.gradientFrom('primary'),
              cm.gradientTo('tertiary-fixed-dim'),
              cm.textColor('white'),
              cm.cornerRadius('3xl'),
              cm.shadow('xl'),
              cm.shadowColor('primary', 20),
              cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
              cm.transition('transform'),
              cm.when({ on: 'disabled' }).opacity(50),
              cm.when({ on: 'disabled' }).scale(100),
            )}
          >
            {t('common.saveChanges', {}, { defaultValue: 'Save Changes' })}
          </button>
        </div>
      </footer>
    </>
  )
}

export default BotSettingsFooter
export { BotSettingsFooter }
