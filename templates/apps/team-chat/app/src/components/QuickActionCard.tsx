import { getClassMap } from '@molecule/app-ui'

interface QuickActionCardProps {
  icon: string
  title: string
  description: string
  onClick?: () => void
}

export function QuickActionCard({ icon, title, description, onClick }: QuickActionCardProps) {
  const cm = getClassMap()
  return (
    <button
      onClick={onClick}
      className={cm.cn(
        cm.flex({ align: 'start', gap: 4 }),
        cm.sp('p', 6),
        'group',
        cm.bgColor('surface-container-lowest'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.transition('all'),
        cm.textAlign('left'),
      )}
    >
      <div
        className={cm.cn(
          cm.flex({ align: 'center', justify: 'center' }),
          cm.w(12),
          cm.h(12),
          cm.textPrimary,
          cm.cornerRadius('lg'),
          cm.bgColor('primary-container'),
          cm.when({ group: 'hover' }).bgColor('primary'),
          cm.when({ group: 'hover' }).textColor('on-primary'),
          cm.transition('colors'),
        )}
      >
        <span className={cm.cn(cm.textSize('2xl'), 'material-symbols-outlined')}>{icon}</span>
      </div>
      <div>
        <h4 className={cm.cn(cm.fontWeight('bold'), cm.textColor('on-surface'))}>{title}</h4>
        <p className={cm.cn(cm.textSize('sm'), cm.textColor('on-surface-variant'))}>
          {description}
        </p>
      </div>
    </button>
  )
}
export default QuickActionCard
