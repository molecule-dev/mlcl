import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

type FilterType = 'all' | 'upcoming' | 'overdue' | 'submitted' | 'graded'

function AssignmentFilterBar({
  activeFilter = 'all',
  onFilterChange,
}: {
  activeFilter?: FilterType
  onFilterChange?: (f: FilterType) => void
}) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const active = cm.cn(
    cm.sp('px', 5),
    cm.sp('py', 2),
    cm.textSize('sm'),
    cm.fontWeight('semibold'),
    cm.textPrimary,
    cm.cornerRadius('xl'),
    cm.transition('all'),
    cm.bgColor('surface-container-lowest'),
    cm.shadow('sm'),
  )
  const inactive = cm.cn(
    cm.sp('px', 5),
    cm.sp('py', 2),
    cm.textSize('sm'),
    cm.fontWeight('medium'),
    cm.textColor('on-surface-variant'),
    cm.when({ on: 'hover' }).textColor('on-surface'),
    cm.transition('all'),
    cm.cornerRadius('xl'),
  )
  return (
    <div
      className={cm.cn(
        cm.flex({ align: 'center' }),
        cm.w('fit'),
        cm.gap(1),
        cm.bgColor('surface-container-low'),
        cm.sp('p', 1.5),
        cm.cornerRadius('2xl'),
        cm.maxW('full'),
        cm.overflow('auto', 'x'),
      )}
    >
      <button
        className={activeFilter === 'all' ? active : inactive}
        onClick={() => onFilterChange?.('all')}
      >
        {t('status.all', {}, { defaultValue: 'All' })}
      </button>
      <button
        className={activeFilter === 'upcoming' ? active : inactive}
        onClick={() => onFilterChange?.('upcoming')}
      >
        {t('status.upcoming', {}, { defaultValue: 'Upcoming' })}
      </button>
      <button
        className={activeFilter === 'overdue' ? active : inactive}
        onClick={() => onFilterChange?.('overdue')}
      >
        {t('status.overdue', {}, { defaultValue: 'Overdue' })}
      </button>
      <button
        className={activeFilter === 'submitted' ? active : inactive}
        onClick={() => onFilterChange?.('submitted')}
      >
        {t('assignmentFilterBar.submitted', {}, { defaultValue: 'Submitted' })}
      </button>
      <button
        className={activeFilter === 'graded' ? active : inactive}
        onClick={() => onFilterChange?.('graded')}
      >
        {t('assignmentFilterBar.graded', {}, { defaultValue: 'Graded' })}
      </button>
    </div>
  )
}
export default AssignmentFilterBar
export { AssignmentFilterBar }
