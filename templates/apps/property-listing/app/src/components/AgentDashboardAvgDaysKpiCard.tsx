import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export default function AgentDashboardAvgDaysKpiCard({ avgDays = 18 }: { avgDays?: number }) {
  const cm = getClassMap()
  const { t } = useTranslation()
  return (
    <div
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 'xs' }),
        cm.sp('p', 6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.borderWidth(),
        cm.borderColor('border'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.transition('shadow'),
      )}
      data-mol-id="kpi_4"
    >
      <span
        className={cm.cn(
          cm.textSize('xs'),
          cm.fontWeight('semibold'),
          cm.textColor('foreground-secondary'),
          cm.textTransform('uppercase'),
          cm.letterSpacing('wider'),
        )}
      >
        {t('agentDashboardAvgDaysKpiCard.title', {}, { defaultValue: 'Avg Days on Market' })}
      </span>
      <div className={cm.flex({ align: 'end', justify: 'between' })}>
        <span
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.textColor('success'),
            cm.letterSpacing('tighter'),
          )}
        >
          {avgDays}
        </span>
        <span
          className={cm.cn(
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.sp('px', 2),
            cm.sp('py', 1),
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.textColor('success'),
            cm.bgColor('success-light'),
            cm.cornerRadius('md'),
          )}
        >
          {t(
            'agentDashboardAvgDaysKpiCard.change',
            { change: -4 },
            { defaultValue: '{{change}}%' },
          )}
          <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>
            arrow_downward
          </span>
        </span>
      </div>
    </div>
  )
}
export { AgentDashboardAvgDaysKpiCard }
