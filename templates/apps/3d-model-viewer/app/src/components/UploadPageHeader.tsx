import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

type UploadPageHeaderProps = {
  queueCount: number
  onClear: () => void
  onViewLibrary: () => void
}

function UploadPageHeader({ queueCount, onClear, onViewLibrary }: UploadPageHeaderProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  return (
    <div className={cm.cn(cm.flex({ justify: 'between', align: 'end' }), cm.sp('mb', 8))}>
      <div>
        <h1
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('bold'),
            cm.fontFamily('headline'),
            cm.textColor('on-surface'),
            cm.letterSpacing('tight'),
          )}
        >
          {t('uploadPageHeader.title', {}, { defaultValue: 'Upload Models' })}
        </h1>
        <p className={cm.cn(cm.sp('mt', 1), cm.textColor('on-surface-variant'))}>
          {t('uploadPageHeader.subtitle', {}, { defaultValue: 'Add new assets to your library.' })}
        </p>
      </div>
      <div className={cm.flex({ gap: 3 })}>
        <button
          data-mol-id="upload-clear-queue"
          type="button"
          className={cm.cn(
            cm.button(),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.fontWeight('medium'),
            cm.cornerRadius('lg'),
            cm.textColor('foreground-secondary'),
            cm.bgColor('surface'),
            cm.borderWidth(),
            cm.borderColor('border'),
            cm.when({ on: 'hover' }).bgColor('surface-secondary'),
            cm.transition('colors'),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
          onClick={onClear}
          disabled={queueCount === 0}
        >
          {t('uploadPageHeader.clearQueue', {}, { defaultValue: 'Clear Queue' })}
        </button>
        <button
          data-mol-id="upload-view-library"
          type="button"
          className={cm.cn(
            cm.sp('px', 6),
            cm.sp('py', 2),
            cm.cornerRadius('lg'),
            cm.fontWeight('medium'),
            cm.textColor('on-primary'),
            cm.gradientDirection('r'),
            cm.gradientFrom('primary'),
            cm.gradientTo('primary-container'),
            cm.shadow('sm'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
          )}
          onClick={onViewLibrary}
        >
          {t('uploadPageHeader.viewLibrary', {}, { defaultValue: 'View Library' })}
        </button>
      </div>
    </div>
  )
}

export default UploadPageHeader
export { UploadPageHeader }
