import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

export type NotificationFilter = 'All' | 'Mentions' | 'Comments' | 'Renders' | 'Shares'

interface NotificationFilterBarProps {
  active: NotificationFilter
  onChange: (filter: NotificationFilter) => void
}

function NotificationFilterBar({ active, onChange }: NotificationFilterBarProps) {
  const cm = getClassMap()
  const { t } = useTranslation()
  const activeClass = cm.cn(
    cm.sp('px', 4),
    cm.roundedFull,
    cm.textSize('sm'),
    cm.fontWeight('medium'),
    cm.sp('py', 1.5),
    cm.bgColor('surface-container-highest'),
    cm.textColor('on-surface'),
    cm.shadow('sm'),
    cm.transition('transform'),
    cm.when({ on: 'active' }).scale(95),
  )
  const inactiveClass = cm.cn(
    cm.sp('px', 4),
    cm.roundedFull,
    cm.textSize('sm'),
    cm.fontWeight('medium'),
    cm.sp('py', 1.5),
    cm.bgColor('surface'),
    cm.borderWidth(),
    cm.borderColor('border'),
    cm.textColor('foreground-secondary'),
    cm.when({ on: 'hover' }).bgColor('surface-secondary'),
    cm.when({ on: 'hover' }).textColor('foreground'),
    cm.shadow('sm'),
    cm.transition('all'),
    cm.when({ on: 'active' }).scale(95),
  )
  const filters = ['All', 'Mentions', 'Comments', 'Renders', 'Shares'] as const
  const filterLabels: Record<(typeof filters)[number], string> = {
    All: t('status.all', {}, { defaultValue: 'All' }),
    Mentions: t('notificationFilterBar.mentions', {}, { defaultValue: 'Mentions' }),
    Comments: t('notificationFilterBar.comments', {}, { defaultValue: 'Comments' }),
    Renders: t('notificationFilterBar.renders', {}, { defaultValue: 'Renders' }),
    Shares: t('notificationFilterBar.shares', {}, { defaultValue: 'Shares' }),
  }
  return (
    <div className={cm.cn(cm.flex({ wrap: 'wrap', gap: 2 }), cm.sp('mb', 8))} role="tablist">
      {filters.map((f) => (
        <button
          key={f}
          role="tab"
          aria-selected={active === f}
          onClick={() => onChange(f)}
          className={active === f ? activeClass : inactiveClass}
        >
          {filterLabels[f]}
        </button>
      ))}
    </div>
  )
}
export default NotificationFilterBar
export { NotificationFilterBar }
