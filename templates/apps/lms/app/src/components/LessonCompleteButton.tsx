import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function LessonCompleteButton({
  completed = false,
  loading = false,
  onComplete,
}: {
  completed?: boolean
  loading?: boolean
  onComplete?: () => void
}) {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <div className={cm.cn(cm.sp('pt', 8), cm.flex({ justify: 'center' }))}>
      <button
        onClick={onComplete}
        disabled={loading || completed}
        className={cm.cn(
          cm.sp('px', 12),
          cm.sp('py', 4),
          cm.fontWeight('bold'),
          cm.textSize('lg'),
          cm.gradientDirection('br'),
          cm.gradientFrom('primary'),
          cm.gradientTo('primary-container'),
          cm.textColor('on-primary'),
          cm.cornerRadius('xl'),
          cm.shadow('lg'),
          cm.shadowColor('primary', 20),
          cm.when({ on: 'hover' }).scale({ ratio: 1.02 }),
          cm.when({ on: 'active' }).scale(95),
          cm.transition('all'),
          cm.when({ on: 'disabled' }).opacity(60),
          cm.when({ on: 'disabled' }).cursor('not-allowed'),
        )}
      >
        {t('lessonCompleteButton.markComplete', {}, { defaultValue: 'Mark as Complete' })}
      </button>
    </div>
  )
}

export default LessonCompleteButton
export { LessonCompleteButton }
