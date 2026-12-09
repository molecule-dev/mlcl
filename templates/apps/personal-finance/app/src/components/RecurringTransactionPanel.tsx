import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'
import { Switch } from '@molecule/app-ui-react'

export type RecurringPanelValue = { enabled: boolean; frequency: string }

function RecurringTransactionPanel({
  enabled,
  frequency,
  onChange,
}: {
  enabled: boolean
  frequency: string
  onChange: (next: RecurringPanelValue) => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.flex({ align: 'center', justify: 'between' }),
        cm.bgColor('surface-container-low'),
        cm.cornerRadius('2xl'),
      )}
    >
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
        <div
          className={cm.cn(
            cm.w(12),
            cm.h(12),
            cm.roundedFull,
            cm.flex({ align: 'center', justify: 'center' }),
            cm.bgColor('surface'),
            cm.shadow('sm'),
          )}
        >
          <span className={cm.cn(cm.textPrimary, 'material-symbols-outlined')} data-weight="fill">
            sync
          </span>
        </div>
        <div>
          <p
            className={cm.cn(cm.textSize('sm'), cm.fontWeight('bold'), cm.textColor('on-surface'))}
          >
            {t('recurringTransactionPanel.title', {}, { defaultValue: 'Recurring Transaction' })}
          </p>
          <p className={cm.cn(cm.textSize('xs'), cm.fontWeight('medium'), cm.textColor('outline'))}>
            {t(
              'recurringTransactionPanel.subtitle',
              {},
              { defaultValue: 'Automatically add this every period' },
            )}
          </p>
        </div>
      </div>
      <div className={cm.cn(cm.flex({ align: 'center', gap: 'md' }))}>
        <select
          className={cm.cn(
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.sp('px', 4),
            cm.sp('py', 2),
            cm.bgColor('surface'),
            cm.borderStyle('none'),
            cm.cornerRadius('lg'),
            cm.textTransform('uppercase'),
            cm.letterSpacing('wider'),
            cm.when({ on: 'focus' }).ring(2),
            cm.when({ on: 'focus' }).ringColor('primary', 20),
            cm.textColor('on-surface'),
          )}
          value={frequency}
          onChange={(e) => onChange({ enabled, frequency: e.target.value })}
        >
          <option value="Weekly">
            {t('common.frequency.weekly', {}, { defaultValue: 'Weekly' })}
          </option>
          <option value="Monthly">{t('status.monthly', {}, { defaultValue: 'Monthly' })}</option>
          <option value="Yearly">
            {t('common.frequency.yearly', {}, { defaultValue: 'Yearly' })}
          </option>
        </select>
        <Switch
          checked={enabled}
          size="md"
          aria-label={t(
            'recurringTransactionPanel.title',
            {},
            { defaultValue: 'Recurring Transaction' },
          )}
          data-mol-id="recurring-panel-switch"
          onChange={(e) => onChange({ enabled: (e.target as HTMLInputElement).checked, frequency })}
        />
      </div>
    </div>
  )
}

export default RecurringTransactionPanel
export { RecurringTransactionPanel }
