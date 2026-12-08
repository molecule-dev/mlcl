import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

interface FooterProps {
  onSaveDraft: () => void
  onPublish: () => void
  saving: boolean
}
export function ListingEditorFooter({ onSaveDraft, onPublish, saving }: FooterProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center', justify: 'between' }),
        cm.sp('px', 12),
        cm.h(24),
        cm.position('fixed'),
        cm.offset('bottom', 0),
        cm.offset('left', 64),
        cm.offset('right', 0),
        cm.bgColor('surface', 95),
        cm.backdropBlur('xl'),
        cm.zIndex(20),
      )}
    >
      <div className={cm.flex({ align: 'center', gap: 'md' })}>
        <span className={cm.cn(cm.iconGlyphFont, cm.textColor('success'))}>check_circle</span>
        <span
          className={cm.cn(
            cm.textSize('sm'),
            cm.fontWeight('medium'),
            cm.textColor('foreground-secondary'),
          )}
        >
          {t(
            'listingEditorFooter.draftSavedAt',
            { time: '10:42 AM' },
            { defaultValue: 'Draft last saved at {{time}}' },
          )}
        </span>
      </div>
      <div className={cm.flex({ gap: 'md' })}>
        <button
          onClick={onSaveDraft}
          disabled={saving}
          className={cm.cn(
            cm.sp('px', 8),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.textPrimary,
            cm.sp('py', 3.5),
            cm.cornerRadius('xl'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.when({ on: 'hover' }).bgColor('surface-container-low'),
            cm.transition('colors'),
            cm.borderWidth(),
            cm.borderColor('outline-variant', undefined, 15),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
        >
          {t('listingEditorFooter.saveAsDraft', {}, { defaultValue: 'Save as Draft' })}
        </button>
        <button
          onClick={onPublish}
          disabled={saving}
          className={cm.cn(
            'primary-gradient',
            cm.sp('px', 12),
            cm.textSize('sm'),
            cm.fontWeight('bold'),
            cm.flex({ align: 'center', gap: 'md' }),
            cm.sp('py', 3.5),
            cm.cornerRadius('xl'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-primary'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.transition('opacity'),
            cm.when({ on: 'disabled' }).opacity(50),
          )}
        >
          {t('listingEditorFooter.publishListing', {}, { defaultValue: 'Publish Listing' })}

          <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>send</span>
        </button>
      </div>
    </div>
  )
}

export default ListingEditorFooter
