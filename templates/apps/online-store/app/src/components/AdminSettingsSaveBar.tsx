import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function AdminSettingsSaveBar({
  onSave,
  saving,
  savedAt,
}: {
  onSave: () => void
  saving: boolean
  savedAt: number | null
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 4),
        cm.position('fixed'),
        cm.offset('bottom', 0),
        cm.offset('right', 0),
        cm.offset('left', { px: 260 }),
        cm.bgColor('surface', 80),
        cm.backdropBlur('md'),
        cm.borderWidth(undefined, 'top'),
        cm.borderColor('border'),
        cm.zIndex(40),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ justify: 'end', align: 'center', gap: 4 }),
          cm.maxW('[1176px]'),
          cm.mxAuto,
        )}
      >
        {savedAt && (
          <span style={{ color: 'var(--color-in-stock)', fontSize: '14px' }}>
            {t('common.saved', {}, { defaultValue: 'Saved' })}
          </span>
        )}
        <button
          className={cm.cn(
            cm.button(),
            cm.sp('py', 3),
            cm.sp('px', 8),
            cm.fontWeight('bold'),
            cm.bgColor('primary'),
            cm.when({ on: 'hover' }).opacity(90),
            cm.textColor('on-primary'),
            cm.cornerRadius('lg'),
            cm.shadow('lg'),
            cm.transition('all'),
            cm.when({ on: 'active' }).scale(95),
          )}
          data-mol-id="btn-save-settings"
          onClick={onSave}
          disabled={saving}
          style={{ opacity: saving ? 0.7 : 1 }}
        >
          {t('common.saveChanges', {}, { defaultValue: 'Save Changes' })}
        </button>
      </div>
    </div>
  )
}

export default AdminSettingsSaveBar
export { AdminSettingsSaveBar }
