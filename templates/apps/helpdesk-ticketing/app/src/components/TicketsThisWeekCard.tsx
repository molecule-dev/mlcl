import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

function TicketsThisWeekCard({ count }: { count?: number } = {}) {
  const { t } = useTranslation()
  const cm = getClassMap()
  return (
    <div
      className={cm.cn(
        cm.sp('p', 6),
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.borderWidth(),
        cm.borderColor('outline-variant', undefined, 10),
        cm.shadow('sm'),
      )}
    >
      <div className={cm.cn(cm.flex({ justify: 'between', align: 'start' }), cm.sp('mb', 4))}>
        <span
          className={cm.cn(
            cm.fontWeight('bold'),
            cm.textSize({ px: 10 }),
            cm.textTransform('uppercase'),
            cm.letterSpacing('widest'),
            cm.textColor('on-surface-variant'),
          )}
        >
          {t('ticketsThisWeekCard.title', {}, { defaultValue: 'Tickets This Week' })}
        </span>
        <span className={cm.cn(cm.textPrimary, 'material-symbols-outlined')}>
          confirmation_number
        </span>
      </div>
      <div className={cm.flex({ align: 'baseline', gap: 2 })}>
        <span
          className={cm.cn(
            cm.textSize('3xl'),
            cm.fontWeight('extrabold'),
            cm.letterSpacing('tighter'),
            cm.textColor('on-surface'),
          )}
        >
          {count ?? 87}
        </span>
      </div>
    </div>
  )
}

export default TicketsThisWeekCard
export { TicketsThisWeekCard }
