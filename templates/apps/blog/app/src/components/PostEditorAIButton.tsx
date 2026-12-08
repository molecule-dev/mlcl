import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
interface PostEditorAIButtonProps {
  onClick?: () => void
  disabled?: boolean
}
function PostEditorAIButton({ onClick, disabled }: PostEditorAIButtonProps) {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <button
      className={cm.cn(
        cm.position('fixed'),
        cm.offset('bottom', 12),
        cm.offset('right', 12),
        cm.flex({ align: 'center', gap: 'sm' }),
        cm.sp('px', 6),
        cm.sp('py', 4),
        cm.roundedFull,
        cm.bgColor('surface-container-highest'),
        cm.shadow('xl'),
        cm.when({ on: 'hover' }).shadow('2xl'),
        cm.transition('all'),
        cm.duration(300),
        'group',
        cm.zIndex(50),
      )}
      id="button-ai-summarize"
      onClick={onClick}
      disabled={disabled}
    >
      <span className={cm.cn('material-symbols-outlined', cm.textPrimary)} data-icon="magic_button">
        magic_button
      </span>
      <span
        className={cm.cn(
          cm.fontFamily('label'),
          cm.textSize('sm'),
          cm.fontWeight('semibold'),
          cm.textColor('on-surface'),
        )}
      >
        {t('postEditorAIButton.aiSummarize', {}, { defaultValue: 'AI Assist' })}
      </span>
    </button>
  )
}

export default PostEditorAIButton
export { PostEditorAIButton }
