import { Link } from 'react-router'

import { useTranslation } from '@molecule/app-react'
import { getClassMap } from '@molecule/app-ui'

/**
 * Project tile — colored 4px-left border accent (project color),
 * uppercase client eyebrow, project name, monospace tracked hours,
 * and a budget burn-down bar that turns rose when over budget.
 *
 * Treatment translated from personal-finance's BudgetCategoryCard.tsx
 * and crm's DealCard.tsx.
 */

export interface ProjectBudgetCardProps {
  id: string
  clientName: string | null
  name: string
  color: string
  hourlyRate?: number | null
  trackedHoursLabel: string
  budgetHours?: number | null
  trackedHours: number
  billable: boolean
}

export function ProjectBudgetCard({
  id,
  clientName,
  name,
  color,
  hourlyRate,
  trackedHoursLabel,
  budgetHours,
  trackedHours,
  billable,
}: ProjectBudgetCardProps) {
  const cm = getClassMap()
  const { t } = useTranslation()

  const budget = budgetHours ?? 0
  const pct = budget > 0 ? Math.min(Math.round((trackedHours / budget) * 100), 200) : 0
  const overBudget = pct > 100
  const barFill = Math.min(pct, 100)
  const budgetLabel = budget > 0 ? (Math.round(budget * 10) / 10).toString() : '0'

  return (
    <Link
      to={`/projects/${id}`}
      data-test={`project-row-${id}`}
      className={cm.cn(
        cm.flex({ direction: 'col', gap: 'md' }),
        cm.sp('p', 5),
        cm.accentCard({ tone: 'custom' }),
        cm.bgColor('surface'),
        cm.cornerRadius('xl'),
        cm.shadow('sm'),
        cm.when({ on: 'hover' }).shadow('md'),
        cm.when({ on: 'hover' }).translateY(-0.5),
        cm.transition('all'),
        cm.duration(200),
      )}
      style={{ ['--mol-accent' as string]: color }}
    >
      <div className={cm.flex({ justify: 'between', align: 'start' })}>
        <div className={cm.cn(cm.minW(0), cm.flex1)}>
          <p className={cm.cn(cm.accentCardLabel({ tone: 'custom' }), cm.textTruncate)}>
            {clientName || t('projectBudgetCard.noClient', {}, { defaultValue: 'Internal' })}
          </p>
          <p
            className={cm.cn(
              cm.textSize('lg'),
              cm.fontWeight('bold'),
              cm.textColor('foreground'),
              cm.textTruncate,
            )}
          >
            {name}
          </p>
        </div>
        {billable && (
          <span
            className={cm.cn(
              cm.flex({ align: 'center', gap: 'xs' }),
              cm.sp('px', 2),
              cm.h(6),
              cm.cornerRadius('full'),
              cm.textSize({ px: 10 }),
              cm.fontWeight('black'),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.bgColor('violet-100'),
              cm.textColor('violet-700'),
              cm.flexShrink(0),
            )}
          >
            <span className={cm.cn(cm.textSize('xs'), 'material-symbols-outlined')}>
              attach_money
            </span>
            {t('projectBudgetCard.billable', {}, { defaultValue: 'Billable' })}
          </span>
        )}
      </div>

      <div className={cm.flex({ align: 'baseline', justify: 'between' })}>
        <span
          className={cm.cn(
            cm.textSize('2xl'),
            cm.fontWeight('bold'),
            cm.tabularNumbers,
            cm.fontFamily('mono'),
            cm.textColor('foreground'),
          )}
        >
          {trackedHoursLabel}
        </span>
        {hourlyRate != null && (
          <span
            className={cm.cn(
              cm.textSize({ px: 11 }),
              cm.textTransform('uppercase'),
              cm.letterSpacing('widest'),
              cm.textColor('foreground-secondary'),
              cm.fontWeight('bold'),
            )}
          >
            {t('projectBudgetCard.rate', { rate: hourlyRate }, { defaultValue: '${{rate}}/hr' })}
          </span>
        )}
      </div>

      {budget > 0 && (
        <div className={cm.stack(2)}>
          <div
            className={cm.cn(cm.flex({ align: 'center', justify: 'between' }), cm.textSize('xs'))}
          >
            <span className={cm.cn(cm.textColor('foreground-secondary'))}>
              {t(
                'projectBudgetCard.budget',
                { hours: budgetLabel },
                { defaultValue: 'Budget · {{hours}}h' },
              )}
            </span>
            <span
              className={cm.cn(
                cm.fontWeight('bold'),
                overBudget ? cm.textColor('error') : cm.textColor('foreground'),
              )}
            >
              {t(
                overBudget ? 'projectBudgetCard.pctOver' : 'projectBudgetCard.pct',
                { pct: pct.toString() },
                { defaultValue: overBudget ? '{{pct}}% — over' : '{{pct}}%' },
              )}
            </span>
          </div>
          <div
            className={cm.cn(
              cm.position('relative'),
              cm.h(1.5),
              cm.w('full'),
              cm.cornerRadius('full'),
              cm.bgColor('surface-secondary'),
              cm.overflow('hidden'),
            )}
          >
            <div
              className={cm.cn(
                cm.position('absolute'),
                cm.inset(0, 'y'),
                cm.offset('left', 0),
                cm.cornerRadius('full'),
                cm.transition('all'),
                overBudget ? cm.bgColor('rose-500') : cm.bgColor('emerald-500'),
              )}
              style={{ width: `${barFill}%` }}
            />
            {overBudget && (
              <div
                className={cm.cn(
                  cm.position('absolute'),
                  cm.inset(0, 'y'),
                  cm.offset('right', 0),
                  cm.bgColor('rose-700', 40),
                )}
                style={{ width: `${pct - 100}%`, maxWidth: '100%' }}
              />
            )}
          </div>
        </div>
      )}
    </Link>
  )
}

export default ProjectBudgetCard
