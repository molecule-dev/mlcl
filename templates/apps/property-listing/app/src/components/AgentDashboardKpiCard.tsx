import React from 'react'

import { getClassMap } from '@molecule/app-ui'

export interface AgentDashboardKpiCardProps {
  title: string
  value: string
  trendLabel: string
  trendIcon: string
  trendColorClass: string
}

export default function AgentDashboardKpiCard({
  title,
  value,
  trendLabel,
  trendIcon,
  trendColorClass,
}: AgentDashboardKpiCardProps) {
  const cm = getClassMap()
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
      data-mol-id="kpi_1"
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
        {title}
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
          {value}
        </span>
        <span
          className={cm.cn(
            trendColorClass,
            cm.textSize('xs'),
            cm.fontWeight('bold'),
            cm.sp('px', 2),
            cm.sp('py', 1),
            cm.flex({ align: 'center', gap: 'xs' }),
            cm.cornerRadius('md'),
          )}
        >
          {trendLabel}
          <span className={cm.cn(cm.textSize('sm'), 'material-symbols-outlined')}>{trendIcon}</span>
        </span>
      </div>
    </div>
  )
}
export { AgentDashboardKpiCard }
